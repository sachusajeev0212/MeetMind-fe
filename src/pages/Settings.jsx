import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

function StatusPill({ ok }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
        ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
      }`}
    >
      {ok ? "Configured" : "Not configured"}
    </span>
  );
}

function Settings() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/settings/status");
        if (active) setStatus(result);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load settings status.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="font-serif text-3xl font-bold text-slate-900">Settings</h1>
      <p className="mt-1 text-slate-500">
        Integration status for MeetMind AI. Secret keys and passwords are never displayed in the browser.
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div role="status" className="mt-6 rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">
          Checking configuration...
        </div>
      ) : status ? (
        <div className="mt-8 space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">Google Gemini AI</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Used for structured summaries, key points, decisions, and task extraction.
                </p>
              </div>
              <StatusPill ok={status.gemini?.configured} />
            </div>
            <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Model (<code>GEMINI_MODEL</code>)</dt>
                <dd className="font-mono font-semibold text-slate-900">{status.gemini?.model}</dd>
              </div>
              <div>
                <dt className="text-slate-500">API Key (<code>GEMINI_API_KEY</code>)</dt>
                <dd className="font-semibold text-slate-900">
                  {status.gemini?.configured ? "Set in backend .env (hidden)" : "Missing — add in Final-be/.env"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">Gmail SMTP Email</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Sends personalized summary and task emails to each attendee one at a time.
                </p>
              </div>
              <StatusPill ok={status.smtp?.configured} />
            </div>
            <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Sender account (<code>SMTP_USER</code>)</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {status.smtp?.configured ? status.smtp.userMasked : "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">App password (<code>SMTP_PASS</code>)</dt>
                <dd className="font-semibold text-slate-900">
                  {status.smtp?.configured ? "Set in backend .env (hidden)" : "Missing — add in Final-be/.env"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">From name</dt>
                <dd className="font-semibold text-slate-900">{status.smtp?.fromName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Delay between emails</dt>
                <dd className="font-semibold text-slate-900">{status.smtp?.sendDelayMs} ms</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900">Whisper Transcription</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {status.transcription?.groqConfigured
                    ? "Using Groq Free Whisper API (fast, 0 MB RAM — ideal for Render Free). Skipped for .vtt/.txt."
                    : "Using local Node.js Whisper (@huggingface/transformers). Set GROQ_API_KEY on cloud hosting to avoid 512 MB RAM limits."}
                </p>
              </div>
              <StatusPill ok={true} />
            </div>
            <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Active Engine</dt>
                <dd className="font-semibold text-slate-900">
                  {status.transcription?.groqConfigured
                    ? `Groq Cloud Whisper (${status.transcription.groqModel})`
                    : `Local Whisper (${status.transcription?.asrModel})`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Max Upload Size (<code>MAX_UPLOAD_MB</code>)</dt>
                <dd className="font-semibold text-slate-900">{status.transcription?.maxUploadMb} MB</dd>
              </div>
            </dl>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default Settings;
