import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AiRecordingNotice,
  MeetingStepper,
  StatusBadge,
} from "../components/StatusBadge";
import { formatStageLabel, toDateInputValue } from "../lib/meetingLabels";
import { apiRequest } from "../lib/api";

const inputCls =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500";

function isUnassigned(task) {
  return (
    !task.assigneeEmail ||
    !task.assigneeName ||
    task.assigneeName.trim().toLowerCase() === "unassigned"
  );
}

function Review() {
  const { id: meetingId } = useParams();
  const navigate = useNavigate();

  const [meeting, setMeeting] = useState(null);
  const [briefSummary, setBriefSummary] = useState("");
  const [keyPoints, setKeyPoints] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskEmail, setNewTaskEmail] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const result = await apiRequest(`/meetings/${meetingId}`);
        if (!active) return;
        setMeeting(result.meeting);
        setBriefSummary(result.meeting.briefSummary || result.meeting.summary || "");
        setKeyPoints(result.meeting.keyPoints || []);
        setDecisions(result.meeting.decisions || []);
        setTasks(result.tasks || []);
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load meeting for review.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [meetingId]);

  // Poll while regenerating
  useEffect(() => {
    if (meeting?.status !== "processing") return undefined;
    const timer = window.setInterval(async () => {
      try {
        const result = await apiRequest(`/meetings/${meetingId}`);
        setMeeting(result.meeting);
        if (result.meeting.status !== "processing") {
          setBriefSummary(result.meeting.briefSummary || result.meeting.summary || "");
          setKeyPoints(result.meeting.keyPoints || []);
          setDecisions(result.meeting.decisions || []);
          setTasks(result.tasks || []);
          if (result.meeting.status === "draft") {
            setMessage("Summary and tasks regenerated. Please review carefully.");
          }
        }
      } catch {
        // Keep polling on transient errors
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [meeting?.status, meetingId]);

  async function handleSaveSummary() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}/summary`, {
        method: "PATCH",
        body: {
          briefSummary: briefSummary.trim(),
          keyPoints: keyPoints.map((k) => k.trim()).filter(Boolean),
          decisions: decisions.map((d) => d.trim()).filter(Boolean),
        },
      });
      setMeeting(result.meeting);
      setMessage("Changes saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save summary.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerate() {
    if (!window.confirm("Regenerate summary and tasks from the transcript? This will replace existing AI tasks.")) {
      return;
    }
    setRegenerating(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest(`/meetings/${meetingId}/regenerate`, { method: "POST" });
      setMeeting(result.meeting);
      setMessage("Regenerating summary and tasks in the background...");
    } catch (requestError) {
      setError(requestError.message || "Unable to regenerate summary.");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleApprove() {
    setApproving(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/meetings/${meetingId}/summary`, {
        method: "PATCH",
        body: {
          briefSummary: briefSummary.trim(),
          keyPoints: keyPoints.map((k) => k.trim()).filter(Boolean),
          decisions: decisions.map((d) => d.trim()).filter(Boolean),
        },
      });
      await apiRequest(`/meetings/${meetingId}/approve`, { method: "POST" });
      navigate(`/meetings/${meetingId}/send`);
    } catch (requestError) {
      setError(requestError.message || "Unable to approve meeting.");
    } finally {
      setApproving(false);
    }
  }

  async function handleUpdateTask(taskId, patch) {
    setError("");
    try {
      const result = await apiRequest(`/tasks/${taskId}`, {
        method: "PATCH",
        body: patch,
      });
      setTasks((current) => current.map((t) => (t.id === taskId ? result.task : t)));
    } catch (requestError) {
      setError(requestError.message || "Unable to update task.");
    }
  }

  async function handleAddTask(event) {
    event.preventDefault();
    if (!newTaskText.trim()) return;
    setError("");
    const attendees = meeting?.attendees || [];
    const matched = attendees.find((a) => a.email === newTaskEmail);
    try {
      const result = await apiRequest(`/meetings/${meetingId}/tasks`, {
        method: "POST",
        body: {
          text: newTaskText.trim(),
          assigneeEmail: matched ? matched.email : null,
          assigneeName: matched ? matched.name : "unassigned",
          due: newTaskDue.trim() || null,
        },
      });
      setTasks((current) => [...current, result.task]);
      setNewTaskText("");
      setNewTaskEmail("");
      setNewTaskDue("");
    } catch (requestError) {
      setError(requestError.message || "Unable to add task.");
    }
  }

  async function handleDeleteTask(taskId) {
    setError("");
    try {
      await apiRequest(`/tasks/${taskId}`, { method: "DELETE" });
      setTasks((current) => current.filter((t) => t.id !== taskId));
    } catch (requestError) {
      setError(requestError.message || "Unable to delete task.");
    }
  }

  function updateListItem(setter, index, value) {
    setter((current) => current.map((item, idx) => (idx === index ? value : item)));
  }

  function removeListItem(setter, index) {
    setter((current) => current.filter((_, idx) => idx !== index));
  }

  const unassignedCount = tasks.filter(isUnassigned).length;
  const attendees = meeting?.attendees || [];
  const transcript = meeting?.transcript || meeting?.transcriptText || "";

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to={`/meetings/${meetingId}`} className="text-sm font-semibold text-slate-500 hover:text-slate-900">
            ← Back to meeting
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl font-bold text-slate-900">
              Review: {meeting?.title || "Meeting"}
            </h1>
            {meeting && <StatusBadge status={meeting.status} />}
          </div>
          <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-900">
            AI-generated, please verify
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSaveSummary}
            disabled={saving || meeting?.status === "processing"}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating || meeting?.status === "processing"}
            className="rounded-md border border-slate-900 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
          >
            {regenerating ? "Regenerating..." : "Regenerate"}
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={approving || meeting?.status === "processing" || !briefSummary.trim()}
            className="rounded-md bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {approving ? "Approving..." : "Approve & continue →"}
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

      {meeting?.status === "processing" && (
        <div role="status" className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          {formatStageLabel(meeting.processingStage)} Polling for updates...
        </div>
      )}

      {loading ? (
        <div role="status" className="mt-6 rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
          Loading review workspace...
        </div>
      ) : (
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          {/* Editable Review Column */}
          <div className="space-y-6 xl:col-span-2">
            {/* Brief Summary */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <label htmlFor="brief-summary" className="font-serif text-xl font-bold text-slate-900">
                Brief summary
              </label>
              <p className="mt-1 text-xs text-slate-500">
                Keep it concise (3–5 sentences). Included in every attendee's email.
              </p>
              <textarea
                id="brief-summary"
                rows={5}
                value={briefSummary}
                onChange={(event) => setBriefSummary(event.target.value)}
                className={`${inputCls} mt-3 leading-6`}
                placeholder="Write a 3–5 sentence plain-language summary..."
              />
            </section>

            {/* Key Points */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-slate-900">Key points</h2>
                <button
                  type="button"
                  onClick={() => setKeyPoints((curr) => [...curr, ""])}
                  className="rounded-md border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  + Add point
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {keyPoints.length ? (
                  keyPoints.map((point, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        value={point}
                        onChange={(event) => updateListItem(setKeyPoints, index, event.target.value)}
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => removeListItem(setKeyPoints, index)}
                        className="rounded-md border border-slate-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No key points yet.</p>
                )}
              </div>
            </section>

            {/* Decisions */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-slate-900">Decisions</h2>
                <button
                  type="button"
                  onClick={() => setDecisions((curr) => [...curr, ""])}
                  className="rounded-md border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  + Add decision
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {decisions.length ? (
                  decisions.map((decision, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        value={decision}
                        onChange={(event) => updateListItem(setDecisions, index, event.target.value)}
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => removeListItem(setDecisions, index)}
                        className="rounded-md border border-slate-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No decisions recorded yet.</p>
                )}
              </div>
            </section>

            {/* Tasks Table */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900">
                    Tasks ({tasks.length})
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Whisper does not label speakers — verify each assignee before approving.
                  </p>
                </div>
                {unassignedCount > 0 && (
                  <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                    ⚠ {unassignedCount} unassigned
                  </span>
                )}
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-2 py-2">Task</th>
                      <th className="px-2 py-2">Assignee</th>
                      <th className="px-2 py-2">Due</th>
                      <th className="px-2 py-2">Ref</th>
                      <th className="px-2 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tasks.length ? (
                      tasks.map((task) => {
                        const unassigned = isUnassigned(task);
                        return (
                          <tr
                            key={task.id}
                            className={unassigned ? "bg-amber-50/90" : "hover:bg-slate-50/60"}
                          >
                            <td className="min-w-[220px] px-2 py-2.5">
                              <input
                                type="text"
                                defaultValue={task.text || task.name}
                                onBlur={(event) => {
                                  const next = event.target.value.trim();
                                  if (next && next !== (task.text || task.name)) {
                                    handleUpdateTask(task.id, { text: next });
                                  }
                                }}
                                className={inputCls}
                              />
                            </td>
                            <td className="min-w-[170px] px-2 py-2.5">
                              <select
                                value={task.assigneeEmail || ""}
                                onChange={(event) => {
                                  const email = event.target.value;
                                  const matched = attendees.find((a) => a.email === email);
                                  handleUpdateTask(task.id, {
                                    assigneeEmail: matched ? matched.email : null,
                                    assigneeName: matched ? matched.name : "unassigned",
                                  });
                                }}
                                className={`${inputCls} ${unassigned ? "border-amber-400 bg-white font-semibold text-amber-900" : ""}`}
                              >
                                <option value="">Unassigned</option>
                                {attendees.map((person) => (
                                  <option key={person.email} value={person.email}>
                                    {person.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="min-w-[155px] px-2 py-2.5">
                              <input
                                type="date"
                                aria-label="Due date"
                                value={toDateInputValue(task.due)}
                                onChange={(event) => {
                                  const next = event.target.value || null;
                                  handleUpdateTask(task.id, { due: next });
                                }}
                                className={inputCls}
                              />
                              {task.due && !toDateInputValue(task.due) && (
                                <p className="mt-1 text-[10px] font-medium text-amber-800">
                                  AI noted: &ldquo;{task.due}&rdquo;
                                </p>
                              )}
                            </td>
                            <td className="px-2 py-2.5 font-mono text-xs text-slate-500">
                              {task.sourceTimestamp || "—"}
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                className="text-xs font-semibold text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-sm text-slate-500">
                          No tasks extracted yet. Add one below if needed.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Add task row */}
              <form onSubmit={handleAddTask} className="mt-5 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-[1.5fr_1fr_0.7fr_auto]">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(event) => setNewTaskText(event.target.value)}
                  placeholder="Add a task..."
                  className={inputCls}
                  required
                />
                <select
                  value={newTaskEmail}
                  onChange={(event) => setNewTaskEmail(event.target.value)}
                  className={inputCls}
                >
                  <option value="">Unassigned</option>
                  {attendees.map((person) => (
                    <option key={person.email} value={person.email}>
                      {person.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="New task due date"
                  value={newTaskDue}
                  onChange={(event) => setNewTaskDue(event.target.value)}
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  Add
                </button>
              </form>
            </section>
          </div>

          {/* Side-by-side Source Transcript */}
          <aside className="xl:col-span-1">
            <div className="sticky top-28 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-serif text-lg font-bold text-slate-900">Source transcript</h2>
              <p className="mt-1 text-xs text-slate-500">
                Compare extracted summary and tasks against the original text.
              </p>
              {transcript ? (
                <pre className="mt-3 max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3.5 font-sans text-xs leading-6 text-slate-700">
                  {transcript}
                </pre>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No source transcript available.</p>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default Review;
