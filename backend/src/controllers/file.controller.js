/**
 * File Controller — handles PDF/DOCX upload and parsing
 */

const Room = require("../models/Room.model");
const { parseFile } = require("../services/fileParser.service");
const { saveDocumentState, getDocumentByRoom } = require("../services/document.service");

async function uploadAndParse(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub)) {
      return res.status(403).json({ error: "Access denied" });
    }

    const contentJSON = await parseFile(req.file.path);

    // Persist parsed content to the document
    const doc = await getDocumentByRoom(room._id);
    if (doc) {
      await saveDocumentState({
        roomId: room._id,
        contentJSON,
        yjsStateBuffer: null,
        userId: req.user.sub,
      });
    }

    res.json({
      message: "File parsed successfully",
      content: contentJSON,
      originalName: req.file.originalname,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadAndParse };
