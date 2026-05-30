/**
 * Document Controller
 */
const Room      = require("../models/Room.model");
const docSvc    = require("../services/document.service");
const exportSvc = require("../services/export.service");

async function getDocument(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const doc = await docSvc.getDocumentByRoom(room._id);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    res.json(doc);
  } catch (err) { next(err); }
}

async function saveContent(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const { content } = req.body;
    if (!content) return res.status(400).json({ error: "Content is required" });

    const doc = await docSvc.saveDocumentState({
      roomId:        room._id,
      contentJSON:   content,
      yjsStateBuffer: null,   // REST saves don't carry Yjs state
      userId:        req.user.sub,
    });

    res.json({ message: "Saved", updatedAt: doc.updatedAt, title: doc.title });
  } catch (err) { next(err); }
}

async function exportDocument(req, res, next) {
  try {
    const { format } = req.params;
    if (!["pdf", "docx"].includes(format))
      return res.status(400).json({ error: "Format must be 'pdf' or 'docx'" });

    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const doc = await docSvc.getDocumentByRoom(room._id);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    const title = doc.title || room.name || "Document";

    if (format === "pdf") {
      const buffer = await exportSvc.exportToPDF(doc.content, title);
      res.set({
        "Content-Type":        "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(title)}.pdf"`,
      });
      return res.send(buffer);
    }

    // docx
    const buffer = await exportSvc.exportToDOCX(doc.content, title);
    res.set({
      "Content-Type":        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(title)}.docx"`,
    });
    return res.send(buffer);
  } catch (err) { next(err); }
}

module.exports = { getDocument, saveContent, exportDocument };
