import React, { useState, useRef, useCallback } from "react";
import api from "../../services/api";
import toast from "react-hot-toast";

export default function FileUploadModal({ roomId, onParsed, onClose }) {
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    if (!["pdf", "docx", "doc"].includes(ext)) {
      setError("Only PDF and DOCX files are supported.");
      return;
    }
    setError("");
    setFile(f);
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    handleFile(dropped);
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const { data } = await api.post(`/files/${roomId}/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(`"${file.name}" imported!`);
      onParsed(data.content);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || "Upload failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-ink-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-paper-lg w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <h3 className="font-serif text-lg font-medium text-ink-900">Import File</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700 text-xl leading-none">×</button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-ink-600">
            Upload a PDF or DOCX file to import its content into the editor. This will <strong>replace</strong> the current document content.
          </p>

          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-colors ${
              dragging
                ? "border-amber-400 bg-amber-50"
                : file
                ? "border-sage-400 bg-sage-50"
                : "border-ink-200 hover:border-amber-300 hover:bg-ink-50"
            }`}
          >
            <div className="text-3xl">{file ? "📄" : "📁"}</div>
            {file ? (
              <>
                <p className="text-sm font-medium text-ink-800 text-center">{file.name}</p>
                <p className="text-xs text-ink-400">{(file.size / 1024).toFixed(1)} KB</p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-ink-700">Drop file here or click to browse</p>
                <p className="text-xs text-ink-400">PDF or DOCX, up to {import.meta.env.VITE_MAX_FILE_MB || 20}MB</p>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.doc"
              className="hidden"
              onChange={(e) => handleFile(e.target.files[0])}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 py-2.5 border border-ink-200 text-ink-600 rounded-lg text-sm hover:bg-ink-50 transition-colors">
              Cancel
            </button>
            <button
              onClick={handleUpload}
              disabled={!file || loading}
              className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-500 text-ink-900 font-semibold rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-3 h-3 border border-ink-700 border-t-transparent rounded-full animate-spin" />
                  Parsing…
                </span>
              ) : "Import file"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
