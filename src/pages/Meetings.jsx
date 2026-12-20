import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const field =
  "w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-amber-500";

function Meetings() {
  const { role } = useRole();
  const canManage = role === "Admin" || role === "Manager";
  const [searchParams] = useSearchParams();
  const [meetings, setMeetings] = useState([]);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const result = await apiRequest("/meetings");
        if (!active) return;
        setMeetings(result.meetings || []);
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load meetings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(meeting) {
    if (!window.confirm(`Delete "${meeting.title}" and all of its tasks?`)) return;
    setError("");
    try {
      await apiRequest(`/meetings/${meeting.id}`, { method: "DELETE" });
      setMeetings((current) => current.filter((item) => item.id !== meeting.id));
    } catch (requestError) {
      setError(requestError.message || "Unable to delete meeting.");
    }
  }

  const visibleMeetings = useMemo(
    () =>
      meetings.filter((meeting) => {
        const matchesSearch = meeting.title.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = !statusFilter || meeting.status === statusFilter;
        const matchesPlatform = !platformFilter || meeting.platform === platformFilter;
        return matchesSearch && matchesStatus && matchesPlatform;
      }),
    [meetings, platformFilter, search, statusFilter],
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Meetings</h1>
        <p className="mt-1 text-slate-500">
          {canManage
            ? "Upload recordings or transcripts, review AI summaries, and email your team."
            : "Read-only access to summaries and notes from meetings you attended."}
        </p>
        </div>
        {canManage && (
          <Link
            to="/meetings/new"
            className="rounded-md bg-amber-500 px-5 py-2.5 font-semibold text-slate-950 hover:bg-amber-400"
          >
            + New meeting
          </Link>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search meetings..."
          className={`${field} md:col-span-2`}
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className={field}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="processing">Processing</option>
          <option value="draft">Awaiting Review</option>
          <option value="approved">Approved</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </select>
        <select
          value={platformFilter}
          onChange={(event) => setPlatformFilter(event.target.value)}
          className={field}
          aria-label="Filter by platform"
        >
          <option value="">All platforms</option>
          <option>Google Meet</option>
          <option>Zoom</option>
          <option>Microsoft Teams</option>
          <option>In-person</option>
          <option>Other</option>
        </select>
      </div>

      {loading ? (
        <div role="status" className="mt-6 rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
          Loading meetings...
        </div>
      ) : visibleMeetings.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {visibleMeetings.map((meeting) => (
            <article
              key={meeting.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-slate-900">{meeting.title}</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {meeting.platform}
                      {meeting.date ? ` · ${new Date(meeting.date).toLocaleString()}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={meeting.status} />
                </div>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                  <span>{meeting.attendees?.length || 0} attendees</span>
                  <span>·</span>
                  <span>{meeting.taskCount || 0} tasks</span>
                  {meeting.unassignedTaskCount > 0 && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                      {meeting.unassignedTaskCount} unassigned
                    </span>
                  )}
                </div>

                {meeting.briefSummary && (
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                    {meeting.briefSummary}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/meetings/${meeting.id}`}
                    className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    Open
                  </Link>
                  {(canManage && (meeting.status === "draft" || meeting.status === "approved" || meeting.status === "sent")) && (
                    <Link
                      to={`/meetings/${meeting.id}/review`}
                      className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Review
                    </Link>
                  )}
                  {(canManage && (meeting.status === "approved" || meeting.status === "sent")) && (
                    <Link
                      to={`/meetings/${meeting.id}/send`}
                      className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Send
                    </Link>
                  )}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete(meeting)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <h2 className="font-serif text-xl font-bold text-slate-800">
            {meetings.length ? "No meetings match these filters" : "No meetings yet"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {meetings.length
              ? "Try changing your search or status filter."
              : "Create a meeting to upload a video, audio file, or transcript."}
          </p>
          {!meetings.length && canManage && (
            <Link
              to="/meetings/new"
              className="mt-4 inline-flex rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              + New meeting
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default Meetings;
