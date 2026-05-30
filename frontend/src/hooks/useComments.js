import { useState, useEffect, useCallback } from "react";
import api from "../services/api";
import toast from "react-hot-toast";

export function useComments(roomId) {
  const [comments, setComments] = useState([]);
  const [loading,  setLoading]  = useState(false);

  const fetchComments = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/comments/${roomId}`);
      setComments(data);
    } catch (err) {
      console.warn("Failed to fetch comments:", err.message);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => { fetchComments(); }, [fetchComments]);

  // addComment(content, selection) — both required
  const addComment = useCallback(async (content, selection) => {
    if (!content?.trim()) {
      toast.error("Comment text cannot be empty");
      throw new Error("Comment text required");
    }
    if (!selection || selection.from == null || selection.to == null) {
      toast.error("Please select some text in the editor first");
      throw new Error("Selection required");
    }
    const { data } = await api.post(`/comments/${roomId}`, {
      content: content.trim(),
      selection,
    });
    setComments(prev => [data, ...prev]);
    toast.success("Comment added");
    return data;
  }, [roomId]);

  const addReply = useCallback(async (commentId, content) => {
    if (!content?.trim()) return;
    const { data } = await api.post(`/comments/${roomId}/reply/${commentId}`, {
      content: content.trim(),
    });
    setComments(prev => prev.map(c => c._id === commentId ? data : c));
    return data;
  }, [roomId]);

  const resolveComment = useCallback(async (commentId) => {
    await api.patch(`/comments/${roomId}/resolve/${commentId}`);
    setComments(prev => prev.filter(c => c._id !== commentId));
    toast.success("Comment resolved");
  }, [roomId]);

  return {
    comments, loading,
    addComment, addReply, resolveComment,
    refetch: fetchComments,
  };
}
