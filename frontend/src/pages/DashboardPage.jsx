import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../services/api";
import toast from "react-hot-toast";
import { formatDistanceToNow } from "date-fns";

// ── Icons (inline SVG) ─────────────────────────────────────────────────────────
const PlusIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
  </svg>
);
const DocumentIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
  </svg>
);
const UsersIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
  </svg>
);
const LogoutIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h7a1 1 0 000-2H4V5h6a1 1 0 000-2H3zm11.293 4.293a1 1 0 011.414 1.414L13.414 11H10a1 1 0 000 2h3.414l2.293 2.293a1 1 0 001.414-1.414l-4-4z" clipRule="evenodd" />
  </svg>
);

// ── Modal wrapper ──────────────────────────────────────────────────────────────
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const handler = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 bg-ink-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-paper-lg w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <h3 className="font-serif text-lg font-medium text-ink-900">{title}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 transition-colors text-xl leading-none">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── Create Room Modal ──────────────────────────────────────────────────────────
function CreateRoomModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/rooms", form);
      toast.success("Room created!");
      onCreated(data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to create room");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-ink-700 mb-1.5">Room name</label>
        <input
          autoFocus required
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          className="w-full px-3.5 py-2.5 border border-ink-200 rounded-lg bg-white text-ink-800 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent text-sm"
          placeholder="Q4 Marketing Brief"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-ink-700 mb-1.5">Description <span className="text-ink-400 font-normal">(optional)</span></label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          className="w-full px-3.5 py-2.5 border border-ink-200 rounded-lg bg-white text-ink-800 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent text-sm resize-none"
          placeholder="What is this document about?"
        />
      </div>
      <div className="flex gap-2 pt-2">
        <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-ink-200 text-ink-600 rounded-lg text-sm hover:bg-ink-50 transition-colors">Cancel</button>
        <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm disabled:opacity-60 transition-colors">
          {loading ? "Creating…" : "Create room"}
        </button>
      </div>
    </form>
  );
}

// ── Join Room Modal ────────────────────────────────────────────────────────────
function JoinRoomModal({ onClose, onJoined }) {
  const [roomId, setRoomId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/rooms/join", { roomId: roomId.trim() });
      toast.success(`Joined "${data.name}"!`);
      onJoined(data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Could not join room");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-ink-700 mb-1.5">Room ID</label>
        <input
          autoFocus required
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          className="w-full px-3.5 py-2.5 border border-ink-200 rounded-lg bg-white text-ink-800 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent text-sm font-mono"
          placeholder="e.g. a1b2c3d4e5f6"
        />
        <p className="mt-1.5 text-ink-400 text-xs">Ask the room owner to share their room ID with you.</p>
      </div>
      <div className="flex gap-2 pt-2">
        <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-ink-200 text-ink-600 rounded-lg text-sm hover:bg-ink-50 transition-colors">Cancel</button>
        <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm disabled:opacity-60 transition-colors">
          {loading ? "Joining…" : "Join room"}
        </button>
      </div>
    </form>
  );
}

// ── Room Card ─────────────────────────────────────────────────────────────────
function RoomCard({ room, currentUserId, onClick }) {
  const isOwner = room.owner?._id === currentUserId;
  const doc = room.document;
  const wordCount = doc?.wordCount || 0;
  const lastActivity = room.lastActivity || room.updatedAt;

  return (
    <div
      onClick={onClick}
      className="group bg-white rounded-xl border border-ink-100 p-5 cursor-pointer hover:border-amber-300 hover:shadow-paper-md transition-all duration-200"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <DocumentIcon />
          </div>
          <div>
            <h3 className="font-medium text-ink-900 text-sm leading-tight group-hover:text-amber-700 transition-colors line-clamp-1">
              {room.name}
            </h3>
            <span className={`text-xs ${isOwner ? "text-sage-600" : "text-ink-400"}`}>
              {isOwner ? "Owner" : `by ${room.owner?.name}`}
            </span>
          </div>
        </div>
        {room.isPublic && (
          <span className="text-[10px] font-semibold text-sage-700 bg-sage-50 border border-sage-100 px-1.5 py-0.5 rounded-full uppercase tracking-wide">Public</span>
        )}
      </div>

      {room.description && (
        <p className="text-ink-500 text-xs leading-relaxed line-clamp-2 mb-3">{room.description}</p>
      )}

      {doc?.textPreview && (
        <p className="text-ink-400 text-xs italic leading-relaxed line-clamp-2 mb-3 font-serif">
          "{doc.textPreview.slice(0, 120)}…"
        </p>
      )}

      <div className="flex items-center justify-between text-xs text-ink-400">
        <span className="flex items-center gap-1">
          <UsersIcon />
          {room.allowedUsers?.length + 1} member{room.allowedUsers?.length !== 0 ? "s" : ""}
        </span>
        <div className="flex items-center gap-3">
          {wordCount > 0 && <span>{wordCount.toLocaleString()} words</span>}
          {lastActivity && (
            <span>{formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}</span>
          )}
        </div>
      </div>

      {/* Room ID chip */}
      <div className="mt-3 pt-3 border-t border-ink-50">
        <code className="text-[10px] text-ink-300 font-mono">{room.roomId}</code>
      </div>
    </div>
  );
}

// ── Dashboard Page ─────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // "create" | "join"

  useEffect(() => {
    fetchRooms();
  }, []);

  async function fetchRooms() {
    setLoading(true);
    try {
      const { data } = await api.get("/rooms");
      setRooms(data);
    } catch (err) {
      toast.error("Failed to load rooms");
    } finally {
      setLoading(false);
    }
  }

  function handleRoomCreated(room) {
    setRooms((prev) => [room, ...prev]);
    navigate(`/editor/${room.roomId}`);
  }

  function handleRoomJoined(room) {
    // Add to list if not already present
    setRooms((prev) => prev.find((r) => r.roomId === room.roomId) ? prev : [room, ...prev]);
    navigate(`/editor/${room.roomId}`);
  }

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Header */}
      <header className="bg-white border-b border-ink-100 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-amber-400 rounded-md flex items-center justify-center">
              <span className="text-ink-900 font-bold text-sm">C</span>
            </div>
            <span className="font-semibold text-ink-800 text-base tracking-tight">CollabDocs</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: user?.presenceColor || "#F59E0B" }}
              >
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-sm text-ink-700 hidden sm:block">{user?.name}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-ink-100"
            >
              <LogoutIcon />
              <span className="hidden sm:block">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Welcome + actions */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="font-serif text-3xl font-medium text-ink-900">
              Good {getGreeting()}, {user?.name?.split(" ")[0]}.
            </h1>
            <p className="text-ink-500 mt-1 text-sm">
              {rooms.length === 0
                ? "Create your first room to start collaborating."
                : `You have ${rooms.length} collaborative room${rooms.length !== 1 ? "s" : ""}.`}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setModal("join")}
              className="flex items-center gap-1.5 px-4 py-2 border border-ink-200 text-ink-700 rounded-lg text-sm hover:bg-ink-50 transition-colors font-medium"
            >
              Join room
            </button>
            <button
              onClick={() => setModal("create")}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-400 hover:bg-amber-500 text-ink-900 rounded-lg text-sm font-semibold transition-colors"
            >
              <PlusIcon />
              New room
            </button>
          </div>
        </div>

        {/* Rooms grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-ink-100 p-5 h-40 animate-pulse">
                <div className="flex gap-2.5 mb-3">
                  <div className="w-9 h-9 bg-ink-100 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 bg-ink-100 rounded w-3/4" />
                    <div className="h-2.5 bg-ink-100 rounded w-1/2" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-2.5 bg-ink-100 rounded" />
                  <div className="h-2.5 bg-ink-100 rounded w-5/6" />
                </div>
              </div>
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 bg-amber-50 border border-amber-100 rounded-2xl flex items-center justify-center text-amber-400 mb-4">
              <DocumentIcon />
            </div>
            <h3 className="font-serif text-xl font-medium text-ink-800 mb-2">No rooms yet</h3>
            <p className="text-ink-500 text-sm max-w-xs mb-6">
              Create a new collaborative room to start writing with others, or join an existing one with a room ID.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setModal("join")} className="px-4 py-2 border border-ink-200 text-ink-700 rounded-lg text-sm hover:bg-ink-50 transition-colors">Join a room</button>
              <button onClick={() => setModal("create")} className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm transition-colors">Create first room</button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <RoomCard
                key={room._id}
                room={room}
                currentUserId={user?._id}
                onClick={() => navigate(`/editor/${room.roomId}`)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      {modal === "create" && (
        <Modal title="Create new room" onClose={() => setModal(null)}>
          <CreateRoomModal onClose={() => setModal(null)} onCreated={handleRoomCreated} />
        </Modal>
      )}
      {modal === "join" && (
        <Modal title="Join a room" onClose={() => setModal(null)}>
          <JoinRoomModal onClose={() => setModal(null)} onJoined={handleRoomJoined} />
        </Modal>
      )}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
