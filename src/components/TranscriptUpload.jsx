import { useState } from "react";
import { apiRequest } from "../lib/api";

function TranscriptUpload({ meetingId, onUploaded }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  async function uploadTranscript(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a transcript file first.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Transcript files must be 10 MB or smaller.");
      return;
    }
    setError("");
    setIsUploading(true);
    const formData = new FormData();
    formData.append("transcript", file);

    try {
      await apiRequest(`/meetings/${meetingId}/transcript`, {
        method: "POST",
        body: formData,
      });
      setFile(null);
      onUploaded?.();
    } catch (requestError) {
      setError(requestError.message || "Unable to upload the transcript.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <form onSubmit={uploadTranscript}>
      <label htmlFor="transcript-file" className="mb-2 block text-sm font-semibold">
        Transcript file
      </label>
      <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center">
        <span className="text-4xl" aria-hidden="true">📄</span>
        <p className="mt-3 font-semibold">Upload a transcript you exported yourself</p>
        <p className="mt-1 text-sm text-slate-500">Supports .txt, .vtt, .docx (max 10 MB)</p>
        <input
          id="transcript-file"
          type="file"
          accept=".txt,.vtt,.docx,text/plain,text/vtt,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setError("");
          }}
          className="mt-4 block w-full max-w-sm text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:font-semibold file:text-white"
        />
        {file && <p className="mt-2 text-sm text-slate-600">{file.name}</p>}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        Live browser recordings can also be transcribed in real time using the local speech model configured on the backend.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={isUploading || !meetingId}
        className="mt-4 w-full rounded-md bg-amber-500 px-5 py-2.5 font-semibold text-slate-900 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isUploading ? "Uploading..." : "Upload transcript"}
      </button>
    </form>
  );
}

export default TranscriptUpload;
