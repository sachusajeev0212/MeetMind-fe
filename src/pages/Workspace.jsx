import { useEffect, useMemo, useState } from "react";
import Modal from "../components/Modal";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const field =
  "w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-amber-500";
const MAX_MANAGERS = 2;

function Workspaces() {
  const { role } = useRole();
  const isAdmin = role === "Admin";
  const [workspaces, setWorkspaces] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Member");
  const [submitting, setSubmitting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState("");

  function showToast(msg) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? "" : current));
    }, 2500);
  }

  async function refreshWorkspaces(keepId) {
    const result = await apiRequest("/workspaces");
    const list = result.workspaces || [];
    setWorkspaces(list);
    setSelectedId((current) => {
      const target = keepId || current;
      return list.some((ws) => ws.id === target) ? target : list[0]?.id || "";
    });
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const requests = [apiRequest("/workspaces")];
        if (isAdmin) requests.push(apiRequest("/users/directory"));
        const [wsResult, dirResult] = await Promise.all(requests);
        if (!active) return;
        const list = wsResult.workspaces || [];
        setWorkspaces(list);
        setSelectedId(list[0]?.id || "");
        setDirectory(dirResult?.users || []);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load workspaces.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === selectedId),
    [selectedId, workspaces],
  );

  const managerCount = useMemo(
    () =>
      (selectedWorkspace?.members || []).filter((m) => m.role === "Manager")
        .length,
    [selectedWorkspace],
  );

  async function createWorkspace(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest("/workspaces", {
        method: "POST",
        body: {
          name: String(formData.get("name") || "").trim(),
          description: String(formData.get("description") || "").trim(),
        },
      });
      setShowCreate(false);
      await refreshWorkspaces(result.workspace.id);
      showToast("Workspace created.");
    } catch (requestError) {
      setError(requestError.message || "Unable to create the workspace.");
    } finally {
      setSubmitting(false);
    }
  }

  async function editWorkspace(event) {
    event.preventDefault();
    if (!selectedWorkspace) return;
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest(`/workspaces/${selectedWorkspace.id}`, {
        method: "PATCH",
        body: {
          name: String(formData.get("name") || "").trim(),
          description: String(formData.get("description") || "").trim(),
        },
      });
      setWorkspaces((current) =>
        current.map((ws) =>
          ws.id === selectedWorkspace.id ? result.workspace : ws,
        ),
      );
      setShowEdit(false);
      showToast("Workspace updated.");
    } catch (requestError) {
      setError(requestError.message || "Unable to update the workspace.");
    } finally {
      setSubmitting(false);
    }
  }

  async function inviteMember(event) {
    event.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await apiRequest(`/workspaces/${selectedId}/members`, {
        method: "POST",
        body: {
          email: inviteEmail.trim(),
          role: inviteRole,
        },
      });
      setWorkspaces((current) =>
        current.map((ws) => (ws.id === selectedId ? result.workspace : ws)),
      );
      setShowInvite(false);
      setInviteEmail("");
      setInviteRole("Member");
      showToast("Member saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to add this member.");
    } finally {
      setSubmitting(false);
    }
  }

  async function changeMemberRole(member, nextRole) {
    if (!selectedWorkspace) return;
    setBusyMemberId(member.user.id);
    setError("");
    try {
      const result = await apiRequest(
        `/workspaces/${selectedWorkspace.id}/members/${member.user.id}`,
        {
          method: "PATCH",
          body: { role: nextRole },
        },
      );
      setWorkspaces((current) =>
        current.map((ws) =>
          ws.id === selectedWorkspace.id ? result.workspace : ws,
        ),
      );
      showToast(`${member.user.name} is now a workspace ${nextRole}.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to update member role.");
    } finally {
      setBusyMemberId("");
    }
  }

  async function removeMember(member) {
    if (!selectedWorkspace) return;
    if (!window.confirm(`Remove ${member.user.name} from "${selectedWorkspace.name}"?`)) {
      return;
    }
    setBusyMemberId(member.user.id);
    setError("");
    try {
      const result = await apiRequest(
        `/workspaces/${selectedWorkspace.id}/members/${member.user.id}`,
        { method: "DELETE" },
      );
      setWorkspaces((current) =>
        current.map((ws) =>
          ws.id === selectedWorkspace.id ? result.workspace : ws,
        ),
      );
      showToast(`Removed ${member.user.name}.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to remove member.");
    } finally {
      setBusyMemberId("");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-900">
            {isAdmin ? "Teams & Workspaces" : "Workspace Directory"}
          </h1>
          <p className="mt-1 text-slate-500">
            {isAdmin
              ? "Create, edit workspaces, and assign up to 2 manager emails per workspace."
              : "View the workspaces and teams you belong to."}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setShowCreate(true);
            }}
            className="rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            + Create Workspace
          </button>
        )}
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

      {loading ? (
        <p role="status" className="mt-8 rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
          Loading workspaces...
        </p>
      ) : workspaces.length ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {workspaces.map((workspace) => {
              const mgrCount = (workspace.members || []).filter(
                (m) => m.role === "Manager",
              ).length;
              return (
                <button
                  type="button"
                  key={workspace.id}
                  onClick={() => {
                    setSelectedId(workspace.id);
                    setError("");
                  }}
                  className={`w-full rounded-xl border p-5 text-left shadow-sm transition ${
                    selectedId === workspace.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white hover:border-amber-400"
                  }`}
                >
                  <span className="block font-serif text-lg font-bold">
                    {workspace.name}
                  </span>
                  <span
                    className={`mt-1 block text-xs ${
                      selectedId === workspace.id
                        ? "text-slate-300"
                        : "text-slate-500"
                    }`}
                  >
                    {workspace.members?.length || 0} members · {mgrCount}/{MAX_MANAGERS} managers
                  </span>
                </button>
              );
            })}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-serif text-2xl font-bold text-slate-900">
                    {selectedWorkspace?.name}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      managerCount >= MAX_MANAGERS
                        ? "border-amber-300 bg-amber-100 text-amber-900"
                        : "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    Managers: {managerCount} / {MAX_MANAGERS}
                  </span>
                </div>
                {selectedWorkspace?.description ? (
                  <p className="mt-1 text-sm text-slate-600">
                    {selectedWorkspace.description}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">No description</p>
                )}
              </div>

              {isAdmin && selectedWorkspace && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setShowEdit(true);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Edit Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setInviteEmail("");
                      setInviteRole(managerCount < MAX_MANAGERS ? "Manager" : "Member");
                      setShowInvite(true);
                    }}
                    className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    + Add Member
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Email</th>
                    <th className="px-3 py-3">Workspace Role</th>
                    {isAdmin && <th className="px-3 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedWorkspace?.members || []).map((member) => {
                    const busy = busyMemberId === member.user.id;
                    return (
                      <tr key={member.user.id} className="hover:bg-slate-50">
                        <td className="px-3 py-3 font-medium text-slate-900">
                          {member.user.name}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {member.user.email}
                        </td>
                        <td className="px-3 py-3">
                          {isAdmin ? (
                            <select
                              aria-label={`Workspace role for ${member.user.name}`}
                              value={member.role}
                              disabled={busy}
                              onChange={(e) => changeMemberRole(member, e.target.value)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 disabled:opacity-50"
                            >
                              <option value="Member">Member</option>
                              <option
                                value="Manager"
                                disabled={
                                  member.role !== "Manager" &&
                                  managerCount >= MAX_MANAGERS
                                }
                              >
                                Manager
                              </option>
                            </select>
                          ) : (
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                member.role === "Manager"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {member.role}
                            </span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => removeMember(member)}
                              className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {!selectedWorkspace?.members?.length && (
                    <tr>
                      <td
                        colSpan={isAdmin ? 4 : 3}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        No members to display.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <h2 className="font-serif text-xl font-bold text-slate-900">
            {isAdmin ? "No workspaces yet" : "No workspace access yet"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {isAdmin
              ? "Create a workspace to organize your team and assign up to 2 managers."
              : "An administrator needs to add you to a workspace."}
          </p>
        </div>
      )}

      {/* Create Workspace Modal */}
      <Modal
        open={showCreate}
        title="Create Workspace"
        onClose={() => setShowCreate(false)}
      >
        <form className="space-y-4" onSubmit={createWorkspace}>
          <input
            name="name"
            className={field}
            placeholder="Workspace name"
            required
            maxLength={120}
          />
          <textarea
            name="description"
            rows="3"
            className={field}
            placeholder="Description (optional)"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-amber-500 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create Workspace"}
          </button>
        </form>
      </Modal>

      {/* Edit Workspace Modal */}
      <Modal
        open={showEdit}
        title="Edit Workspace"
        onClose={() => setShowEdit(false)}
      >
        <form
          key={selectedWorkspace?.id || "edit"}
          className="space-y-4"
          onSubmit={editWorkspace}
        >
          <div>
            <label htmlFor="edit-ws-name" className="mb-1 block text-sm font-semibold text-slate-700">
              Workspace name
            </label>
            <input
              id="edit-ws-name"
              name="name"
              defaultValue={selectedWorkspace?.name || ""}
              className={field}
              required
              maxLength={120}
            />
          </div>
          <div>
            <label htmlFor="edit-ws-desc" className="mb-1 block text-sm font-semibold text-slate-700">
              Description
            </label>
            <textarea
              id="edit-ws-desc"
              name="description"
              rows="3"
              defaultValue={selectedWorkspace?.description || ""}
              className={field}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEdit(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {submitting ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Member Modal */}
      <Modal
        open={showInvite}
        title="Add Workspace Member"
        onClose={() => setShowInvite(false)}
      >
        <form className="space-y-4" onSubmit={inviteMember}>
          {directory.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600">
                Quick-pick registered account:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {directory.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setInviteEmail(u.email)}
                    className="rounded-full border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50"
                  >
                    {u.name} ({u.email})
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <label htmlFor="member-email" className="mb-1 block text-sm font-semibold text-slate-700">
              Account email
            </label>
            <input
              id="member-email"
              name="email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className={field}
              required
            />
          </div>
          <div>
            <label htmlFor="member-role" className="mb-1 block text-sm font-semibold text-slate-700">
              Workspace role ({managerCount}/{MAX_MANAGERS} managers used)
            </label>
            <select
              id="member-role"
              name="role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className={field}
            >
              <option value="Member">Member</option>
              <option value="Manager" disabled={managerCount >= MAX_MANAGERS}>
                Manager {managerCount >= MAX_MANAGERS ? "(Limit reached: 2/2)" : ""}
              </option>
            </select>
          </div>
          <p className="text-xs text-slate-500">
            The person must create an account first. Each workspace supports up to{" "}
            <strong>{MAX_MANAGERS}</strong> manager emails.
          </p>
          <button
            type="submit"
            disabled={submitting || !selectedId}
            className="w-full rounded-md bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {submitting ? "Adding..." : "Add Member"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default Workspaces;
