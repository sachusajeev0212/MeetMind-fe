import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AiRecordingNotice, MeetingStepper, StatusBadge } from "../components/StatusBadge";
import { apiRequest } from "../lib/api";

function Send() {
  const { id: meetingId } = useParams();

  const [meeting, setMeeting] = useState(null);
  const [previews, setPreviews] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState("");
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [confirmUnassigned, setConfirmUnassigned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [meetingRes, previewRes] = await Promise.all([
        apiRequest(`/meetings/${meetingId}`),
        apiRequest(`/meetings/${meetingId}/preview-emails`),
      ]);
      setMeeting(meetingRes.meeting);
      setPreviews(previewRes.previews || []);
      setUnassignedCount(previewRes.unassignedCount || 0);
      setSmtpConfigured(Boolean(previewRes.smtpConfigured));
      setSelectedEmail((current) => current || previewRes.previews?.[0]?.email || "");
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Unable to load email previews.");
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [meetingRes, previewRes] = await Promise.all([
          apiRequest(`/meetings/${meetingId}`),
          apiRequest(`/meetings/${meetingId}/preview-emails`),
        ]);
        if (!active) return;
        setMeeting(meetingRes.meeting);
        setPreviews(previewRes.previews || []);
        setUnassignedCount(previewRes.unassignedCount || 0);
        setSmtpConfigured(Boolean(previewRes.smtpConfigured));
        setSelectedEmail((current) => current || previewRes.previews?.[0]?.email || "");
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load email previews.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [meetingId]);

  async function handleSendTest() {
    setSendingTest(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}/send`, {
        method: "POST",
        body: { testToMe: true },
      });
      setMessage(result.message || `Test email sent to ${result.sentTo}.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to send test email.");
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSendAll() {
    if (unassignedCount > 0 && !confirmUnassigned) {
      setError("There are unassigned tasks. Fix them in Review or check the confirmation box to send anyway.");
      return;
    }
    if (!window.confirm(`Send personalized emails to ${previews.length} attendee(s)?`)) {
      return;
    }
    setSending(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}/send`, {
        method: "POST",
        body: { confirmUnassigned },
      });
      setMeeting(result.meeting);
      setMessage(`Done! ${result.sentCount} sent, ${result.failedCount} failed.`);
      await loadAll();
    } catch (requestError) {
      setError(requestError.message || "Unable to send emails.");
    } finally {
      setSending(false);
    }
  }

  async function handleRetryFailed() {
    setRetryingFailed(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}/send`, {
        method: "POST",
        body: { retryFailed: true },
      });
      setMeeting(result.meeting);
      setMessage(`Retry complete: ${result.sentCount} sent, ${result.failedCount} failed.`);
      await loadAll();
    } catch (requestError) {
      setError(requestError.message || "Unable to retry failed emails.");
    } finally {
      setRetryingFailed(false);
    }
  }

  const activePreview = previews.find((p) => p.email === selectedEmail) || previews[0];
  const sendLog = meeting?.sendLog || [];

  // Determine if any attendee's latest delivery status is "failed"
  const latestByEmail = new Map();
  for (const entry of sendLog) {
    latestByEmail.set(entry.email.toLowerCase(), entry.status);
  }
  const hasFailures = [...latestByEmail.values()].some((status) => status === "failed");

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to={`/meetings/${meetingId}/review`} className="text-sm font-semibold text-slate-500 hover:text-slate-900">
            ← Back to review
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-bold text-slate-900">
              Send: {meeting?.title || "Meeting"}
            </h1>
            {meeting && <StatusBadge status={meeting.status} />}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Preview exactly what each attendee will receive before sending.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSendTest}
            disabled={sendingTest || !smtpConfigured}
            className="rounded-md border border-slate-900 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
          >
            {sendingTest ? "Sending test..." : "Send test to me"}
          </button>
          <button
            type="button"
            onClick={handleSendAll}
            disabled={
              sending ||
              !smtpConfigured ||
              !previews.length ||
              (unassignedCount > 0 && !confirmUnassigned)
            }
            className="rounded-md bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "Sending emails..." : `Send now (${previews.length})`}
          </button>
        </div>
      </div>

      {meeting && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <MeetingStepper status={meeting.status} />
        </div>
      )}

      <div className="mt-4">
        <AiRecordingNotice />
      </div>

      {!smtpConfigured && !loading && (
        <div role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Gmail SMTP is not configured.</strong> Set <code>SMTP_USER</code> and{" "}
          <code>SMTP_PASS</code> (Gmail App Password) in <code>Final-be/.env</code> and restart the
          backend. Check status in{" "}
          <Link to="/settings" className="font-semibold underline">
            Settings
          </Link>
          .
        </div>
      )}

      {unassignedCount > 0 && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            ⚠ {unassignedCount} unassigned task{unassignedCount === 1 ? "" : "s"} found
          </p>
          <p className="mt-1">
            Unassigned tasks will not appear in anyone's personal task list. You can{" "}
            <Link to={`/meetings/${meetingId}/review`} className="font-semibold underline">
              assign them in Review
            </Link>{" "}
            or confirm below to send anyway.
          </p>
          <label className="mt-3 flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={confirmUnassigned}
              onChange={(event) => setConfirmUnassigned(event.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            Send emails anyway without assigning these tasks
          </label>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      {loading ? (
        <div role="status" className="mt-6 rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
          Loading email previews...
        </div>
      ) : previews.length ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Recipient Selector */}
          <aside className="space-y-2.5 lg:col-span-1">
            <h2 className="font-serif text-lg font-bold text-slate-900">
              Recipients ({previews.length})
            </h2>
            {previews.map((preview) => {
              const isSelected = preview.email === activePreview?.email;
              const deliveryStatus = latestByEmail.get(preview.email.toLowerCase());
              return (
                <button
                  key={preview.email}
                  type="button"
                  onClick={() => setSelectedEmail(preview.email)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    isSelected
                      ? "border-slate-900 bg-slate-900 text-white shadow"
                      : "border-slate-200 bg-white hover:border-amber-400"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{preview.name}</p>
                      <p className={`text-xs ${isSelected ? "text-slate-300" : "text-slate-500"}`}>
                        {preview.email}
                      </p>
                    </div>
                    {deliveryStatus && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          deliveryStatus === "sent"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-red-500/20 text-red-300"
                        } ${!isSelected && deliveryStatus === "sent" ? "!bg-emerald-100 !text-emerald-800" : ""} ${!isSelected && deliveryStatus === "failed" ? "!bg-red-100 !text-red-800" : ""}`}
                      >
                        {deliveryStatus}
                      </span>
                    )}
                  </div>
                  <p className={`mt-2 text-xs ${isSelected ? "text-amber-300" : "text-slate-600"}`}>
                    {preview.tasks?.length
                      ? `${preview.tasks.length} personal task${preview.tasks.length === 1 ? "" : "s"}`
                      : "No tasks assigned to you"}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Email Preview Pane */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            {activePreview && (
              <>
                <div className="border-b border-slate-100 pb-4 text-sm">
                  <p>
                    <span className="font-semibold text-slate-500">To:</span>{" "}
                    <span className="font-medium text-slate-900">
                      {activePreview.name} &lt;{activePreview.email}&gt;
                    </span>
                  </p>
                  <p className="mt-1">
                    <span className="font-semibold text-slate-500">Subject:</span>{" "}
                    <span className="font-medium text-slate-900">{activePreview.subject}</span>
                  </p>
                </div>
                <iframe
                  title={`Email preview for ${activePreview.name}`}
                  srcDoc={activePreview.html}
                  sandbox=""
                  className="mt-4 h-[520px] w-full rounded-lg border border-slate-200 bg-slate-50"
                />
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-800">No attendees on this meeting</p>
          <p className="mt-1 text-sm text-slate-500">
            Add attendees before sending personalized summary emails.
          </p>
        </div>
      )}

      {/* Send History */}
      {sendLog.length > 0 && (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-bold text-slate-900">Send history</h2>
            {hasFailures && (
              <button
                type="button"
                onClick={handleRetryFailed}
                disabled={retryingFailed || !smtpConfigured}
                className="rounded-md bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {retryingFailed ? "Retrying..." : "Retry failed recipients"}
              </button>
            )}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Recipient</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Sent at</th>
                  <th className="px-3 py-2">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...sendLog].reverse().map((entry, idx) => (
                  <tr key={`${entry.email}-${idx}`}>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-900">{entry.name || entry.email}</span>
                      <div className="text-xs text-slate-500">{entry.email}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          entry.status === "sent"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {entry.sentAt ? new Date(entry.sentAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-red-700">{entry.error || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default Send;
