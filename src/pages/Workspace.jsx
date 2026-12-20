import { useEffect, useMemo, useState } from "react";
import Modal from "../components/Modal";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const field =
  "w-full rounded-md border border-slate-300 px-4 py-2.5 outline-none focus:border-slate-900";

function Workspaces() {
  const { role } = useRole();
  const isAdmin = role === "Admin";
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadWorkspaces() {
    setError("");
    try {
      const result = await apiRequest("/workspaces");
      setWorkspaces(result.workspaces);
      setSelectedId((current) =>
        result.workspaces.some((workspace) => workspace.id === current)
          ? current
          : result.workspaces[0]?.id || "",
      );
    } catch (requestError) {
      setError(requestError.message || "Unable to load workspaces.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/workspaces");
        if (!active) return;
        setWorkspaces(result.workspaces);
        setSelectedId(result.workspaces[0]?.id || "");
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
  }, []);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === selectedId),
    [selectedId, workspaces],
  );

  async function createWorkspace(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest("/workspaces", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          description: formData.get("description"),
        }),
      });
      setShowCreate(false);
      await loadWorkspaces();
      setSelectedId(result.workspace.id);
    } catch (requestError) {
      setError(requestError.message || "Unable to create the workspace.");
    } finally {
      setSubmitting(false);
    }
  }

  async function inviteMember(event) {
    event.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      await apiRequest(`/workspaces/${selectedId}/members`, {
        method: "POST",
        body: JSON.stringify({
          email: formData.get("email"),
          role: formData.get("role"),
        }),
      });
      setShowInvite(false);
      await loadWorkspaces();
    } catch (requestError) {
      setError(requestError.message || "Unable to add this member.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold">
            {isAdmin ? "Teams & Workspaces" : "Workspace Directory"}
          </h1>
          <p className="mt-1 text-slate-500">
            {isAdmin
              ? "Create workspaces and manage team members."
              : "View the workspaces and teams you belong to."}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="rounded-md bg-amber-500 px-5 py-3 font-semibold text-slate-900 hover:bg-amber-400"
          >
            + Create Workspace
          </button>
        )}
      </div>

      {error && <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p role="status" className="mt-8 rounded-xl bg-white p-10 text-center text-slate-500 shadow">
          Loading workspaces...
        </p>
      ) : workspaces.length ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {workspaces.map((workspace) => (
              <button
                type="button"
                key={workspace.id}
                onClick={() => setSelectedId(workspace.id)}
                className={`w-full rounded-xl border p-5 text-left shadow-sm ${
                  selectedId === workspace.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white hover:border-amber-400"
                }`}
              >
                <span className="block font-serif text-lg font-bold">{workspace.name}</span>
                <span className={`mt-1 block text-sm ${
                  selectedId === workspace.id ? "text-slate-300" : "text-slate-500"
                }`}>
                  {workspace.members?.length || 0} members
                </span>
              </button>
            ))}
          </div>

          <section className="rounded-xl bg-white p-6 shadow lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-bold">{selectedWorkspace?.name}</h2>
                {selectedWorkspace?.description && (
                  <p className="mt-1 text-slate-600">{selectedWorkspace.description}</p>
                )}
              </div>
              {isAdmin && selectedWorkspace && (
                <button
                  type="button"
                  onClick={() => setShowInvite(true)}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  + Add Member
                </button>
              )}
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Email</th>
                    <th className="px-3 py-3">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedWorkspace?.members || []).map((member) => (
                    <tr key={member.user.id} className="border-b border-slate-100">
                      <td className="px-3 py-3 font-medium">{member.user.name}</td>
                      <td className="px-3 py-3 text-slate-600">{member.user.email}</td>
                      <td className="px-3 py-3 text-slate-600">{member.role}</td>
                    </tr>
                  ))}
                  {!selectedWorkspace?.members?.length && (
                    <tr>
                      <td colSpan="3" className="px-3 py-8 text-center text-slate-500">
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
        <div className="mt-8 rounded-xl bg-white p-10 text-center shadow">
          <h2 className="font-serif text-xl font-bold">
            {isAdmin ? "No workspaces yet" : "No workspace access yet"}
          </h2>
          <p className="mt-2 text-slate-500">
            {isAdmin
              ? "Create a workspace to organize your meetings and members."
              : "An administrator needs to add you to a workspace."}
          </p>
        </div>
      )}

      <Modal open={showCreate} title="Create Workspace" onClose={() => setShowCreate(false)}>
        <form className="space-y-4" onSubmit={createWorkspace}>
          <input name="name" className={field} placeholder="Workspace name" required maxLength={120} />
          <textarea name="description" rows="3" className={field} placeholder="Description (optional)" maxLength={1000} />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-amber-500 py-3 font-semibold text-slate-900 hover:bg-amber-400 disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create Workspace"}
          </button>
        </form>
      </Modal>

      <Modal open={showInvite} title="Add Workspace Member" onClose={() => setShowInvite(false)}>
        <form className="space-y-4" onSubmit={inviteMember}>
          <label htmlFor="member-email" className="block text-sm font-semibold">Account email</label>
          <input id="member-email" name="email" type="email" className={field} required />
          <label htmlFor="member-role" className="block text-sm font-semibold">Workspace role</label>
          <select id="member-role" name="role" className={field} defaultValue="Member">
            <option value="Member">Member</option>
            <option value="Manager">Manager</option>
          </select>
          <p className="text-xs text-slate-500">
            The person must create an account before you can add them.
          </p>
          <button
            type="submit"
            disabled={submitting || !selectedId}
            className="w-full rounded-md bg-slate-900 py-3 font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {submitting ? "Adding..." : "Add Member"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default Workspaces;
