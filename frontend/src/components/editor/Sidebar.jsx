import React from "react";

const TAB_LABELS = {
  comments: "Comments",
  history: "Version History",
  access: "Manage Access",
  settings: "Settings",
};

export default function Sidebar({ tab, onClose, children }) {
  return (
    <div className="w-80 shrink-0 bg-white border-l border-ink-100 flex flex-col overflow-hidden animate-slide-in">
      <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100 shrink-0">
        <h2 className="font-medium text-sm text-ink-800">{TAB_LABELS[tab] || tab}</h2>
        <button
          onClick={onClose}
          className="text-ink-400 hover:text-ink-700 transition-colors text-xl leading-none"
          title="Close panel"
        >
          ×
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
