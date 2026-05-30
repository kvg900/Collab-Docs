/**
 * CommentsPanel
 *
 * Sidebar panel for inline document comments.
 * - "New comment" form lets user type a comment on a selected text range
 * - onAddComment(text, selection) called back to EditorPage
 * - threaded replies, resolve button, click to scroll to anchor
 */

import React, { useState } from "react";
import { formatDistanceToNow } from "date-fns";

export default function CommentsPanel({ comments, onAddComment, onAddReply, onResolve, editor }) {
  const [replyingTo,    setReplyingTo]    = useState(null);
  const [replyText,     setReplyText]     = useState("");
  const [addingComment, setAddingComment] = useState(false);
  const [commentText,   setCommentText]   = useState("");
  const [submitting,    setSubmitting]    = useState(false);

  /* ── New comment ─────────────────────────────────────────────────────────── */
  const handleNewComment = async () => {
    if (!commentText.trim()) return;
    if (!editor) return;

    const { from, to } = editor.state.selection;
    if (from === to) {
      alert("Please select some text in the editor first, then add a comment.");
      return;
    }
    const selectedText = editor.state.doc.textBetween(from, to, " ");

    setSubmitting(true);
    try {
      await onAddComment(commentText.trim(), { from, to, selectedText });
      setCommentText("");
      setAddingComment(false);
    } catch (err) {
      console.error("Comment failed:", err);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Reply ───────────────────────────────────────────────────────────────── */
  const handleReply = async (commentId) => {
    if (!replyText.trim()) return;
    setSubmitting(true);
    try {
      await onAddReply(commentId, replyText.trim());
      setReplyText("");
      setReplyingTo(null);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Scroll editor to comment anchor ─────────────────────────────────────── */
  const scrollToComment = (comment) => {
    if (!editor || !comment.selection) return;
    try {
      editor.chain().focus()
        .setTextSelection({ from: comment.selection.from, to: comment.selection.to })
        .run();
    } catch (_) {}
  };

  return (
    <div className="flex flex-col h-full">

      {/* ── Header actions ─────────────────────────────────────────────────── */}
      <div className="p-4 border-b border-ink-100">
        {addingComment ? (
          <div className="space-y-2">
            <p className="text-xs text-ink-500">
              Select text in the editor, then describe your comment below.
            </p>
            <textarea
              autoFocus
              rows={3}
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleNewComment();
                if (e.key === "Escape") setAddingComment(false);
              }}
              placeholder="Add your comment… (Ctrl+Enter to submit)"
              className="w-full text-sm border border-ink-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex gap-2">
              <button
                onClick={handleNewComment}
                disabled={submitting || !commentText.trim()}
                className="flex-1 py-1.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-xs disabled:opacity-50 transition-colors"
              >
                {submitting ? "Posting…" : "Post comment"}
              </button>
              <button
                onClick={() => { setAddingComment(false); setCommentText(""); }}
                className="flex-1 py-1.5 border border-ink-200 text-ink-600 rounded-lg text-xs hover:bg-ink-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAddingComment(true)}
            className="w-full py-2 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-1.5"
          >
            <span className="text-base leading-none">+</span>
            New comment
          </button>
        )}
      </div>

      {/* ── Comment list ───────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {comments.length === 0 ? (
          <div className="text-center py-10">
            <div className="text-2xl mb-2">💬</div>
            <p className="text-sm text-ink-500">No comments yet.</p>
            <p className="text-xs text-ink-400 mt-1 leading-relaxed">
              Select text in the editor, then click "New comment" above.
            </p>
          </div>
        ) : (
          comments.map(comment => (
            <CommentCard
              key={comment._id}
              comment={comment}
              replyingTo={replyingTo}
              replyText={replyText}
              submitting={submitting}
              onSetReplyingTo={setReplyingTo}
              onReplyTextChange={setReplyText}
              onSubmitReply={handleReply}
              onResolve={onResolve}
              onScrollTo={scrollToComment}
            />
          ))
        )}
      </div>
    </div>
  );
}

/* ── CommentCard ─────────────────────────────────────────────────────────────── */
function CommentCard({
  comment, replyingTo, replyText, submitting,
  onSetReplyingTo, onReplyTextChange, onSubmitReply, onResolve, onScrollTo,
}) {
  const isReplying = replyingTo === comment._id;

  return (
    <div className="bg-white rounded-xl border border-ink-100 p-3.5 space-y-2.5 shadow-paper">
      {/* Author row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Avatar user={comment.author} />
          <div>
            <p className="text-xs font-semibold text-ink-800 leading-tight">
              {comment.author?.name || "Unknown"}
            </p>
            <p className="text-[10px] text-ink-400">
              {comment.createdAt
                ? formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })
                : ""}
            </p>
          </div>
        </div>
        <button
          onClick={() => onResolve(comment._id)}
          className="text-[10px] text-sage-600 hover:text-sage-800 font-semibold transition-colors shrink-0 mt-0.5 px-1.5 py-0.5 rounded hover:bg-sage-50"
        >
          ✓ Resolve
        </button>
      </div>

      {/* Quoted text anchor */}
      {comment.selection?.selectedText && (
        <button
          onClick={() => onScrollTo(comment)}
          title="Click to scroll to this text in the editor"
          className="w-full text-left text-xs italic text-ink-500 bg-amber-50 border-l-2 border-amber-400 px-2 py-1.5 rounded-r hover:bg-amber-100 transition-colors line-clamp-2"
        >
          "{comment.selection.selectedText}"
        </button>
      )}

      {/* Body */}
      <p className="text-sm text-ink-700 leading-relaxed">{comment.content}</p>

      {/* Replies */}
      {comment.replies?.length > 0 && (
        <div className="pl-3 border-l-2 border-ink-100 space-y-3 mt-1">
          {comment.replies.map(reply => (
            <div key={reply._id}>
              <div className="flex items-center gap-1.5 mb-0.5">
                <Avatar user={reply.author} size="sm" />
                <span className="text-xs font-semibold text-ink-700">
                  {reply.author?.name}
                </span>
                <span className="text-[10px] text-ink-400">
                  {reply.createdAt
                    ? formatDistanceToNow(new Date(reply.createdAt), { addSuffix: true })
                    : ""}
                </span>
              </div>
              <p className="text-xs text-ink-600 pl-5 leading-relaxed">{reply.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Reply inline */}
      {isReplying ? (
        <div className="space-y-2 pt-1">
          <textarea
            autoFocus rows={2}
            value={replyText}
            onChange={e => onReplyTextChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSubmitReply(comment._id); }
              if (e.key === "Escape") { onSetReplyingTo(null); onReplyTextChange(""); }
            }}
            placeholder="Write a reply… (Enter to send)"
            className="w-full text-xs border border-ink-200 rounded-lg px-2.5 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <div className="flex gap-1.5">
            <button
              onClick={() => onSubmitReply(comment._id)}
              disabled={submitting || !replyText.trim()}
              className="px-3 py-1 bg-amber-400 text-ink-900 text-xs font-semibold rounded-lg disabled:opacity-50 hover:bg-amber-500 transition-colors"
            >
              Reply
            </button>
            <button
              onClick={() => { onSetReplyingTo(null); onReplyTextChange(""); }}
              className="px-3 py-1 border border-ink-200 text-ink-600 text-xs rounded-lg hover:bg-ink-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => onSetReplyingTo(comment._id)}
          className="text-xs text-ink-400 hover:text-amber-600 transition-colors font-medium"
        >
          ↩ Reply
        </button>
      )}
    </div>
  );
}

function Avatar({ user, size = "md" }) {
  const cls = size === "sm"
    ? "w-5 h-5 text-[9px]"
    : "w-6 h-6 text-[10px]";
  return (
    <div
      className={`${cls} rounded-full flex items-center justify-center text-white font-bold shrink-0`}
      style={{ backgroundColor: user?.presenceColor || "#9ca3af" }}
    >
      {user?.name?.[0]?.toUpperCase() ?? "?"}
    </div>
  );
}
