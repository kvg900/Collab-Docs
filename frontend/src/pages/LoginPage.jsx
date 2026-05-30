import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form);
      toast.success("Welcome back!");
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ink-50 flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-ink-900 flex-col justify-between p-16">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-400 rounded-lg flex items-center justify-center">
              <span className="text-ink-900 font-bold text-xl font-sans">C</span>
            </div>
            <span className="text-ink-50 font-sans font-semibold text-xl tracking-tight">CollabDocs</span>
          </div>
          <h2 className="mt-16 text-ink-50 font-serif text-5xl font-medium leading-tight">
            Write together,<br />
            <span className="text-amber-400">think better.</span>
          </h2>
          <p className="mt-6 text-ink-300 font-sans text-lg leading-relaxed max-w-sm">
            Real-time collaborative editing with presence awareness, version history, and seamless document management.
          </p>
        </div>
        <div className="flex gap-4">
          {["Real-time sync", "Version history", "PDF & DOCX export"].map((feature) => (
            <div key={feature} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span className="text-ink-400 text-sm font-sans">{feature}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center px-8 py-16">
        <div className="w-full max-w-sm animate-fade-in">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-10 lg:hidden">
            <div className="w-8 h-8 bg-amber-400 rounded-lg flex items-center justify-center">
              <span className="text-ink-900 font-bold text-lg">C</span>
            </div>
            <span className="text-ink-800 font-semibold text-lg">CollabDocs</span>
          </div>

          <h1 className="text-ink-900 font-serif text-3xl font-medium mb-2">Sign in</h1>
          <p className="text-ink-500 text-sm mb-8">
            New here?{" "}
            <Link to="/register" className="text-amber-600 hover:text-amber-700 font-medium">
              Create an account
            </Link>
          </p>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full px-3.5 py-2.5 border border-ink-200 rounded-lg bg-white text-ink-800 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent transition text-sm"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full px-3.5 py-2.5 border border-ink-200 rounded-lg bg-white text-ink-800 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent transition text-sm"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed text-sm mt-2"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
