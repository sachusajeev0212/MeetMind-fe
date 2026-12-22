import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import LiveTranscriptionRecorder from "../components/LiveTranscriptionRecorder";
import {
  AiRecordingNotice,
  MeetingStepper,
  StatusBadge,
} from "../components/StatusBadge";
import { formatStageLabel } from "../lib/meetingLabels";
import { useRole } from "../context/role";
import { apiRequest, uploadRecordingFile } from "../lib/api";

const ALLOWED_EXTS = [
  "mp4",
  "mov",
  "mkv",
  "webm",
  "avi",
  "mp3",
  "wav",
  "m4a",
  "ogg",
  "flac",
  "aac",
  "vtt",
  "txt",
];

function MeetingDetails() {
  const { role } = useRole();
  const canManage = role === "Admin" || role === "Manager";
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const meetingId = paramId || searchParams.get("id");
  const fileInputRef = useRef(null);

  const [meeting, setMeeting] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [showLiveRecorder, setShowLiveRecorder] = useState(false);

  const loadMeeting = useCallback(async ({ silent = false } = {}) => {
    if (!meetingId) return;
    if (!silent) setActionError("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}`);
      setMeeting(result.meeting);
      setTasks(result.tasks || []);
      setError("");
    } catch (requestError) {
      if (!silent) setError(requestError.message || "Unable to load the meeting.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    if (!meetingId) return undefined;
    let active = true;
    async function init() {
      try {
        const result = await apiRequest(`/meetings/${meetingId}`);
        if (!active) return;
        setMeeting(result.meeting);
        setTasks(result.tasks || []);
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load the meeting.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [meetingId]);

  // Poll meeting status while processing
  useEffect(() => {
    if (meeting?.status !== "processing") return undefined;
    const timer = window.setInterval(() => {
      loadMeeting({ silent: true });
    }, 2500);
    return () => window.clearInterval(timer);
  }, [meeting?.status, loadMeeting]);

  function validateAndSelectFile(file) {
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop();
    if (!ALLOWED_EXTS.includes(ext)) {
      setActionError(
        "Unsupported file type. Choose a video (mp4, mov, mkv, webm, avi), audio (mp3, wav, m4a, ogg, flac, aac), or transcript (.vtt, .txt).",
      );
      return;
    }
    setActionError("");
    setSelectedFile(file);
  }

  async function handleUpload(event) {
    event.preventDefault();
    if (!selectedFile || !meetingId) return;
    setActionError("");
    setActionMessage("");
    setUploading(true);
    setUploadProgress(0);
    try {
      const result = await uploadRecordingFile(meetingId, selectedFile, (progressEvent) => {
        if (progressEvent.total) {
          setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        }
      });
      setMeeting(result.meeting);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setActionMessage("Upload complete! Processing in the background...");
    } catch (requestError) {
      setActionError(requestError.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleRetry() {
    if (!meetingId) return;
    setActionError("");
    setActionMessage("");
    setRetrying(true);
    try {
      const result = await apiRequest(`/meetings/${meetingId}/retry`, { method: "POST" });
      setMeeting(result.meeting);
      setActionMessage("Generating AI summary, key points, decisions, and tasks...");
    } catch (requestError) {
      setActionError(requestError.message || "Unable to generate AI summary.");
    } finally {
      setRetrying(false);
    }
  }

  async function handleRecordingFinished() {
    if (!meetingId) return;
    setActionError("");
    setActionMessage("Recording saved! Starting AI summary & task extraction...");
    try {
      const refreshed = await apiRequest(`/meetings/${meetingId}`);
      setMeeting(refreshed.meeting);
      setTasks(refreshed.tasks || []);
      const savedText = (
        refreshed.meeting?.transcript ||
        refreshed.meeting?.transcriptText ||
        (refreshed.meeting?.transcriptSegments || []).map((s) => s.text).join("\n")
      ).trim();
      if (!savedText) {
        setActionMessage("Recording stopped, but no speech was captured to summarize.");
        return;
      }
      const aiRes = await apiRequest(`/meetings/${meetingId}/retry`, { method: "POST" });
      setMeeting(aiRes.meeting);
      setActionMessage("Recording stopped! Generating summary, key points, and tasks automatically...");
    } catch (requestError) {
      setActionError(requestError.message || "Recording saved, but automatic AI analysis could not start.");
    }
  }

  const transcript = meeting?.transcript || meeting?.transcriptText || "";

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <Link to="/meetings" className="text-sm font-semibold text-slate-500 hover:text-slate-900">
        ← Back to meetings
      </Link>

      {!meetingId ? (
        <p className="mt-5 rounded-xl bg-white p-8 text-slate-600 shadow-sm">
          Choose a meeting from the meetings list to view details.
        </p>
      ) : loading ? (
        <p role="status" className="mt-5 rounded-xl bg-white p-8 text-slate-500 shadow-sm">
          Loading meeting...
        </p>
      ) : error ? (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 p-8 text-red-700">{error}</p>
      ) : meeting ? (
        <div className="mt-4 space-y-6">
          <div className="rounded-xl bg-slate-900 p-6 text-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-serif text-3xl font-bold">{meeting.title}</h1>
                  <StatusBadge status={meeting.status} />
                </div>
                <p className="mt-2 text-sm text-slate-300">
                  {meeting.platform}
                  {meeting.date ? ` · ${new Date(meeting.date).toLocaleString()}` : ""}
                  {` · ${meeting.attendees?.length || 0} attendees`}
                </p>
                {meeting.agenda && (
                  <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm text-slate-200">
                    {meeting.agenda}
                  </p>
                )}
              </div>

              {canManage && (
                <div className="flex flex-wrap gap-2">
                  {(meeting.status === "draft" || meeting.status === "approved" || meeting.status === "sent") && (
                    <Link
                      to={`/meetings/${meeting.id}/review`}
                      className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Review &amp; edit
                    </Link>
                  )}
                  {(meeting.status === "approved" || meeting.status === "sent") && (
                    <Link
                      to={`/meetings/${meeting.id}/send`}
                      className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                    >
                      Preview &amp; send
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <MeetingStepper status={meeting.status} />
          </div>

          <AiRecordingNotice />

          {actionError && (
            <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
              {actionError}
            </p>
          )}
          {actionMessage && meeting.status === "processing" && (
            <p role="status" className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {actionMessage}
            </p>
          )}

          {meeting.status === "processing" && (
            <div
              role="status"
              className="flex flex-wrap items-center gap-4 rounded-xl border border-blue-200 bg-blue-50 p-5 text-blue-900"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              <div>
                <p className="font-semibold">Processing in the background...</p>
                <p className="text-sm text-blue-800">
                  {formatStageLabel(meeting.processingStage)} This page updates automatically.
                </p>
              </div>
            </div>
          )}

          {meeting.status === "failed" && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800"
            >
              <div>
                <p className="font-semibold">Processing failed</p>
                <p className="mt-1 text-sm">{meeting.errorMessage || "An unexpected error occurred."}</p>
              </div>
              {canManage && transcript && (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={retrying}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {retrying ? "Retrying..." : "Retry AI analysis"}
                </button>
              )}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Drag-and-drop upload (Admin & Manager only) */}
              {canManage && (
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Upload recording or transcript
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Video/audio is converted to 16 kHz mono WAV and transcribed locally with Whisper.
                  Uploading a <code>.vtt</code> or <code>.txt</code> skips Whisper and parses text directly.
                </p>

                <form onSubmit={handleUpload} className="mt-4">
                  <div
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragging(false);
                      validateAndSelectFile(event.dataTransfer.files?.[0]);
                    }}
                    className={`flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
                      dragging
                        ? "border-amber-500 bg-amber-50"
                        : "border-slate-300 bg-slate-50 hover:border-slate-400"
                    }`}
                  >
                    <span className="text-4xl" aria-hidden="true">🎬</span>
                    <p className="mt-3 font-semibold text-slate-800">
                      Drag and drop a file here, or choose one below
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Supported: .mp4, .mov, .mkv, .webm, .avi, .mp3, .wav, .m4a, .ogg, .flac, .aac, .vtt, .txt
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ALLOWED_EXTS.map((ext) => `.${ext}`).join(",")}
                      onChange={(event) => validateAndSelectFile(event.target.files?.[0])}
                      className="mt-4 block w-full max-w-sm text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
                    />
                    {selectedFile && (
                      <p className="mt-3 rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm">
                        Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </p>
                    )}
                  </div>

                  {uploading && (
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600">
                        <span>Uploading...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!selectedFile || uploading || meeting.status === "processing"}
                    className="mt-4 w-full rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {uploading
                      ? `Uploading (${uploadProgress}%)...`
                      : meeting.status === "processing"
                        ? "Currently processing..."
                        : "Upload & process meeting"}
                  </button>
                </form>
              </section>
              )}

              {/* Summary snapshot if available */}
              {meeting.briefSummary && (
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-bold text-slate-900">Summary snapshot</h2>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      AI-generated, please verify
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {meeting.briefSummary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>{meeting.keyPoints?.length || 0} key points</span>
                    <span>·</span>
                    <span>{meeting.decisions?.length || 0} decisions</span>
                    <span>·</span>
                    <span>{tasks.length} tasks</span>
                  </div>
                  {canManage && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to={`/meetings/${meeting.id}/review`}
                        className="rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        Open review page →
                      </Link>
                    </div>
                  )}
                </section>
              )}

              {/* Member personal tasks from this meeting */}
              {!canManage && tasks.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="font-serif text-xl font-bold text-slate-900">Your tasks from this meeting</h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {tasks.map((t) => (
                      <li key={t.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <span className="font-semibold text-slate-900">{t.text || t.name}</span>
                        {t.due && <span className="ml-2 text-xs text-slate-500">Due: {t.due}</span>}
                      </li>
                    ))}
                  </ul>
                  <Link to="/tasks" className="mt-3 inline-block text-xs font-semibold text-amber-700 hover:underline">
                    Manage in My Tasks →
                  </Link>
                </section>
              )}

              {/* Transcript preview */}
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-bold text-slate-900">Transcript preview</h2>
                  {canManage && transcript && meeting.status !== "processing" && (
                    <button
                      type="button"
                      onClick={handleRetry}
                      disabled={retrying}
                      className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
                    >
                      {retrying
                        ? "Starting AI..."
                        : meeting.briefSummary
                          ? "Regenerate AI summary & tasks"
                          : "Generate AI summary & tasks"}
                    </button>
                  )}
                </div>
                {transcript ? (
                  <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-700">
                    {transcript}
                  </pre>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No transcript yet. Upload a video, audio file, .vtt, or .txt above.
                  </p>
                )}
              </section>

              {/* Optional live browser recorder (Admin & Manager only) */}
              {canManage && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowLiveRecorder((open) => !open)}
                  className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-700"
                >
                  <span>Optional: Live browser recording (existing feature)</span>
                  <span>{showLiveRecorder ? "Hide ▲" : "Show ▼"}</span>
                </button>
                {showLiveRecorder && (
                  <div className="mt-4">
                    <LiveTranscriptionRecorder
                      key={meeting.id}
                      meetingId={meeting.id}
                      initialSegments={meeting.transcriptSegments || []}
                      onStopped={handleRecordingFinished}
                    />
                  </div>
                )}
              </div>
              )}
            </div>

            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Attendees ({meeting.attendees?.length || 0})
                </h2>
                {meeting.attendees?.length ? (
                  <ul className="mt-4 divide-y divide-slate-100 text-sm">
                    {meeting.attendees.map((person) => (
                      <li key={person.email} className="py-2.5">
                        <p className="font-semibold text-slate-900">{person.name}</p>
                        <p className="text-xs text-slate-500">{person.email}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No attendees listed yet. Add attendees to match tasks and send emails.
                  </p>
                )}
              </section>

              {canManage && meeting.sendLog?.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="font-serif text-xl font-bold text-slate-900">Send history</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {meeting.sendLog.filter((l) => l.status === "sent").length} sent ·{" "}
                    {meeting.sendLog.filter((l) => l.status === "failed").length} failed
                  </p>
                  <Link
                    to={`/meetings/${meeting.id}/send`}
                    className="mt-3 inline-block text-sm font-semibold text-emerald-700 hover:underline"
                  >
                    View full send log →
                  </Link>
                </section>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default MeetingDetails;
