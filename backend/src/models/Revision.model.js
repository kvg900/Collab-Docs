/**
 * Revision Model
 *
 * Snapshots of document content created automatically (every N changes)
 * or manually. Supports viewing and reverting to any revision.
 */

const mongoose = require("mongoose");

const revisionSchema = new mongoose.Schema(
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
      index: true,
    },
    // Full ProseMirror JSON snapshot
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    // Optional full Yjs binary state at this revision
    yjsState: {
      type: Buffer,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    // Human-readable label (auto-generated or user-supplied)
    label: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    // "auto" = system snapshot, "manual" = user-initiated
    type: {
      type: String,
      enum: ["auto", "manual"],
      default: "auto",
    },
    wordCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Keep only the latest 50 revisions per document (TTL-style cleanup runs in service)
revisionSchema.index({ document: 1, createdAt: -1 });

module.exports = mongoose.model("Revision", revisionSchema);
