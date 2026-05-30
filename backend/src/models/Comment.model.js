/**
 * Comment Model
 *
 * Inline document comments anchored by a Tiptap mark range.
 * Supports threaded replies and resolution.
 */

const mongoose = require("mongoose");

const replySchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

const commentSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: {
      type: String,
      required: [true, "Comment content is required"],
      trim: true,
      maxlength: 2000,
    },
    // The text selection this comment is anchored to (from Tiptap)
    selection: {
      from: { type: Number, required: true },
      to: { type: Number, required: true },
      selectedText: { type: String, maxlength: 500 },
    },
    // Unique ID used as the Tiptap comment mark's data-comment-id
    commentMarkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    replies: [replySchema],
    isResolved: { type: Boolean, default: false },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Comment", commentSchema);
