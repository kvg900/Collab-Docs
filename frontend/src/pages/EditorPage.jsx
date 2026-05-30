/**
 * EditorPage
 *
 * Main collaborative editing view. Orchestrates:
 *  - CollaborativeEditor (Tiptap + Yjs)
 *  - EditorToolbar
 *  - PresenceBar (online users)
 *  - Sidebar panels: Comments, Revision History, Access Management
 *  - File import modal (PDF / DOCX)
 *  - Export (PDF / DOCX)
 *  - Auto-save (REST fallback every 30 s) + Ctrl/Cmd+S manual save
 *  - Revision preview / restore
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth }          from "../contexts/AuthContext";
import { useRoom }          from "../hooks/useRoom";
import { useComments }      from "../hooks/useComments";
import { useRevisions }     from "../hooks/useRevisions";
import CollaborativeEditor  from "../components/editor/CollaborativeEditor";
import EditorToolbar        from "../components/editor/EditorToolbar";
import Sidebar              from "../components/editor/Sidebar";
import PresenceBar          from "../components/editor/PresenceBar";
import FileUploadModal      from "../components/editor/FileUploadModal";
import RevisionHistoryPanel from "../components/editor/RevisionHistoryPanel";
import CommentsPanel        from "../components/editor/CommentsPanel";
import toast from "react-hot-toast";
import api  from "../services/api";

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function EditorPage() {
  const { roomId }                  = useParams();
  const { user, getAccessToken }    = useAuth();
  const navigate                    = useNavigate();

  const {
    room, document: roomDoc, loading, error,
    updateAccess, saveContent,
  } = useRoom(roomId);

  const {
    comments, addComment, addReply, resolveComment,
  } = useComments(roomId);

  const {
    revisions, getRevisionContent,
    createManualRevision, revertToRevision,
  } = useRevisions(roomId);

  const [editor,          setEditor]          = useState(null);
  const [sidebarTab,      setSidebarTab]      = useState(null);   // "comments"|"history"|"access"|null
  const [showFileUpload,  setShowFileUpload]  = useState(false);
  const [previewRevision, setPreviewRevision] = useState(null);
  const [isSaving,        setIsSaving]        = useState(false);

  /* ── Auto-save fallback (REST) every 30 s ─────────────────────────────── */
  const triggerSave = useCallback(async () => {
    if (!editor || !roomId) return;
    setIsSaving(true);
    try {
      await saveContent(editor.getJSON());
    } catch (_) {}
    setIsSaving(false);
  }, [editor, roomId, saveContent]);

  useEffect(() => {
    if (!editor) return;
    const id = setInterval(triggerSave, 30_000);
    return () => clearInterval(id);
  }, [editor, triggerSave]);

  /* ── Ctrl/Cmd+S manual save ───────────────────────────────────────────── */
  useEffect(() => {
    const handler = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        triggerSave();
        toast.success("Saved", { duration: 1500 });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [triggerSave]);

  /* ── File import ──────────────────────────────────────────────────────── */
  const handleFileParsed = useCallback(contentJSON => {
    if (!editor) return;
    editor.commands.setContent(contentJSON, true);
    toast.success("File imported into editor");
  }, [editor]);

  /* ── Revision preview ─────────────────────────────────────────────────── */
  const handlePreviewRevision = useCallback(async revisionId => {
    const rev = await getRevisionContent(revisionId);
    setPreviewRevision(rev);
  }, [getRevisionContent]);

  /* ── Revision restore ─────────────────────────────────────────────────── */
  const handleRevert = useCallback(async revisionId => {
    await revertToRevision(revisionId);
    // Reload fresh content from DB into editor
    const { data } = await api.get(`/documents/${roomId}`);
    if (editor && data.content) {
      editor.commands.setContent(data.content, true);
    }
    setPreviewRevision(null);
    toast.success("Document restored to selected version");
  }, [revertToRevision, roomId, editor]);

  /* ── Export ───────────────────────────────────────────────────────────── */
  const handleExport = useCallback(async format => {
    toast.loading(`Exporting as ${format.toUpperCase()}…`, { id: "export" });
    try {
      const resp = await api.get(`/documents/${roomId}/export/${format}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const a   = Object.assign(document.createElement("a"), {
        href:     url,
        download: `${room?.name || "document"}.${format}`,
      });
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success(`Exported as ${format.toUpperCase()}`, { id: "export" });
    } catch (err) {
      toast.error("Export failed — please try again", { id: "export" });
    }
  }, [roomId, room]);

  /* ── Add comment (from toolbar selection or comment panel) ───────────── */
  const handleAddComment = useCallback(async (content, selection) => {
    try {
      await addComment(content, selection);
      setSidebarTab("comments");
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to add comment");
    }
  }, [addComment]);

  /* ── Derived ──────────────────────────────────────────────────────────── */
  const isOwner = room && user && (
    room.owner?._id === user._id || room.owner === user._id
  );
  const token = getAccessToken();

  /* ── Loading / error states ───────────────────────────────────────────── */
  if (loading) return <EditorSkeleton />;

  if (error) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <div className="text-5xl mb-4">🔒</div>
          <h2 className="font-serif text-2xl font-medium text-ink-900 mb-2">
            Access denied
          </h2>
          <p className="text-ink-500 text-sm mb-6">{error}</p>
          <Link
            to="/dashboard"
            className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-ink-900 rounded-lg text-sm font-semibold transition-colors"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  /* ── Layout ───────────────────────────────────────────────────────────── */
  return (
    <div className="flex flex-col h-screen bg-ink-50 overflow-hidden">

      {/* ── Top navigation bar ──────────────────────────────────────────── */}
      <header className="bg-white border-b border-ink-100 flex items-center px-4 py-2 gap-3 z-20 shrink-0">
        {/* Back + logo */}
        <Link
          to="/dashboard"
          className="flex items-center gap-1.5 text-ink-400 hover:text-ink-700 transition-colors mr-1 shrink-0"
          title="Back to dashboard"
        >
          <ChevronLeftIcon />
          <Logo />
        </Link>

        {/* Room info */}
        <div className="flex-1 min-w-0">
          <h1 className="font-medium text-ink-800 text-sm truncate leading-tight">
            {room?.name}
          </h1>
          <div className="flex items-center gap-2">
            <code className="text-[10px] text-ink-300 font-mono">{roomId}</code>
            {isSaving && (
              <span className="text-[10px] text-ink-400 animate-pulse">Saving…</span>
            )}
          </div>
        </div>

        {/* Presence avatars */}
        <PresenceBar />

        {/* Action buttons */}
        <div className="flex items-center gap-0.5 shrink-0">
          <TopBtn
            title="Comments"
            active={sidebarTab === "comments"}
            badge={comments.length}
            onClick={() => setSidebarTab(t => t === "comments" ? null : "comments")}
          >
            <CommentIcon />
          </TopBtn>

          <TopBtn
            title="Version history"
            active={sidebarTab === "history"}
            onClick={() => setSidebarTab(t => t === "history" ? null : "history")}
          >
            <HistoryIcon />
          </TopBtn>

          <TopBtn title="Import PDF / DOCX" onClick={() => setShowFileUpload(true)}>
            <UploadIcon />
          </TopBtn>

          <div className="w-px h-5 bg-ink-100 mx-1" />

          <ExportDropdown onExport={handleExport} />

          {isOwner && (
            <TopBtn
              title="Manage access"
              active={sidebarTab === "access"}
              onClick={() => setSidebarTab(t => t === "access" ? null : "access")}
            >
              <UsersIcon />
            </TopBtn>
          )}

          <TopBtn
            title="Save revision now"
            onClick={() => {
              createManualRevision();
              toast.success("Revision saved");
            }}
          >
            <SaveIcon />
          </TopBtn>
        </div>
      </header>

      {/* ── Formatting toolbar ───────────────────────────────────────────── */}
      {editor && (
        <EditorToolbar editor={editor} onAddComment={handleAddComment} />
      )}

      {/* ── Main workspace ───────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Editor canvas */}
        <main className="flex-1 overflow-y-auto">
          {previewRevision && (
            <RevisionPreviewBanner
              revision={previewRevision}
              onClose={() => setPreviewRevision(null)}
              onRevert={() => handleRevert(previewRevision._id)}
            />
          )}

          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="bg-white rounded-xl shadow-paper-md overflow-hidden">
              {token ? (
                <CollaborativeEditor
                  key={roomId}
                  roomId={roomId}
                  token={token}
                  user={user}
                  initialContent={
                    previewRevision ? previewRevision.content : roomDoc?.content
                  }
                  readOnly={!!previewRevision}
                  onEditorReady={setEditor}
                />
              ) : (
                <div className="p-12 text-center text-ink-400 text-sm">
                  Authenticating…
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Sidebar */}
        {sidebarTab && (
          <Sidebar tab={sidebarTab} onClose={() => setSidebarTab(null)}>
            {sidebarTab === "comments" && (
              <CommentsPanel
                comments={comments}
                editor={editor}
                onAddComment={handleAddComment}
                onAddReply={addReply}
                onResolve={resolveComment}
              />
            )}
            {sidebarTab === "history" && (
              <RevisionHistoryPanel
                revisions={revisions}
                onPreview={handlePreviewRevision}
                onRevert={handleRevert}
                onSaveNow={label => {
                  createManualRevision(label);
                }}
              />
            )}
            {sidebarTab === "access" && isOwner && (
              <AccessPanel room={room} onUpdateAccess={updateAccess} />
            )}
          </Sidebar>
        )}
      </div>

      {/* File upload modal */}
      {showFileUpload && (
        <FileUploadModal
          roomId={roomId}
          onParsed={handleFileParsed}
          onClose={() => setShowFileUpload(false)}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/*  Sub-components                                                             */
/* ═══════════════════════════════════════════════════════════════════════════ */

function TopBtn({ children, title, active, onClick, badge = 0 }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`relative p-1.5 rounded-lg transition-colors ${
        active
          ? "bg-amber-100 text-amber-700"
          : "text-ink-500 hover:text-ink-800 hover:bg-ink-100"
      }`}
    >
      {children}
      {badge > 0 && (
        <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-amber-400 rounded-full text-[8px] font-bold text-ink-900 flex items-center justify-center leading-none">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </button>
  );
}

function ExportDropdown({ onExport }) {
  const [open, setOpen] = useState(false);
  // close on outside click
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("click", close, { once: true });
  }, [open]);

  return (
    <div className="relative">
      <TopBtn title="Export document" onClick={e => { e.stopPropagation(); setOpen(v => !v); }}>
        <ExportIcon />
      </TopBtn>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-paper-lg border border-ink-100 py-1.5 w-44 z-50 animate-scale-in">
          {[
            { format: "pdf",  label: "📄  Export as PDF"  },
            { format: "docx", label: "📝  Export as DOCX" },
          ].map(({ format, label }) => (
            <button
              key={format}
              onClick={() => { onExport(format); setOpen(false); }}
              className="w-full text-left px-4 py-2 text-sm text-ink-700 hover:bg-ink-50 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RevisionPreviewBanner({ revision, onClose, onRevert }) {
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <span className="text-amber-800 text-sm font-medium truncate block">
          Previewing: {revision.label || "Revision"}
        </span>
        <span className="text-amber-600 text-xs">Read-only preview</span>
      </div>
      <button
        onClick={onRevert}
        className="shrink-0 px-3 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-semibold hover:bg-amber-600 transition-colors"
      >
        Restore this version
      </button>
      <button
        onClick={onClose}
        className="shrink-0 text-amber-600 hover:text-amber-900 text-xl leading-none transition-colors"
      >
        ×
      </button>
    </div>
  );
}

function AccessPanel({ room, onUpdateAccess }) {
  const [email,   setEmail]   = useState("");
  const [role,    setRole]    = useState("editor");
  const [loading, setLoading] = useState(false);

  const handleAdd = async e => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await onUpdateAccess("add", email.trim(), role);
      toast.success(`Access granted to ${email}`);
      setEmail("");
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update access");
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async emailToRemove => {
    try {
      await onUpdateAccess("remove", emailToRemove);
      toast.success("Access removed");
    } catch (err) {
      toast.error("Failed to remove access");
    }
  };

  return (
    <div className="p-4 space-y-5 overflow-y-auto">
      {/* Room ID */}
      <div className="bg-ink-50 rounded-xl p-3 border border-ink-100">
        <p className="text-xs font-semibold text-ink-600 mb-1.5">Room ID (share to invite)</p>
        <code className="text-sm font-mono text-ink-800 select-all break-all">{room.roomId}</code>
      </div>

      {/* Add user */}
      <form onSubmit={handleAdd} className="space-y-2">
        <p className="text-sm font-semibold text-ink-800">Invite by email</p>
        <input
          type="email" required
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="colleague@example.com"
          className="w-full px-3 py-2 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <div className="flex gap-2">
          <select
            value={role} onChange={e => setRole(e.target.value)}
            className="flex-1 px-2 py-2 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
          >
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="px-3 py-2 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm disabled:opacity-50 transition-colors"
          >
            {loading ? "…" : "Invite"}
          </button>
        </div>
      </form>

      {/* Current access list */}
      <div>
        <p className="text-sm font-semibold text-ink-800 mb-2">
          Access list
          <span className="text-ink-400 font-normal ml-1">
            ({(room.allowedUsers?.length || 0) + 1})
          </span>
        </p>

        {/* Owner (always first) */}
        <div className="flex items-center justify-between py-2 border-b border-ink-50">
          <div>
            <p className="text-sm text-ink-800">{room.owner?.email || room.owner?.name}</p>
            <span className="text-xs text-amber-600 font-medium">Owner</span>
          </div>
        </div>

        {room.allowedUsers?.length === 0 && (
          <p className="text-xs text-ink-400 mt-2">
            No collaborators added yet.
          </p>
        )}
        {room.allowedUsers?.map(u => (
          <div
            key={u.email}
            className="flex items-center justify-between py-2 border-b border-ink-50 last:border-0"
          >
            <div>
              <p className="text-sm text-ink-800 truncate max-w-[160px]">{u.email}</p>
              <span className="text-xs text-ink-400 capitalize">{u.role}</span>
            </div>
            <button
              onClick={() => handleRemove(u.email)}
              className="text-xs text-red-500 hover:text-red-700 transition-colors px-1"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="flex flex-col h-screen bg-ink-50">
      <div className="bg-white border-b border-ink-100 h-[52px] animate-pulse" />
      <div className="bg-white border-b border-ink-100 h-[42px] animate-pulse opacity-60" />
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-ink-200 border-t-amber-500 rounded-full animate-spin" />
      </div>
    </div>
  );
}

/* ── Icon components ─────────────────────────────────────────────────────── */
const Logo = () => (
  <div className="w-5 h-5 bg-amber-400 rounded flex items-center justify-center">
    <span className="text-ink-900 font-bold text-xs">C</span>
  </div>
);
const ChevronLeftIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M9.78 4.22a.75.75 0 010 1.06L7.06 8l2.72 2.72a.75.75 0 11-1.06 1.06L5.47 8.53a.75.75 0 010-1.06l3.25-3.25a.75.75 0 011.06 0z" clipRule="evenodd"/>
  </svg>
);
const CommentIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd"/>
  </svg>
);
const HistoryIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
  </svg>
);
const UploadIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clipRule="evenodd"/>
  </svg>
);
const ExportIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd"/>
  </svg>
);
const UsersIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
  </svg>
);
const SaveIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V6h5a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h5v5.586l-1.293-1.293zM9 4a1 1 0 012 0v2H9V4z"/>
  </svg>
);
