/**
 * Document Model
 *
 * Stores the Tiptap document as JSON (ProseMirror format) along with
 * the binary Yjs state vector for resuming collaborative sessions.
 * Revision snapshots are referenced separately for scalability.
 */

const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "Untitled Document",
    },
    // ProseMirror/Tiptap JSON representation — used for export / display
    content: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        type: "doc",
        content: [{ type: "paragraph", content: [] }],
      },
    },
    // Binary Yjs document state (Buffer) — used to resume real-time collab
    yjsState: {
      type: Buffer,
      default: null,
    },
    // Plaintext excerpt for search / preview (first ~500 chars)
    textPreview: {
      type: String,
      maxlength: 500,
      default: "",
    },
    wordCount: { type: Number, default: 0 },
    characterCount: { type: Number, default: 0 },
    lastEditedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Document", documentSchema);
