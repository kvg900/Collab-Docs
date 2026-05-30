/**
 * RevisionHistoryPanel
 *
 * Lists saved document revisions (auto + manual).
 * Allows previewing content and restoring to any revision.
 */

import React, { useState } from "react";
import { formatDistanceToNow, format } from "date-fns";

export default function RevisionHistoryPanel({ revisions, onPreview, onRevert, onSaveNow }) {
  const [loading,      setLoading]      = useState(null);   // revisionId being loaded
  const [label,        setLabel]        = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saving,       setSaving]       = useState(false);

  const handlePreview = async id => {
    setLoading(id);
    try { await onPreview(id); }
    finally { setLoading(null); }
  };

  const handleRevert = async id => {
    if (!window.confirm(
      "Restore this version?\n\nThe current document will be saved as a new revision first.",
    )) return;
    setLoading(id);
    try { await onRevert(id); }
    finally { setLoading(null); }
  };

  const handleSaveNow = async () => {
    setSaving(true);
    try {
      await onSaveNow(label.trim() || undefined);
      setLabel("");
      setShowSaveForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Save now */}
      <div className="p-4 border-b border-ink-100 shrink-0">
        {showSaveForm ? (
          <div className="space-y-2">
            <input
              autoFocus
              value={label}
              onChange={e => setLabel(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") handleSaveNow();
                if (e.key === "Escape") setShowSaveForm(false);
              }}
              placeholder="Revision label (optional)"
              className="w-full px-3 py-2 border border-ink-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex gap-2">
              <button
                onClick={handleSaveNow}
                disabled={saving}
                className="flex-1 py-1.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-xs transition-colors disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save revision"}
              </button>
              <button
                onClick={() => setShowSaveForm(false)}
                className="flex-1 py-1.5 border border-ink-200 text-ink-600 rounded-lg text-xs hover:bg-ink-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowSaveForm(true)}
            className="w-full py-2 border border-dashed border-ink-300 text-ink-500 rounded-lg text-sm hover:border-amber-400 hover:text-amber-600 transition-colors font-medium"
          >
            + Save current version
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {revisions.length === 0 ? (
          <div className="text-center py-10">
            <div className="text-2xl mb-2">🕐</div>
            <p className="text-sm text-ink-500">No revisions yet.</p>
            <p className="text-xs text-ink-400 mt-1 leading-relaxed">
              Auto-revisions are created every 5 minutes while the room is active.
            </p>
          </div>
        ) : (
          <>
            <p className="text-xs text-ink-400">
              {revisions.length} revision{revisions.length !== 1 ? "s" : ""} — newest first
            </p>
            {revisions.map(rev => (
              <RevisionItem
                key={rev._id}
                revision={rev}
                loading={loading === rev._id}
                onPreview={() => handlePreview(rev._id)}
                onRevert={() => handleRevert(rev._id)}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function RevisionItem({ revision, loading, onPreview, onRevert }) {
  const date = revision.createdAt ? new Date(revision.createdAt) : null;

  return (
    <div className="bg-white border border-ink-100 rounded-xl p-3 hover:border-ink-200 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-ink-800 truncate">
            {revision.label || (revision.type === "auto" ? "Auto-save" : "Manual save")}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            {revision.createdBy && (
              <span className="text-[10px] text-ink-500">{revision.createdBy.name}</span>
            )}
            <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full uppercase tracking-wide ${
              revision.type === "manual"
                ? "bg-amber-50 text-amber-700 border border-amber-100"
                : "bg-ink-100 text-ink-500"
            }`}>
              {revision.type}
            </span>
          </div>
        </div>
        {date && (
          <div className="text-right shrink-0">
            <p className="text-[10px] text-ink-500">
              {formatDistanceToNow(date, { addSuffix: true })}
            </p>
            <p className="text-[9px] text-ink-300">{format(date, "MMM d, HH:mm")}</p>
          </div>
        )}
      </div>

      {revision.wordCount > 0 && (
        <p className="text-[10px] text-ink-400 mb-2">
          {revision.wordCount.toLocaleString()} words
        </p>
      )}

      <div className="flex gap-1.5">
        <button
          onClick={onPreview}
          disabled={loading}
          className="flex-1 py-1.5 border border-ink-200 text-ink-600 rounded-lg text-[11px] font-medium hover:bg-ink-50 transition-colors disabled:opacity-50"
        >
          {loading ? "Loading…" : "Preview"}
        </button>
        <button
          onClick={onRevert}
          disabled={loading}
          className="flex-1 py-1.5 bg-ink-800 hover:bg-ink-900 text-white rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50"
        >
          Restore
        </button>
      </div>
    </div>
  );
}
