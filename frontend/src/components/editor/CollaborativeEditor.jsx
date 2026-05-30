/**
 * CollaborativeEditor
 *
 * Tiptap editor with full Yjs real-time collaboration:
 *  - y-websocket connects to ws://host:PORT/<roomId>?token=<jwt>
 *  - Awareness (cursors) broadcast via y-protocols
 *  - PresenceBar updated via module-level presenceStore
 *  - DB content seeded only when Yjs doc is empty after sync
 *  - Preview/revert mode (readOnly)
 */

import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCursor from "@tiptap/extension-collaboration-cursor";
import Heading from "@tiptap/extension-heading";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { presenceStore } from "./PresenceBar";

const WS_BASE = (import.meta.env.VITE_WS_URL || "ws://localhost:5001");

export default function CollaborativeEditor({
  roomId,
  token,
  user,
  initialContent,
  readOnly = false,
  onEditorReady,
}) {
  const ydocRef    = useRef(null);
  const providerRef = useRef(null);
  const [wsStatus, setWsStatus]   = useState("connecting");
  // bump to force editor rebuild once ydoc+provider are ready
  const [providerKey, setProviderKey] = useState(0);

  /* ── Yjs + WebSocket bootstrap ─────────────────────────────────────────── */
  useEffect(() => {
    if (!roomId || !token) return;

    // tear down previous session
    providerRef.current?.destroy();
    ydocRef.current?.destroy();

    const ydoc     = new Y.Doc();
    ydocRef.current = ydoc;

    // y-websocket constructs final URL as: serverUrl/roomname?token=...
    const provider = new WebsocketProvider(WS_BASE, roomId, ydoc, {
      params:  { token },
      connect: true,
    });
    providerRef.current = provider;

    if (user) {
      provider.awareness.setLocalStateField("user", {
        name:   user.name,
        email:  user.email,
        color:  user.presenceColor || "#F59E0B",
        userId: user._id,
      });
    }

    provider.on("status", ({ status }) => setWsStatus(status));

    const syncPresence = () => {
      const users = [];
      provider.awareness.getStates().forEach((state, clientId) => {
        if (state?.user && clientId !== ydoc.clientID)
          users.push({ ...state.user, clientId });
      });
      presenceStore.update(users);
    };
    provider.awareness.on("change", syncPresence);

    // signal editor to (re)mount with the fresh ydoc
    setProviderKey(k => k + 1);

    return () => {
      provider.awareness.off("change", syncPresence);
      provider.awareness.setLocalState(null);
      presenceStore.update([]);
      provider.destroy();
      ydoc.destroy();
      ydocRef.current    = null;
      providerRef.current = null;
    };
  }, [roomId, token]); // token is stable per login session

  /* ── Tiptap editor (rebuilt when providerKey changes or readOnly flips) ── */
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false, heading: false }),
        Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }),
        Underline,
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        Link.configure({
          openOnClick: false,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        }),
        Highlight.configure({ multicolor: true }),
        TaskList,
        TaskItem.configure({ nested: true }),
        TextStyle,
        Color,
        Placeholder.configure({
          placeholder: "Start writing… Use the toolbar above for formatting.",
        }),
        // Collaboration extensions are only added when ydoc is ready
        ...(ydocRef.current
          ? [
              Collaboration.configure({
                document: ydocRef.current,
                field:    "default",
              }),
              CollaborationCursor.configure({
                provider: providerRef.current,
                user: {
                  name:  user?.name  || "Anonymous",
                  color: user?.presenceColor || "#F59E0B",
                },
              }),
            ]
          : []),
      ],
      editable: !readOnly,
      editorProps: {
        attributes: {
          class:      "tiptap-editor focus:outline-none",
          spellcheck: "true",
        },
      },
      onCreate: ({ editor }) => {
        onEditorReady?.(editor);

        // If not in preview mode, seed from DB if Yjs doc is blank after 1 s
        if (!readOnly && initialContent) {
          setTimeout(() => {
            if (!editor.getText().trim()) {
              editor.commands.setContent(initialContent, false);
            }
          }, 1000);
        }
      },
    },
    [providerKey, readOnly], // deps that trigger a full editor rebuild
  );

  /* ── Expose latest editor instance upward ──────────────────────────────── */
  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor]);

  /* ── Revision preview: load content in read-only mode ──────────────────── */
  useEffect(() => {
    if (readOnly && editor && initialContent) {
      editor.commands.setContent(initialContent, false);
    }
  }, [readOnly, initialContent, editor]);

  /* ── Keep editable flag in sync ─────────────────────────────────────────── */
  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  return (
    <div className="relative min-h-[600px]">
      <ConnectionBadge status={wsStatus} />
      <EditorContent editor={editor} />
    </div>
  );
}

function ConnectionBadge({ status }) {
  const cfg = {
    connecting:   { dot: "bg-amber-400 animate-pulse", label: "Connecting…" },
    connected:    { dot: "bg-sage-400",                label: "Live"        },
    disconnected: { dot: "bg-red-400",                 label: "Offline"     },
  };
  const { dot, label } = cfg[status] ?? cfg.disconnected;
  return (
    <div className="absolute top-3 right-4 flex items-center gap-1.5 z-10 pointer-events-none">
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      <span className="text-[10px] text-ink-400 font-sans">{label}</span>
    </div>
  );
}
