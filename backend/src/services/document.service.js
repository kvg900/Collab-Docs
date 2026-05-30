/**
 * Document Service
 *
 * Handles document CRUD, Yjs state persistence, and revision snapshots.
 */

const Document = require("../models/Document.model");
const Revision = require("../models/Revision.model");
const logger   = require("../config/logger");

const MAX_REVISIONS_PER_DOC = 50;

// ── Text extraction ────────────────────────────────────────────────────────────
function extractText(node) {
  if (!node) return "";
  if (node.type === "text") return node.text || "";
  if (!node.content) return "";
  return node.content.map(extractText).join(" ");
}

function computeStats(contentJSON) {
  const text  = extractText(contentJSON);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return {
    textPreview:    text.slice(0, 500),
    wordCount:      words,
    characterCount: text.length,
  };
}

function extractTitle(contentJSON) {
  // Use first heading or first paragraph text as title
  if (!contentJSON?.content) return "Untitled Document";
  for (const node of contentJSON.content) {
    const text = extractText(node).trim();
    if (text) return text.slice(0, 200);
  }
  return "Untitled Document";
}

// ── Core CRUD ──────────────────────────────────────────────────────────────────

async function getDocumentByRoom(roomId) {
  return Document.findOne({ room: roomId })
    .populate("lastEditedBy", "name email presenceColor");
}

async function createDocument(roomId) {
  return Document.create({ room: roomId });
}

async function saveDocumentState({ roomId, contentJSON, yjsStateBuffer, userId }) {
  const stats = computeStats(contentJSON);
  const title = extractTitle(contentJSON);

  const updateFields = {
    content:       contentJSON,
    title,
    lastEditedBy:  userId,
    ...stats,
  };
  // Only update yjsState when provided (REST saves don't have it)
  if (yjsStateBuffer != null) {
    updateFields.yjsState = yjsStateBuffer;
  }

  const doc = await Document.findOneAndUpdate(
    { room: roomId },
    updateFields,
    { new: true, upsert: false },
  );

  if (!doc) logger.warn(`saveDocumentState: no document for room ${roomId}`);
  return doc;
}

async function getYjsState(roomId) {
  const doc = await Document.findOne({ room: roomId }).select("yjsState");
  return doc?.yjsState || null;
}

// ── Revision management ────────────────────────────────────────────────────────

async function createRevision({
  documentId, roomId, contentJSON, yjsStateBuffer,
  userId, label, type = "auto",
}) {
  const stats = computeStats(contentJSON);

  const revision = await Revision.create({
    document:  documentId,
    room:      roomId,
    content:   contentJSON,
    yjsState:  yjsStateBuffer,
    createdBy: userId || null,
    label:     label || `Auto-save ${new Date().toLocaleString()}`,
    type,
    wordCount: stats.wordCount,
  });

  // Prune old revisions
  const count = await Revision.countDocuments({ document: documentId });
  if (count > MAX_REVISIONS_PER_DOC) {
    const oldest = await Revision.find({ document: documentId })
      .sort({ createdAt: 1 })
      .limit(count - MAX_REVISIONS_PER_DOC)
      .select("_id");
    await Revision.deleteMany({ _id: { $in: oldest.map(r => r._id) } });
  }

  return revision;
}

async function getRevisions(documentId) {
  return Revision.find({ document: documentId })
    .sort({ createdAt: -1 })
    .populate("createdBy", "name email presenceColor")
    .select("-yjsState -content")   // exclude heavy fields from list
    .lean();
}

async function getRevisionById(revisionId) {
  return Revision.findById(revisionId)
    .populate("createdBy", "name email presenceColor")
    .lean();
}

async function revertToRevision({ revisionId, roomId, userId }) {
  const revision = await Revision.findById(revisionId);
  if (!revision) throw Object.assign(new Error("Revision not found"), { statusCode: 404 });

  const doc = await Document.findOne({ room: roomId });
  if (!doc) throw Object.assign(new Error("Document not found"), { statusCode: 404 });

  // Save current state before reverting
  await createRevision({
    documentId:    doc._id,
    roomId,
    contentJSON:   doc.content,
    yjsStateBuffer: doc.yjsState,
    userId,
    label:         `Before revert to "${revision.label}"`,
    type:          "manual",
  });

  // Apply revision
  const stats = computeStats(revision.content);
  await Document.findByIdAndUpdate(doc._id, {
    content:      revision.content,
    yjsState:     revision.yjsState,
    lastEditedBy: userId,
    title:        extractTitle(revision.content),
    ...stats,
  });

  return revision;
}

module.exports = {
  getDocumentByRoom,
  createDocument,
  saveDocumentState,
  getYjsState,
  createRevision,
  getRevisions,
  getRevisionById,
  revertToRevision,
  extractText,
};
