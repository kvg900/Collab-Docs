/**
 * Revision Controller
 */
const Room    = require("../models/Room.model");
const docSvc  = require("../services/document.service");

async function getRevisions(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const doc = await docSvc.getDocumentByRoom(room._id);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    const revisions = await docSvc.getRevisions(doc._id);
    res.json(revisions);
  } catch (err) { next(err); }
}

async function getRevision(req, res, next) {
  try {
    const revision = await docSvc.getRevisionById(req.params.revisionId);
    if (!revision) return res.status(404).json({ error: "Revision not found" });

    const room = await Room.findById(revision.room);
    if (!room || !room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    res.json(revision);
  } catch (err) { next(err); }
}

async function createManualRevision(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const doc = await docSvc.getDocumentByRoom(room._id);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    const revision = await docSvc.createRevision({
      documentId:    doc._id,
      roomId:        room._id,
      contentJSON:   doc.content,
      yjsStateBuffer: doc.yjsState,
      userId:        req.user.sub,
      label:         req.body.label || `Saved ${new Date().toLocaleString()}`,
      type:          "manual",
    });

    res.status(201).json(revision);
  } catch (err) { next(err); }
}

async function revertRevision(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    // Only owner can revert
    if (room.owner.toString() !== req.user.sub)
      return res.status(403).json({ error: "Only the room owner can revert revisions" });

    await docSvc.revertToRevision({
      revisionId: req.params.revisionId,
      roomId:     room._id,
      userId:     req.user.sub,
    });

    res.json({ message: "Document reverted successfully" });
  } catch (err) { next(err); }
}

module.exports = { getRevisions, getRevision, createManualRevision, revertRevision };
