import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

function ManagerDashboard() {
  const { user } = useRole();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/stats");
        if (active) setData(result);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load manager dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const counts = data?.counts || {};
  const stats = [
    ["Team Meetings", counts.meetings ?? 0, `${counts.processing ?? 0} processing`, "📅"],
    ["Awaiting Review", counts.awaitingReview ?? 0, "Draft summaries to verify", "📝"],
    ["Sent Summaries", counts.sent ?? 0, "Delivered to attendees", "✉️"],
    ["Open Tasks", counts.openTasks ?? 0, `${counts.inReviewTasks ?? 0} waiting review · ${counts.unassignedTasks ?? 0} unassigned`, "✅"],
  ];

  const recentMeetings = useMemo(() => {
    const list = data?.recentMeetings || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.status || "").toLowerCase().includes(q) ||
        (m.platform || "").toLowerCase().includes(q),
    );
  }, [data, search]);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-900">
            📋 Manager Dashboard
          </span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
            Welcome, {user?.name || "Manager"}
          </h1>
          <p className="mt-1 text-slate-500">
            Host meetings, review AI summaries, assign tasks to team members, and send follow-up emails.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/meetings/new"
            className="rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            + New meeting
          </Link>
          <Link
            to="/tasks"
            className="rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Assign &amp; track tasks
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, count, note, icon]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500">{label}</p>
              <span className="text-2xl" aria-hidden="true">{icon}</span>
            </div>
            <p className="mt-2 font-serif text-4xl font-bold text-slate-900">
              {loading ? "…" : count}
            </p>
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-bold text-slate-900">Recent team meetings</h2>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search meetings..."
              aria-label="Search recent meetings"
              className="rounded-md border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
            />
            <Link to="/meetings" className="text-sm font-semibold text-amber-700 hover:underline">
              View all →
            </Link>
          </div>
        </div>

        {loading ? (
          <div role="status" className="py-12 text-center text-sm text-slate-500">
            Loading meetings...
          </div>
        ) : recentMeetings.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="px-3 py-3 font-semibold">Title</th>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Attendees</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentMeetings.map((meeting) => (
                  <tr key={meeting.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 font-semibold text-slate-900">
                      <Link to={`/meetings/${meeting.id}`} className="hover:underline">
                        {meeting.title}
                      </Link>
                      <div className="text-xs font-normal text-slate-500">{meeting.platform}</div>
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {meeting.date ? new Date(meeting.date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{meeting.attendeeCount ?? 0}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={meeting.status} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <Link
                          to={`/meetings/${meeting.id}`}
                          className="font-semibold text-slate-700 hover:underline"
                        >
                          Open
                        </Link>
                        {(meeting.status === "draft" || meeting.status === "approved" || meeting.status === "sent") && (
                          <Link
                            to={`/meetings/${meeting.id}/review`}
                            className="font-semibold text-amber-700 hover:underline"
                          >
                            Review
                          </Link>
                        )}
                        {(meeting.status === "approved" || meeting.status === "sent") && (
                          <Link
                            to={`/meetings/${meeting.id}/send`}
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            Send
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-dashed border-slate-300 py-12 text-center">
            <p className="font-semibold text-slate-700">No meetings yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Create your first meeting to upload a recording or transcript.
            </p>
            <Link
              to="/meetings/new"
              className="mt-4 inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
            >
              Create meeting
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

export default ManagerDashboard;
