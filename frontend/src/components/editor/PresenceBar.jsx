/**
 * PresenceBar
 *
 * Reads connected users from the CollaborativeEditor's awareness via
 * a context or prop-drilled state. Here we use a simple module-level
 * store updated by the editor component.
 *
 * In a larger app this would be a proper context/store.
 */

import React, { useState, useEffect } from "react";

// Simple presence store using CustomEvent
export const presenceStore = {
  users: [],
  listeners: new Set(),
  update(users) {
    this.users = users;
    this.listeners.forEach((fn) => fn(users));
  },
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
};

export default function PresenceBar() {
  const [users, setUsers] = useState(presenceStore.users);

  useEffect(() => {
    return presenceStore.subscribe(setUsers);
  }, []);

  if (users.length === 0) return null;

  const MAX_VISIBLE = 5;
  const visible = users.slice(0, MAX_VISIBLE);
  const overflow = users.length - MAX_VISIBLE;

  return (
    <div className="flex items-center gap-0 mx-2">
      {visible.map((u, i) => (
        <div
          key={u.clientId || i}
          title={`${u.name} (${u.email})`}
          className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-white text-xs font-bold -ml-1.5 first:ml-0 cursor-default transition-transform hover:scale-110 hover:z-10 relative"
          style={{ backgroundColor: u.color || "#F59E0B", zIndex: MAX_VISIBLE - i }}
        >
          {u.name?.[0]?.toUpperCase() || "?"}
        </div>
      ))}
      {overflow > 0 && (
        <div
          title={`${overflow} more user${overflow > 1 ? "s" : ""} online`}
          className="w-7 h-7 rounded-full border-2 border-white bg-ink-400 flex items-center justify-center text-white text-[10px] font-bold -ml-1.5 cursor-default"
        >
          +{overflow}
        </div>
      )}
      <span className="ml-2 text-[10px] text-ink-400">
        {users.length} other{users.length !== 1 ? "s" : ""} here
      </span>
    </div>
  );
}
