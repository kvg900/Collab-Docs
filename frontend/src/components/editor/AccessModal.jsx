// Re-exported for use by EditorPage — the inline AccessPanel in EditorPage
// covers this functionality. This file provides a standalone modal wrapper
// if needed elsewhere.

import React from "react";

export default function AccessModal({ room, onUpdateAccess, onClose }) {
  return (
    <div className="fixed inset-0 bg-ink-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-paper-lg w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <h3 className="font-serif text-lg font-medium text-ink-900">Manage Access</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6">
          <p className="text-sm text-ink-500">Use the Access panel in the sidebar to manage who can join this room.</p>
        </div>
      </div>
    </div>
  );
}
