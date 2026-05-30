/**
 * Room Model
 *
 * A Room is the top-level container for a collaborative editing session.
 * Each Room has exactly one Document. Access is controlled by an allowlist
 * of email addresses managed by the room owner.
 */

const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const accessEntrySchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: {
      type: String,
      enum: ["editor", "viewer"],
      default: "editor",
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    // Human-readable room ID used in URLs (e.g. "abc-123-xyz")
    roomId: {
      type: String,
      unique: true,
      default: () => uuidv4().slice(0, 12),
      index: true,
    },
    name: {
      type: String,
      required: [true, "Room name is required"],
      trim: true,
      maxlength: [200, "Room name cannot exceed 200 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // Email allowlist — the owner's email is implicitly always allowed
    allowedUsers: [accessEntrySchema],
    isPublic: {
      type: Boolean,
      default: false, // private by default
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
    },
    isArchived: { type: Boolean, default: false },
    lastActivity: { type: Date, default: Date.now },
    // Track total number of unique collaborators over time
    collaboratorCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// ── Instance methods ───────────────────────────────────────────────────────────

/**
 * Returns true if the given email has access to this room.
 * The owner always has access regardless of the allowlist.
 */
roomSchema.methods.canAccess = function (email, ownerId) {
  if (this.isPublic) return true;
  // Handle both populated (User object) and unpopulated (ObjectId) owner
  const ownerId_ = this.owner._id || this.owner;
  if (String(ownerId_) === String(ownerId)) return true;
  return this.allowedUsers.some(
    (entry) => entry.email.toLowerCase() === email?.toLowerCase()
  );
};

roomSchema.methods.getRole = function (email, ownerId) {
  // Handle both populated (User object) and unpopulated (ObjectId) owner
  const ownerId_ = this.owner._id || this.owner;
  if (String(ownerId_) === String(ownerId)) return "owner";
  const entry = this.allowedUsers.find(
    (e) => e.email.toLowerCase() === email?.toLowerCase()
  );
  return entry?.role || null;
};

module.exports = mongoose.model("Room", roomSchema);
