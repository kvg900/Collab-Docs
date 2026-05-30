/**
 * Comment Controller
 */
const { v4: uuidv4 } = require("uuid");
const Comment = require("../models/Comment.model");
const Room    = require("../models/Room.model");

async function getComments(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const comments = await Comment.find({ room: room._id, isResolved: false })
      .populate("author",         "name email presenceColor")
      .populate("replies.author", "name email presenceColor")
      .sort({ createdAt: -1 });

    res.json(comments);
  } catch (err) { next(err); }
}

async function createComment(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });
    if (!room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    // Ensure document is populated
    await room.populate("document");

    const { content, selection } = req.body;
    if (!content?.trim())
      return res.status(400).json({ error: "Comment content is required" });
    if (!selection || selection.from == null || selection.to == null)
      return res.status(400).json({ error: "Text selection (from/to) is required" });

    const comment = await Comment.create({
      document:      room.document?._id || room.document,
      room:          room._id,
      author:        req.user.sub,
      content:       content.trim(),
      selection,
      commentMarkId: uuidv4(),
    });

    await comment.populate("author", "name email presenceColor");
    res.status(201).json(comment);
  } catch (err) { next(err); }
}

async function addReply(req, res, next) {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });

    const room = await Room.findById(comment.room);
    if (!room || !room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    const { content } = req.body;
    if (!content?.trim())
      return res.status(400).json({ error: "Reply content is required" });

    comment.replies.push({ author: req.user.sub, content: content.trim() });
    await comment.save();

    await comment.populate("author",         "name email presenceColor");
    await comment.populate("replies.author", "name email presenceColor");
    res.json(comment);
  } catch (err) { next(err); }
}

async function resolveComment(req, res, next) {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });

    const room = await Room.findById(comment.room);
    if (!room || !room.canAccess(req.user.email, req.user.sub))
      return res.status(403).json({ error: "Access denied" });

    comment.isResolved  = true;
    comment.resolvedBy  = req.user.sub;
    comment.resolvedAt  = new Date();
    await comment.save();

    res.json({ message: "Comment resolved", commentMarkId: comment.commentMarkId });
  } catch (err) { next(err); }
}

module.exports = { getComments, createComment, addReply, resolveComment };
