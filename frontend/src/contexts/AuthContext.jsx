/**
 * AuthContext
 *
 * Manages user session, JWT access token, and refresh token.
 *
 * Storage strategy:
 *   - Access token: sessionStorage (survives page reload, cleared on tab close)
 *   - Refresh token: sessionStorage (same)
 *
 * getAccessToken() is stable — reads from sessionStorage directly so
 * CollaborativeEditor can call it even outside React render cycles.
 */

import React, {
  createContext, useContext, useState,
  useEffect, useCallback, useRef,
} from "react";
import api from "../services/api";

const AuthContext = createContext(null);

const ACCESS_KEY  = "cd_access";
const REFRESH_KEY = "cd_refresh";

function setAxiosToken(token) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
}

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  /* ── Restore session on mount ──────────────────────────────────────────── */
  useEffect(() => {
    const access  = sessionStorage.getItem(ACCESS_KEY);
    const refresh = sessionStorage.getItem(REFRESH_KEY);

    if (access && refresh) {
      setAxiosToken(access);
      // Verify token by fetching /me; if expired, try refresh
      api.get("/auth/me")
        .then(({ data }) => setUser(data))
        .catch(() => refreshSession(refresh))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  async function refreshSession(refreshToken) {
    try {
      const { data } = await api.post("/auth/refresh", { refreshToken });
      sessionStorage.setItem(ACCESS_KEY,  data.accessToken);
      sessionStorage.setItem(REFRESH_KEY, data.refreshToken);
      setAxiosToken(data.accessToken);

      const { data: me } = await api.get("/auth/me");
      setUser(me);
    } catch {
      sessionStorage.removeItem(ACCESS_KEY);
      sessionStorage.removeItem(REFRESH_KEY);
      setAxiosToken(null);
      setUser(null);
    }
  }

  /* ── Auth actions ──────────────────────────────────────────────────────── */
  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post("/auth/login", { email, password });
    sessionStorage.setItem(ACCESS_KEY,  data.accessToken);
    sessionStorage.setItem(REFRESH_KEY, data.refreshToken);
    setAxiosToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    sessionStorage.setItem(ACCESS_KEY,  data.accessToken);
    sessionStorage.setItem(REFRESH_KEY, data.refreshToken);
    setAxiosToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = sessionStorage.getItem(REFRESH_KEY);
    try {
      await api.post("/auth/logout", { refreshToken: refresh });
    } catch (_) {}
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    setAxiosToken(null);
    setUser(null);
  }, []);

  /**
   * Returns the current access token directly from sessionStorage.
   * Stable across renders — safe to use inside useEffect/WebSocket setup.
   */
  const getAccessToken = useCallback(
    () => sessionStorage.getItem(ACCESS_KEY),
    [],
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, getAccessToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
