/**
 * useRoom
 *
 * Fetches room metadata, document content, comments, and revisions
 * for a given roomId. Exposes helpers for room management actions.
 */

import { useState, useEffect, useCallback } from "react";
import api from "../services/api";
import toast from "react-hot-toast";

export function useRoom(roomId) {
  const [room, setRoom] = useState(null);
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRoom = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    setError(null);
    try {
      const [roomRes, docRes] = await Promise.all([
        api.get(`/rooms/${roomId}`),
        api.get(`/documents/${roomId}`),
      ]);
      setRoom(roomRes.data);
      setDocument(docRes.data);
    } catch (err) {
      const msg = err.response?.data?.error || "Failed to load room";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  const updateAccess = useCallback(async (action, email, role = "editor") => {
    const { data } = await api.post(`/rooms/${roomId}/access`, { action, email, role });
    setRoom((prev) => ({ ...prev, allowedUsers: data.allowedUsers }));
    return data;
  }, [roomId]);

  const saveContent = useCallback(async (content) => {
    try {
      await api.put(`/documents/${roomId}/content`, { content });
    } catch (err) {
      console.warn("Content save failed:", err.message);
    }
  }, [roomId]);

  return {
    room,
    document,
    loading,
    error,
    refetch: fetchRoom,
    updateAccess,
    saveContent,
  };
}
