import { useState, useEffect, useCallback } from "react";
import api from "../services/api";
import toast from "react-hot-toast";

export function useRevisions(roomId) {
  const [revisions, setRevisions] = useState([]);
  const [loading,   setLoading]   = useState(false);

  const fetchRevisions = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/revisions/${roomId}`);
      setRevisions(data);
    } catch (err) {
      console.warn("Failed to fetch revisions:", err.message);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => { fetchRevisions(); }, [fetchRevisions]);

  const getRevisionContent = useCallback(async revisionId => {
    const { data } = await api.get(`/revisions/${roomId}/revision/${revisionId}`);
    return data;
  }, [roomId]);

  const createManualRevision = useCallback(async (label) => {
    try {
      const { data } = await api.post(`/revisions/${roomId}`, { label });
      setRevisions(prev => [data, ...prev]);
      toast.success("Revision saved");
      return data;
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save revision");
    }
  }, [roomId]);

  const revertToRevision = useCallback(async revisionId => {
    await api.post(`/revisions/${roomId}/revert/${revisionId}`);
    await fetchRevisions();
  }, [roomId, fetchRevisions]);

  return {
    revisions, loading, fetchRevisions,
    getRevisionContent, createManualRevision, revertToRevision,
  };
}
