import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

function AdminDashboard() {
  const { user } = useRole();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, usersRes] = await Promise.all([
          apiRequest("/stats"),
          apiRequest("/users"),
        ]);
        if (!active) return;
        setStats(statsRes);
        setUsers(usersRes.users || []);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load admin dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleRoleChange(targetUser, nextRole) {
    setUpdatingId(targetUser.id);
    setError("");
    try {
      const result = await apiRequest(`/users/${targetUser.id}/role`, {
        method: "PATCH",
        body: { role: nextRole },
      });
      setUsers((current) =>
        current.map((u) => (u.id === targetUser.id ? { ...u, role: result.user.role } : u)),
      );
      setToast(`${targetUser.name} is now a ${result.user.role}.`);
      window.setTimeout(() => setToast(""), 2500);
    } catch (requestError) {
      setError(requestError.message || "Unable to change role.");
    } finally {
      setUpdatingId("");
    }
  }

  const c = stats?.counts || {};
  const cards = [
    ["Total Users", c.users ?? 0, `${c.admins ?? 0} Admin · ${c.managers ?? 0} Mgr · ${c.members ?? 0} Mem`, "👥"],
    ["Workspaces", c.workspaces ?? 0, "Organization-wide", "🗂️"],
    ["Meetings", c.meetings ?? 0, `${c.awaitingReview ?? 0} awaiting review · ${c.sent ?? 0} sent`, "📅"],
    ["Open Tasks", c.openTasks ?? 0, `${c.inReviewTasks ?? 0} in review · ${c.unassignedTasks ?? 0} unassigned`, "✅"],
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full border border-red-200 bg-red-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-red-800">
            🛡️ Admin Dashboard
          </span>
          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">
            Organization Overview
          </h1>
          <p className="mt-1 text-slate-500">
            Signed in as {user?.name || "Admin"}. Full control over users, roles, workspaces, meetings, tasks, and system settings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/meetings/new"
            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            + New meeting
          </Link>
          <Link
            to="/admin/users"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Manage users
          </Link>
          <Link
            to="/settings"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            System settings
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {toast && (
        <p role="status" className="mt-5 rounded-md bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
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
        {/* Recent Meetings */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900">All Recent Meetings</h2>
            <Link to="/meetings" className="text-sm font-semibold text-amber-700 hover:underline">
              View all →
            </Link>
          </div>
          {loading ? (
            <p role="status" className="py-10 text-center text-sm text-slate-500">Loading...</p>
          ) : stats?.recentMeetings?.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-2 py-2.5">Meeting</th>
                    <th className="px-2 py-2.5">Date</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="px-2 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentMeetings.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-2 py-3 font-semibold text-slate-900">
                        <Link to={`/meetings/${m.id}`} className="hover:underline">
                          {m.title}
                        </Link>
                        <div className="text-xs font-normal text-slate-500">
                          {m.platform} · {m.attendeeCount ?? 0} attendees
                        </div>
                      </td>
                      <td className="px-2 py-3 text-slate-600">
                        {m.date ? new Date(m.date).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-2 py-3">
                        <StatusBadge status={m.status} />
                      </td>
                      <td className="px-2 py-3 text-right">
                        <Link
                          to={`/meetings/${m.id}`}
                          className="font-semibold text-slate-700 hover:underline"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">No meetings created yet.</p>
          )}
        </section>

        {/* Quick User Role Control */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900">User Roles</h2>
            <Link to="/admin/users" className="text-xs font-semibold text-amber-700 hover:underline">
              Full list →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {users.slice(0, 6).map((account) => {
              const isSelf = String(account.id) === String(user?.id);
              return (
                <div
                  key={account.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {account.name} {isSelf ? "(You)" : ""}
                    </p>
                    <p className="truncate text-xs text-slate-500">{account.email}</p>
                  </div>
                  <select
                    aria-label={`Role for ${account.name}`}
                    value={account.role}
                    disabled={updatingId === account.id || isSelf}
                    onChange={(e) => handleRoleChange(account, e.target.value)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 disabled:opacity-60"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Manager">Manager</option>
                    <option value="Member">Member</option>
                  </select>
                </div>
              );
            })}
            {!loading && !users.length && (
              <p className="text-sm text-slate-500">No users found.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default AdminDashboard;
