import React from "react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-ink-50 flex items-center justify-center">
      <div className="text-center max-w-sm">
        <p className="text-7xl font-serif font-bold text-ink-200 mb-4">404</p>
        <h2 className="font-serif text-2xl font-medium text-ink-900 mb-2">Page not found</h2>
        <p className="text-ink-500 text-sm mb-6">The page you're looking for doesn't exist.</p>
        <Link
          to="/dashboard"
          className="px-4 py-2 bg-amber-400 text-ink-900 rounded-lg text-sm font-semibold hover:bg-amber-500 transition-colors"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
