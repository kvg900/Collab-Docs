/**
 * Room Controller
 */

const Room = require("../models/Room.model");
const Document = require("../models/Document.model");
const { createDocument } = require("../services/document.service");

// ── Create room ────────────────────────────────────────────────────────────────

async function createRoom(req, res, next) {
  try {
    const { name, description, isPublic } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "Room name is required" });

    const room = await Room.create({
      name: name.trim(),
      description: description?.trim() || "",
      isPublic: Boolean(isPublic),
      // Authentication middleware sets req.user after validating the auth token,
      // typically sent in the Authorization header; it is not part of req.body.
      owner: req.user.sub,
    });

    // Create the associated document
    const doc = await createDocument(room._id);
    room.document = doc._id;
    await room.save();

    await room.populate("owner", "name email presenceColor");
    res.status(201).json(room);
  } catch (err) {
    next(err);
  }
}

// ── Get my rooms (owned + allowed) ────────────────────────────────────────────

async function getMyRooms(req, res, next) {
  try {
    const userId = req.user.sub;
    const email = req.user.email;

    const rooms = await Room.find({
      isArchived: false,
      $or: [
        { owner: userId },
        { "allowedUsers.email": email.toLowerCase() },
      ],
    })
      .populate("owner", "name email presenceColor")
      .populate("document", "title wordCount updatedAt textPreview")
      .sort({ lastActivity: -1 })
      .lean();

    res.json(rooms);
  } catch (err) {
    next(err);
  }
}

// ── Get single room ────────────────────────────────────────────────────────────

async function getRoom(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId })
      .populate("owner", "name email presenceColor")
      .populate("document", "title wordCount updatedAt textPreview");

    if (!room) return res.status(404).json({ error: "Room not found" });

    if (!room.canAccess(req.user.email, req.user.sub)) {
      return res.status(403).json({ error: "You do not have access to this room" });
    }

    res.json(room);
  } catch (err) {
    next(err);
  }
}

// ── Join room by ID ────────────────────────────────────────────────────────────

async function joinRoom(req, res, next) {
  try {
    const { roomId } = req.body;
    if (!roomId?.trim()) return res.status(400).json({ error: "Room ID is required" });

    const room = await Room.findOne({ roomId: roomId.trim() })
      .populate("owner", "name email presenceColor")
      .populate("document", "title");

    if (!room) return res.status(404).json({ error: "Room not found" });

    if (!room.canAccess(req.user.email, req.user.sub)) {
      return res.status(403).json({
        error: "Access denied. Ask the room owner to add your email to the access list.",
      });
    }

    // Track collaborator count
    await Room.findByIdAndUpdate(room._id, {
      lastActivity: new Date(),
      $addToSet: {}, // collaboratorCount tracked via presence
    });

    res.json(room);
  } catch (err) {
    next(err);
  }
}

// ── Manage access list (owner only) ───────────────────────────────────────────

async function updateAccess(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });

    if (room.owner.toString() !== req.user.sub) {
      return res.status(403).json({ error: "Only the room owner can manage access" });
    }

    const { action, email, role } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    const normalizedEmail = email.toLowerCase().trim();

    if (action === "add") {
      const exists = room.allowedUsers.some((u) => u.email === normalizedEmail);
      if (!exists) {
        room.allowedUsers.push({ email: normalizedEmail, role: role || "editor" });
      } else {
        // Update role if already present
        const idx = room.allowedUsers.findIndex((u) => u.email === normalizedEmail);
        room.allowedUsers[idx].role = role || "editor";
      }
    } else if (action === "remove") {
      room.allowedUsers = room.allowedUsers.filter((u) => u.email !== normalizedEmail);
    } else {
      return res.status(400).json({ error: "Action must be 'add' or 'remove'" });
    }

    await room.save();
    res.json({ allowedUsers: room.allowedUsers });
  } catch (err) {
    next(err);
  }
}

// ── Update room settings ───────────────────────────────────────────────────────

async function updateRoom(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });

    if (room.owner.toString() !== req.user.sub) {
      return res.status(403).json({ error: "Only the owner can update room settings" });
    }

    const { name, description, isPublic } = req.body;
    if (name !== undefined) room.name = name.trim();
    if (description !== undefined) room.description = description.trim();
    if (isPublic !== undefined) room.isPublic = Boolean(isPublic);

    await room.save();
    res.json(room);
  } catch (err) {
    next(err);
  }
}

// ── Delete / archive room ──────────────────────────────────────────────────────

async function archiveRoom(req, res, next) {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId });
    if (!room) return res.status(404).json({ error: "Room not found" });

    if (room.owner.toString() !== req.user.sub) {
      return res.status(403).json({ error: "Only the owner can archive this room" });
    }

    room.isArchived = true;
    await room.save();
    res.json({ message: "Room archived" });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createRoom,
  getMyRooms,
  getRoom,
  joinRoom,
  updateAccess,
  updateRoom,
  archiveRoom,
};
