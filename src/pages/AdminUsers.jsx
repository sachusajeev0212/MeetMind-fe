import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../components/Modal";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const ROLE_BADGE = {
  Admin: "bg-red-100 text-red-800 border-red-200",
  Manager: "bg-amber-100 text-amber-900 border-amber-300",
  Member: "bg-sky-100 text-sky-800 border-sky-200",
};

function AdminUsers() {
  const { user: currentUser } = useRole();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetSaving, setResetSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/users");
        if (active) setUsers(result.users || []);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load users.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleRoleChange(account, nextRole) {
    setUpdatingId(account.id);
    setError("");
    try {
      const result = await apiRequest(`/users/${account.id}/role`, {
        method: "PATCH",
        body: { role: nextRole },
      });
      setUsers((current) =>
        current.map((u) => (u.id === account.id ? { ...u, role: result.user.role } : u)),
      );
      setToast(`Updated ${account.name} to ${result.user.role}.`);
      window.setTimeout(() => setToast(""), 2500);
    } catch (requestError) {
      setError(requestError.message || "Unable to update role.");
    } finally {
      setUpdatingId("");
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 10) {
      setError("New password must be at least 10 characters.");
      return;
    }
    setResetSaving(true);
    setError("");
    try {
      const result = await apiRequest(`/users/${resetTarget.id}/password`, {
        method: "PATCH",
        body: { newPassword: resetPassword },
      });
      setToast(result.message || `Password reset for ${resetTarget.name}.`);
      setResetTarget(null);
      setResetPassword("");
      window.setTimeout(() => setToast(""), 3000);
    } catch (requestError) {
      setError(requestError.message || "Unable to reset password.");
    } finally {
      setResetSaving(false);
    }
  }

  const visibleUsers = useMemo(
    () =>
      users.filter((u) => {
        const matchesSearch = `${u.name} ${u.email}`
          .toLowerCase()
          .includes(search.toLowerCase());
        const matchesRole = !roleFilter || u.role === roleFilter;
        return matchesSearch && matchesRole;
      }),
    [roleFilter, search, users],
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/admin" className="text-sm font-semibold text-slate-500 hover:text-slate-900">
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">User &amp; Role Management</h1>
          <p className="mt-1 text-slate-500">
            Promote Members to Managers or Admins. Role changes take effect on the user's next request.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {toast && (
        <p role="status" className="mt-4 rounded-md bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name or email..."
          className="min-w-[240px] flex-1 rounded-md border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
        />
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-amber-500"
        >
          <option value="">All roles</option>
          <option value="Admin">Admin</option>
          <option value="Manager">Manager</option>
          <option value="Member">Member</option>
        </select>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p role="status" className="p-10 text-center text-sm text-slate-500">
            Loading users...
          </p>
        ) : visibleUsers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Meetings Hosted</th>
                  <th className="px-4 py-3">Tasks Assigned</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Change Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleUsers.map((account) => {
                  const isSelf = String(account.id) === String(currentUser?.id);
                  return (
                    <tr key={account.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-900 text-xs font-bold text-amber-300">
                            {account.avatar ? (
                              <img
                                src={account.avatar}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              (account.name || "?").charAt(0).toUpperCase()
                            )}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {account.name} {isSelf ? "(You)" : ""}
                            </div>
                            <div className="text-xs text-slate-500">{account.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ROLE_BADGE[account.role] || ROLE_BADGE.Member}`}>
                          {account.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{account.meetingCount ?? 0}</td>
                      <td className="px-4 py-3 text-slate-700">{account.assignedTaskCount ?? 0}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {account.createdAt ? new Date(account.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            aria-label={`Change role for ${account.name}`}
                            value={account.role}
                            disabled={updatingId === account.id || isSelf}
                            onChange={(e) => handleRoleChange(account, e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                          >
                            <option value="Admin">Admin</option>
                            <option value="Manager">Manager</option>
                            <option value="Member">Member</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(account);
                              setResetPassword("");
                              setError("");
                            }}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Reset pw
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-slate-500">No users match these filters.</p>
        )}
      </section>

      <Modal
        open={Boolean(resetTarget)}
        title={`Reset password for ${resetTarget?.name || ""}`}
        onClose={() => {
          setResetTarget(null);
          setResetPassword("");
        }}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-sm text-slate-600">
            Set a new temporary password for <strong>{resetTarget?.email}</strong>. They can change it later from their Profile page.
          </p>
          <input
            type="password"
            minLength={10}
            maxLength={128}
            required
            placeholder="New password (at least 10 characters)"
            value={resetPassword}
            onChange={(e) => setResetPassword(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setResetTarget(null);
                setResetPassword("");
              }}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetSaving}
              className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {resetSaving ? "Resetting..." : "Reset password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminUsers;
