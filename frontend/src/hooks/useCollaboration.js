/**
 * useCollaboration
 *
 * Manages the entire Yjs + WebSocket collaboration lifecycle:
 *   - Creates a Y.Doc and WebsocketProvider
 *   - Handles connection state (connecting / connected / disconnected / error)
 *   - Exposes the provider so Tiptap extensions can bind to it
 *   - Cleans up on unmount or roomId change
 *
 * The WebSocket URL format: ws://<host>:<WS_PORT>/<roomId>?token=<jwt>
 */

import { useEffect, useRef, useState, useCallback } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";

const WS_BASE = import.meta.env.VITE_WS_URL || "ws://localhost:5001";

export const CONNECTION_STATUS = {
  IDLE: "idle",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  DISCONNECTED: "disconnected",
  ERROR: "error",
};

export function useCollaboration({ roomId, token, user }) {
  const ydocRef = useRef(null);
  const providerRef = useRef(null);
  const [status, setStatus] = useState(CONNECTION_STATUS.IDLE);
  const [connectedUsers, setConnectedUsers] = useState([]);

  const cleanup = useCallback(() => {
    if (providerRef.current) {
      providerRef.current.awareness.setLocalState(null);
      providerRef.current.disconnect();
      providerRef.current.destroy();
      providerRef.current = null;
    }
    if (ydocRef.current) {
      ydocRef.current.destroy();
      ydocRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!roomId || !token) return;

    cleanup();

    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    const wsUrl = `${WS_BASE}/${roomId}?token=${encodeURIComponent(token)}`;

    const provider = new WebsocketProvider(wsUrl, roomId, ydoc, {
      connect: true,
      // y-websocket will handle the URL internally
      WebSocketPolyfill: WebSocket,
    });
    providerRef.current = provider;

    setStatus(CONNECTION_STATUS.CONNECTING);

    // Set local awareness (presence info)
    if (user) {
      provider.awareness.setLocalStateField("user", {
        name: user.name,
        email: user.email,
        color: user.presenceColor || "#F59E0B",
        userId: user._id,
      });
    }

    // Connection event handlers
    provider.on("status", ({ status: s }) => {
      if (s === "connected") setStatus(CONNECTION_STATUS.CONNECTED);
      else if (s === "disconnected") setStatus(CONNECTION_STATUS.DISCONNECTED);
      else if (s === "connecting") setStatus(CONNECTION_STATUS.CONNECTING);
    });

    provider.ws && (provider.ws.onerror = () => setStatus(CONNECTION_STATUS.ERROR));

    // Track presence changes
    const awarenessHandler = () => {
      const states = [];
      provider.awareness.getStates().forEach((state, clientId) => {
        if (state?.user && clientId !== ydoc.clientID) {
          states.push({ ...state.user, clientId });
        }
      });
      setConnectedUsers(states);
    };

    provider.awareness.on("change", awarenessHandler);
    // Initial call
    awarenessHandler();

    return cleanup;
  }, [roomId, token]);

  return {
    ydoc: ydocRef.current,
    provider: providerRef.current,
    status,
    connectedUsers,
  };
}
