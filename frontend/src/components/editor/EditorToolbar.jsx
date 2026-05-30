/**
 * EditorToolbar
 *
 * Full formatting toolbar for the Tiptap editor.
 * Comment button captures current selection and opens the comments panel.
 */
import React, { useState } from "react";

export default function EditorToolbar({ editor, onAddComment }) {
  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);

  if (!editor) return null;

  const active = (type, attrs) => editor.isActive(type, attrs);

  const applyLink = () => {
    if (!linkUrl.trim()) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: linkUrl.trim() }).run();
    }
    setShowLinkInput(false);
    setLinkUrl("");
  };

  // Called when user clicks the comment button in the toolbar.
  // We capture selection here; the panel handles the text input.
  const handleAddComment = () => {
    const { from, to } = editor.state.selection;
    if (from === to) {
      // No selection — still open the panel so user can select & comment
      onAddComment?.("", null);
      return;
    }
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    // Pass empty content string; CommentsPanel collects the text
    onAddComment?.("", { from, to, selectedText });
  };

  const headingLevel = [1, 2, 3, 4, 5, 6].find((l) =>
    active("heading", { level: l }),
  );
  const headingValue = headingLevel ? `h${headingLevel}` : "p";

  return (
    <div className="bg-white border-b border-ink-100 px-3 py-1.5 flex flex-wrap items-center gap-0.5 overflow-x-auto shrink-0 z-10">
      {/* Heading selector */}
      <select
        value={headingValue}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") editor.chain().focus().setParagraph().run();
          else
            editor
              .chain()
              .focus()
              .setHeading({ level: parseInt(v[1]) })
              .run();
        }}
        className="text-xs border border-ink-200 rounded px-1.5 py-1 mr-1 text-ink-700 bg-white focus:outline-none focus:ring-1 focus:ring-amber-400 cursor-pointer"
      >
        <option value="p">Paragraph</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
        <option value="h4">Heading 4</option>
      </select>

      <Divider />

      <Btn
        title="Bold (⌘B)"
        active={active("bold")}
        onMouseDown={() => editor.chain().focus().toggleBold().run()}
      >
        <b className="text-xs font-black">B</b>
      </Btn>
      <Btn
        title="Italic (⌘I)"
        active={active("italic")}
        onMouseDown={() => editor.chain().focus().toggleItalic().run()}
      >
        <i className="text-xs">I</i>
      </Btn>
      <Btn
        title="Underline (⌘U)"
        active={active("underline")}
        onMouseDown={() => editor.chain().focus().toggleUnderline().run()}
      >
        <u className="text-xs">U</u>
      </Btn>
      <Btn
        title="Strikethrough"
        active={active("strike")}
        onMouseDown={() => editor.chain().focus().toggleStrike().run()}
      >
        <s className="text-xs">S</s>
      </Btn>
      <Btn
        title="Inline code"
        active={active("code")}
        onMouseDown={() => editor.chain().focus().toggleCode().run()}
      >
        <CodeIcon />
      </Btn>

      <Divider />

      <Btn
        title="Highlight"
        active={active("highlight")}
        onMouseDown={() => editor.chain().focus().toggleHighlight().run()}
      >
        <HighlightIcon />
      </Btn>

      {/* Link */}
      <Btn
        title="Link"
        active={active("link")}
        onMouseDown={(e) => {
          e.preventDefault();
          setShowLinkInput((v) => !v);
        }}
      >
        <LinkIcon />
      </Btn>
      {showLinkInput && (
        <div className="flex items-center gap-1 ml-1">
          <input
            autoFocus
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyLink();
              if (e.key === "Escape") setShowLinkInput(false);
            }}
            placeholder="https://…"
            className="text-xs border border-ink-200 rounded px-2 py-1 w-44 focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
          <button
            onClick={applyLink}
            className="text-xs px-2 py-1 bg-amber-400 text-ink-900 rounded font-medium hover:bg-amber-500 transition-colors"
          >
            Set
          </button>
          <button
            onClick={() => {
              editor.chain().focus().unsetLink().run();
              setShowLinkInput(false);
            }}
            className="text-xs px-2 py-1 border border-ink-200 rounded text-ink-600 hover:bg-ink-50 transition-colors"
          >
            Remove
          </button>
        </div>
      )}

      <Divider />

      {/* Text align */}
      <Btn
        title="Align left"
        active={active({ textAlign: "left" })}
        onMouseDown={() => editor.chain().focus().setTextAlign("left").run()}
      >
        <AlignLeftIcon />
      </Btn>
      <Btn
        title="Align center"
        active={active({ textAlign: "center" })}
        onMouseDown={() => editor.chain().focus().setTextAlign("center").run()}
      >
        <AlignCenterIcon />
      </Btn>
      <Btn
        title="Align right"
        active={active({ textAlign: "right" })}
        onMouseDown={() => editor.chain().focus().setTextAlign("right").run()}
      >
        <AlignRightIcon />
      </Btn>
      <Btn
        title="Justify"
        active={active({ textAlign: "justify" })}
        onMouseDown={() => editor.chain().focus().setTextAlign("justify").run()}
      >
        <AlignJustifyIcon />
      </Btn>

      <Divider />

      {/* Lists */}
      <Btn
        title="Bullet list"
        active={active("bulletList")}
        onMouseDown={() => editor.chain().focus().toggleBulletList().run()}
      >
        <BulletListIcon />
      </Btn>
      <Btn
        title="Numbered list"
        active={active("orderedList")}
        onMouseDown={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <OrderedListIcon />
      </Btn>
      <Btn
        title="Task list"
        active={active("taskList")}
        onMouseDown={() => editor.chain().focus().toggleTaskList().run()}
      >
        <TaskListIcon />
      </Btn>

      <Divider />

      {/* Block elements */}
      <Btn
        title="Blockquote"
        active={active("blockquote")}
        onMouseDown={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <BlockquoteIcon />
      </Btn>
      <Btn
        title="Code block"
        active={active("codeBlock")}
        onMouseDown={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        <CodeBlockIcon />
      </Btn>
      <Btn
        title="Divider line"
        onMouseDown={() => editor.chain().focus().setHorizontalRule().run()}
      >
        <HrIcon />
      </Btn>

      <Divider />

      {/* Undo / Redo */}
      <Btn title="Undo (⌘Z)" onMouseDown={() => editor.commands.undo?.()}>
        <UndoIcon />
      </Btn>
      <Btn title="Redo (⌘⇧Z)" onMouseDown={() => editor.commands.redo?.()}>
        <RedoIcon />
      </Btn>

      <Divider />

      {/* Comment */}
      <button
        title="Add comment to selected text"
        onMouseDown={(e) => {
          e.preventDefault();
          handleAddComment();
        }}
        className="toolbar-btn flex items-center gap-1 text-amber-600 hover:text-amber-800 px-2"
      >
        <CommentIcon />
        <span className="text-[11px] font-medium hidden sm:inline">
          Comment
        </span>
      </button>
    </div>
  );
}

/* ── Primitives ─────────────────────────────────────────────────────────── */
function Btn({ children, title, active, onMouseDown, disabled }) {
  return (
    <button
      title={title}
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        !disabled && onMouseDown?.();
      }}
      className={`toolbar-btn ${active ? "active" : ""} ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="toolbar-divider" />;
}

/* ── Icons ──────────────────────────────────────────────────────────────── */
const s = "w-3.5 h-3.5";
const CodeIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z"
      clipRule="evenodd"
    />
  </svg>
);
const HighlightIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
      clipRule="evenodd"
    />
  </svg>
);
const LinkIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z"
      clipRule="evenodd"
    />
  </svg>
);
const AlignLeftIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h8a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h8a1 1 0 110 2H4a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const AlignCenterIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm2 4a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1zm-2 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm2 4a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const AlignRightIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm4 4a1 1 0 011-1h8a1 1 0 110 2H8a1 1 0 01-1-1zm-4 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm4 4a1 1 0 011-1h8a1 1 0 110 2H8a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const AlignJustifyIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const BulletListIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 5a1 1 0 011-1h.01a1 1 0 010 2H4a1 1 0 01-1-1zm3 0a1 1 0 011-1h9a1 1 0 110 2H7a1 1 0 01-1-1zm-3 5a1 1 0 011-1h.01a1 1 0 010 2H4a1 1 0 01-1-1zm3 0a1 1 0 011-1h9a1 1 0 110 2H7a1 1 0 01-1-1zm-3 5a1 1 0 011-1h.01a1 1 0 010 2H4a1 1 0 01-1-1zm3 0a1 1 0 011-1h9a1 1 0 110 2H7a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const OrderedListIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M4 3a1 1 0 000 2h1V3H4zm0 4a1 1 0 000 2h1V7H4zm0 4a1 1 0 000 2h1v-2H4zm4-8a1 1 0 011-1h7a1 1 0 110 2H9a1 1 0 01-1-1zm0 4a1 1 0 011-1h7a1 1 0 110 2H9a1 1 0 01-1-1zm0 4a1 1 0 011-1h7a1 1 0 110 2H9a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const TaskListIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
      clipRule="evenodd"
    />
  </svg>
);
const BlockquoteIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M18 13V5a2 2 0 00-2-2H4a2 2 0 00-2 2v8a2 2 0 002 2h3l3 3 3-3h3a2 2 0 002-2zM5 7a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1zm1 3a1 1 0 100 2h3a1 1 0 100-2H6z"
      clipRule="evenodd"
    />
  </svg>
);
const CodeBlockIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11 4.414l-4.293 4.293a1 1 0 01-1.414 0L4 7.414V5h10v2.414z"
      clipRule="evenodd"
    />
  </svg>
);
const HrIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
      clipRule="evenodd"
    />
  </svg>
);
const UndoIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M8 5a1 1 0 00-1.447-.894L2.894 6.553a1 1 0 000 1.789l3.659 1.947A1 1 0 008 9.5V8.17A5 5 0 0115 13a5 5 0 01-1.5 3.535 1 1 0 001.415 1.414A7 7 0 1010 6.062V5.5a1 1 0 00-.553-.894L8 5z"
      clipRule="evenodd"
    />
  </svg>
);
const RedoIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M12 5a1 1 0 011.447-.894l3.659 1.947a1 1 0 010 1.789l-3.659 1.947A1 1 0 0112 8.894V8.17A5 5 0 005 13a5 5 0 001.5 3.535 1 1 0 01-1.415 1.414A7 7 0 1110 6.062V5.5a1 1 0 01.553-.894L12 5z"
      clipRule="evenodd"
    />
  </svg>
);
const CommentIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className={s}>
    <path
      fillRule="evenodd"
      d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z"
      clipRule="evenodd"
    />
  </svg>
);
