/**
 * CollabDocs — Yjs WebSocket Collaboration Server
 *
 * Each Room maps to one in-memory Y.Doc shared by all connected clients.
 *
 * Connection URL built by y-websocket:
 *   ws://<host>:<WS_PORT>/<roomId>?token=<jwt>
 *
 * Authentication:
 *   JWT is read from ?token query param and verified before the connection
 *   is accepted. Room access is checked against the Room allowedUsers list.
 *
 * Yjs sync:
 *   Uses y-protocols (messageSync=0, messageAwareness=1) binary frames.
 *   Server acts as a relay + persistence layer — it holds the authoritative
 *   Y.Doc for each active room and broadcasts updates to all peers.
 *
 * Persistence:
 *   - Yjs binary state saved to MongoDB every PERSIST_INTERVAL_MS after a change
 *   - Final save when last user leaves
 *   - Auto-revision snapshot every AUTO_REVISION_INTERVAL_MS
 *   - Room evicted from memory after 30 min of inactivity
 */

const WebSocket = require("ws");
const Y         = require("yjs");
const syncProtocol      = require("y-protocols/sync");
const awarenessProtocol = require("y-protocols/awareness");
const encoding = require("lib0/encoding");
const decoding = require("lib0/decoding");

const { verifyAccessToken }  = require("../services/auth.service");
const {
  saveDocumentState, getYjsState,
  createRevision,   getDocumentByRoom,
} = require("../services/document.service");
const Room   = require("../models/Room.model");
const logger = require("../config/logger");

/* ── Constants ─────────────────────────────────────────────────────────── */
const MESSAGE_SYNC      = 0;
const MESSAGE_AWARENESS = 1;

const PERSIST_INTERVAL_MS      = 10_000;          // 10 s after last change
const AUTO_REVISION_INTERVAL_MS = 5 * 60_000;     // 5 min
const ROOM_TTL_MS               = 30 * 60_000;    // 30 min idle → evict

/* ── In-memory room registry ───────────────────────────────────────────── */
const roomRegistry = new Map();   // roomId → RoomState

/* ── Room lifecycle ────────────────────────────────────────────────────── */
async function getOrCreateRoom(roomId) {
  if (roomRegistry.has(roomId)) return roomRegistry.get(roomId);

  const mongoRoom = await Room.findOne({ roomId }).lean();
  if (!mongoRoom) return null;

  const docRecord = await getDocumentByRoom(mongoRoom._id);
  if (!docRecord) return null;

  const ydoc      = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(ydoc);

  // Restore persisted Yjs state
  const savedState = await getYjsState(mongoRoom._id);
  if (savedState && savedState.length > 0) {
    try {
      Y.applyUpdate(ydoc, savedState);
      logger.info(`Room ${roomId}: restored ${savedState.length}B Yjs state`);
    } catch (err) {
      logger.warn(`Room ${roomId}: failed to restore state — ${err.message}`);
    }
  }

  const state = {
    ydoc, awareness,
    clients:       new Set(),
    persistTimer:  null,
    revisionTimer: null,
    evictTimer:    null,
    mongoRoom,
    docRecord,
    isDirty: false,
  };

  state.revisionTimer = setInterval(
    () => autoSaveRevision(roomId, state),
    AUTO_REVISION_INTERVAL_MS,
  );

  // Persist whenever the document changes
  ydoc.on("update", () => {
    state.isDirty = true;
    schedulePersist(roomId, state);
  });

  roomRegistry.set(roomId, state);
  logger.info(`Room ${roomId} loaded into memory`);
  return state;
}

function schedulePersist(roomId, state) {
  clearTimeout(state.persistTimer);
  state.persistTimer = setTimeout(
    () => persistRoom(roomId, state),
    PERSIST_INTERVAL_MS,
  );
}

async function persistRoom(roomId, state) {
  if (!state.isDirty) return;
  state.isDirty = false;
  try {
    const yjsStateBuffer = Buffer.from(Y.encodeStateAsUpdate(state.ydoc));
    const contentJSON    = yjsDocToTiptapJSON(state.ydoc);
    await saveDocumentState({
      roomId:        state.mongoRoom._id,
      contentJSON,
      yjsStateBuffer,
      userId:        null,
    });
    logger.debug(`Room ${roomId} persisted (${yjsStateBuffer.length}B)`);
  } catch (err) {
    state.isDirty = true;   // retry
    logger.error(`Room ${roomId} persist failed: ${err.message}`);
  }
}

async function autoSaveRevision(roomId, state) {
  if (state.clients.size === 0 && !state.isDirty) return;
  try {
    const yjsStateBuffer = Buffer.from(Y.encodeStateAsUpdate(state.ydoc));
    const contentJSON    = yjsDocToTiptapJSON(state.ydoc);
    await createRevision({
      documentId:    state.docRecord._id,
      roomId:        state.mongoRoom._id,
      contentJSON,
      yjsStateBuffer,
      userId:        null,
      type:          "auto",
    });
    logger.debug(`Room ${roomId}: auto-revision created`);
  } catch (err) {
    logger.warn(`Room ${roomId}: auto-revision failed — ${err.message}`);
  }
}

async function destroyRoom(roomId) {
  const state = roomRegistry.get(roomId);
  if (!state) return;
  clearTimeout(state.persistTimer);
  clearTimeout(state.evictTimer);
  clearInterval(state.revisionTimer);
  await persistRoom(roomId, state);
  state.ydoc.destroy();
  roomRegistry.delete(roomId);
  logger.info(`Room ${roomId} evicted from memory`);
}

/* ── Tiptap JSON extraction from Y.XmlFragment ────────────────────────── */
function yjsDocToTiptapJSON(ydoc) {
  try {
    const fragment = ydoc.getXmlFragment("default");
    const nodes    = xmlFragmentToNodes(fragment);
    return {
      type:    "doc",
      content: nodes.length > 0
        ? nodes
        : [{ type: "paragraph", content: [] }],
    };
  } catch {
    return { type: "doc", content: [{ type: "paragraph", content: [] }] };
  }
}

function xmlFragmentToNodes(fragment) {
  const nodes = [];
  fragment.forEach(child => {
    const n = xmlElemToNode(child);
    if (n) nodes.push(n);
  });
  return nodes;
}

function xmlElemToNode(el) {
  if (el instanceof Y.XmlText) {
    const text = el.toString();
    return text ? { type: "paragraph", content: [{ type: "text", text }] } : null;
  }
  if (el instanceof Y.XmlElement) {
    const tag      = el.nodeName?.toLowerCase();
    const children = [];
    el.forEach(child => { const n = xmlElemToNode(child); if (n) children.push(n); });
    if (tag === "paragraph" || tag === "p")
      return { type: "paragraph", content: children };
    if (tag?.startsWith("heading")) {
      const level = parseInt(el.getAttribute("level") || "1", 10);
      return { type: "heading", attrs: { level }, content: children };
    }
    return children.length > 0
      ? { type: "paragraph", content: children }
      : null;
  }
  return null;
}

/* ── Binary message helpers ─────────────────────────────────────────────── */
function sendMsg(ws, encoder) {
  if (ws.readyState === WebSocket.OPEN)
    ws.send(encoding.toUint8Array(encoder));
}

function broadcastUpdate(state, update, originWs) {
  const enc = encoding.createEncoder();
  encoding.writeVarUint(enc, MESSAGE_SYNC);
  syncProtocol.writeUpdate(enc, update);
  const msg = encoding.toUint8Array(enc);
  state.clients.forEach(client => {
    if (client !== originWs && client.readyState === WebSocket.OPEN)
      client.send(msg);
  });
}

function broadcastAwareness(state, changedClients, originWs) {
  if (changedClients.length === 0) return;
  const update = awarenessProtocol.encodeAwarenessUpdate(
    state.awareness, changedClients,
  );
  const enc = encoding.createEncoder();
  encoding.writeVarUint(enc, MESSAGE_AWARENESS);
  encoding.writeVarUint8Array(enc, update);
  const msg = encoding.toUint8Array(enc);
  state.clients.forEach(client => {
    if (client !== originWs && client.readyState === WebSocket.OPEN)
      client.send(msg);
  });
}

/* ── Per-message handler ─────────────────────────────────────────────────── */
function handleMessage(ws, state, message) {
  const dec     = decoding.createDecoder(new Uint8Array(message));
  const msgType = decoding.readVarUint(dec);

  switch (msgType) {
    case MESSAGE_SYNC: {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MESSAGE_SYNC);
      const syncType = syncProtocol.readSyncMessage(dec, enc, state.ydoc, ws);
      if (encoding.length(enc) > 1) sendMsg(ws, enc);
      break;
    }
    case MESSAGE_AWARENESS: {
      awarenessProtocol.applyAwarenessUpdate(
        state.awareness,
        decoding.readVarUint8Array(dec),
        ws,
      );
      break;
    }
    default:
      logger.warn(`Unknown WS message type: ${msgType}`);
  }
}

/* ── WebSocket Server factory ────────────────────────────────────────────── */
function createWSServer(port) {
  const wss = new WebSocket.Server({ port });

  wss.on("connection", async (ws, req) => {
    // ── Parse URL ──────────────────────────────────────────────────────────
    // y-websocket builds: ws://host:port/<roomId>?token=<jwt>
    const baseUrl = `ws://localhost:${port}`;
    const fullUrl = new URL(req.url, baseUrl);
    const roomId  = fullUrl.pathname.split("/").filter(Boolean)[0];
    const token   = fullUrl.searchParams.get("token");

    // ── Auth ───────────────────────────────────────────────────────────────
    if (!token || !roomId) {
      logger.warn("WS rejected: missing token or roomId");
      ws.close(4001, "Unauthorized");
      return;
    }
    const payload = verifyAccessToken(token);
    if (!payload) {
      logger.warn("WS rejected: invalid JWT");
      ws.close(4001, "Unauthorized");
      return;
    }

    // ── Room access ─────────────────────────────────────────────────────────
    const state = await getOrCreateRoom(roomId);
    if (!state) {
      logger.warn(`WS rejected: room ${roomId} not found`);
      ws.close(4004, "Room not found");
      return;
    }

    const room = await Room.findOne({ roomId });
    if (!room || !room.canAccess(payload.email, payload.sub)) {
      logger.warn(`WS access denied: ${payload.email} → room ${roomId}`);
      ws.close(4003, "Access denied");
      return;
    }

    // Cancel any pending eviction
    clearTimeout(state.evictTimer);
    state.evictTimer = null;

    // ── Register client ─────────────────────────────────────────────────────
    ws.userData = payload;
    state.clients.add(ws);
    logger.info(
      `WS connected: ${payload.email} → ${roomId} (${state.clients.size} online)`,
    );

    // ── Initial sync: send SyncStep1 ────────────────────────────────────────
    const syncEnc = encoding.createEncoder();
    encoding.writeVarUint(syncEnc, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(syncEnc, state.ydoc);
    sendMsg(ws, syncEnc);

    // Send current awareness to new client
    const existingClients = Array.from(state.awareness.states.keys());
    if (existingClients.length > 0) {
      const awEnc = encoding.createEncoder();
      encoding.writeVarUint(awEnc, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        awEnc,
        awarenessProtocol.encodeAwarenessUpdate(state.awareness, existingClients),
      );
      sendMsg(ws, awEnc);
    }

    // ── Listeners ───────────────────────────────────────────────────────────

    // Broadcast Yjs updates to all other peers
    const updateHandler = (update, origin) => {
      if (origin === ws) return;   // don't echo back
      broadcastUpdate(state, update, ws);
    };
    state.ydoc.on("update", updateHandler);

    // Broadcast awareness changes
    const awarenessHandler = ({ added, updated, removed }) => {
      broadcastAwareness(state, [...added, ...updated, ...removed], ws);
    };
    state.awareness.on("change", awarenessHandler);

    // ── Incoming messages ───────────────────────────────────────────────────
    ws.on("message", message => {
      try {
        handleMessage(ws, state, message);
      } catch (err) {
        logger.error(`WS msg error (${roomId}): ${err.message}`);
      }
    });

    // ── Disconnect ──────────────────────────────────────────────────────────
    ws.on("close", async () => {
      state.clients.delete(ws);
      state.ydoc.off("update", updateHandler);
      state.awareness.off("change", awarenessHandler);

      // Remove presence for this client
      awarenessProtocol.removeAwarenessStates(
        state.awareness, [state.ydoc.clientID], "disconnect",
      );

      logger.info(
        `WS disconnected: ${payload.email} from ${roomId} (${state.clients.size} remaining)`,
      );

      if (state.clients.size === 0) {
        // Persist immediately when room empties
        await persistRoom(roomId, state);
        // Schedule eviction after TTL
        state.evictTimer = setTimeout(
          () => { if (state.clients.size === 0) destroyRoom(roomId); },
          ROOM_TTL_MS,
        );
      }
    });

    ws.on("error", err =>
      logger.error(`WS error (${payload.email}, ${roomId}): ${err.message}`),
    );
  });

  wss.on("error", err => logger.error(`WS server error: ${err.message}`));
  return wss;
}

module.exports = { createWSServer, roomRegistry };
