import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";
import CompleteTaskModal from "../components/CompleteTaskModal";
import ProofPreview from "../components/ProofPreview";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";
import { formatDueLabel } from "../lib/meetingLabels";

function isDone(task) {
  return task.status === "done" || task.status === "Done";
}

function MemberDashboard() {
  const { user } = useRole();
  const [data, setData] = useState(null);
  const [myTasks, setMyTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const [proofTask, setProofTask] = useState(null);
  const [proofSubmitting, setProofSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/stats");
        if (!active) return;
        setData(result);
        setMyTasks(result.myTasks || []);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load your dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function updateCountsForTransition(prevDone, nextDone) {
    if (prevDone === nextDone) return;
    const delta = nextDone ? 1 : -1;
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        counts: {
          ...current.counts,
          completedTasks: Math.max(0, (current.counts.completedTasks ?? 0) + delta),
          openTasks: Math.max(0, (current.counts.openTasks ?? 0) - delta),
        },
      };
    });
  }

  async function toggleTask(task) {
    if (!isDone(task)) {
      setProofTask(task);
      return;
    }
    setUpdatingId(task.id);
    setError("");
    try {
      const result = await apiRequest(`/tasks/${task.id}`, {
        method: "PATCH",
        body: { status: "todo" },
      });
      setMyTasks((current) =>
        current.map((t) => (t.id === task.id ? result.task : t)),
      );
      updateCountsForTransition(true, false);
    } catch (requestError) {
      setError(requestError.message || "Unable to reopen task.");
    } finally {
      setUpdatingId("");
    }
  }

  async function handleSubmitProof(proofPayload) {
    if (!proofTask) return;
    const wasDone = isDone(proofTask);
    setProofSubmitting(true);
    setError("");
    try {
      const result = await apiRequest(`/tasks/${proofTask.id}`, {
        method: "PATCH",
        body: proofPayload,
      });
      setMyTasks((current) =>
        current.map((t) => (t.id === proofTask.id ? result.task : t)),
      );
      updateCountsForTransition(wasDone, true);
      setProofTask(null);
    } catch (requestError) {
      setError(requestError.message || "Unable to submit completion proof.");
    } finally {
      setProofSubmitting(false);
    }
  }

  const c = data?.counts || {};
  const cards = [
    ["My Meetings", c.meetings ?? 0, "Meetings you attended", "📅"],
    ["Total Assigned", c.totalTasks ?? 0, "Your action items", "📌"],
    ["Open Tasks", c.openTasks ?? 0, "Still to complete", "⏳"],
    ["Completed", c.completedTasks ?? 0, "Marked done by you", "✅"],
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-sky-800">
            👤 Member Dashboard
          </span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
            Hi, {user?.name || "Member"}
          </h1>
          <p className="mt-1 text-slate-500">
            View summaries from meetings you attended and complete your assigned tasks.
          </p>
        </div>
        <Link
          to="/tasks"
          className="rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          View all my tasks →
        </Link>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, note, icon]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">{label}</p>
              <span className="text-2xl" aria-hidden="true">{icon}</span>
            </div>
            <p className="mt-2 font-serif text-4xl font-bold text-slate-900">
              {loading ? "…" : value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Personal Task Cards */}
        <section className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900">My Assigned Tasks</h2>
            <Link to="/tasks" className="text-sm font-semibold text-amber-700 hover:underline">
              See all →
            </Link>
          </div>
          {loading ? (
            <p role="status" className="mt-4 rounded-xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
              Loading your tasks...
            </p>
          ) : myTasks.length ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {myTasks.map((task) => {
                const done = isDone(task);
                return (
                  <article
                    key={task.id}
                    className={`flex flex-col justify-between rounded-xl border p-5 shadow-sm ${
                      done ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            done
                              ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                              : "border-slate-300 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {done ? "✓ Completed" : "To do"}
                        </span>
                        {task.due && (
                          <span className="text-xs text-slate-500">Due: {formatDueLabel(task.due)}</span>
                        )}
                      </div>
                      <h3 className={`mt-3 font-semibold ${done ? "text-slate-500 line-through" : "text-slate-900"}`}>
                        {task.text || task.name}
                      </h3>
                      {task.meeting?.title && (
                        <p className="mt-1 text-xs text-slate-500">
                          From: {task.meeting.title}
                        </p>
                      )}
                      <ProofPreview task={task} />
                    </div>
                    <button
                      type="button"
                      disabled={updatingId === task.id}
                      onClick={() => toggleTask(task)}
                      className={`mt-4 w-full rounded-md py-2 text-xs font-semibold transition ${
                        done
                          ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      } disabled:opacity-60`}
                    >
                      {done ? "Reopen task" : "Mark completed"}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-semibold text-slate-700">No tasks assigned to you yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Tasks assigned to {user?.email} from meetings will appear here automatically.
              </p>
            </div>
          )}
        </section>

        {/* Meetings Attended */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900">Meetings I Attended</h2>
            <Link to="/meetings" className="text-xs font-semibold text-amber-700 hover:underline">
              All →
            </Link>
          </div>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading...</p>
          ) : data?.recentMeetings?.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.recentMeetings.map((m) => (
                <li key={m.id} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/meetings/${m.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-amber-700 hover:underline"
                    >
                      {m.title}
                    </Link>
                    <StatusBadge status={m.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {m.platform}
                    {m.date ? ` · ${new Date(m.date).toLocaleDateString()}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              Meetings where your email ({user?.email}) is listed as an attendee will show here.
            </p>
          )}
        </section>
      </div>

      <CompleteTaskModal
        task={proofTask}
        submitting={proofSubmitting}
        onSubmit={handleSubmitProof}
        onClose={() => setProofTask(null)}
      />
    </div>
  );
}

export default MemberDashboard;
