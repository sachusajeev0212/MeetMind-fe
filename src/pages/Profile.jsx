import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

const field =
  "w-full rounded-md border border-slate-300 px-4 py-2.5 outline-none focus:border-slate-900";

const notificationOptions = [
  ["meetingSummaries", "Meeting summary notification preference"],
  ["taskDeadlines", "Task deadline reminder preference"],
  ["workspaceInvites", "Workspace invitation notification preference"],
];

function Profile() {
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    jobTitle: "",
    phone: "",
    notifications: {
      meetingSummaries: true,
      taskDeadlines: true,
      workspaceInvites: true,
    },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await apiRequest("/auth/me");
        if (active) {
          setProfile({
            name: result.user.name || "",
            email: result.user.email || "",
            jobTitle: result.user.jobTitle || "",
            phone: result.user.phone || "",
            notifications: {
              meetingSummaries: result.user.notifications?.meetingSummaries ?? true,
              taskDeadlines: result.user.notifications?.taskDeadlines ?? true,
              workspaceInvites: result.user.notifications?.workspaceInvites ?? true,
            },
          });
        }
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load your profile.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const result = await apiRequest("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name,
          jobTitle: profile.jobTitle,
          phone: profile.phone,
          notifications: profile.notifications,
        }),
      });
      setProfile((current) => ({ ...current, ...result.user }));
      setMessage("Profile saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="font-serif text-3xl font-bold">My Profile</h1>

      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}

      <form onSubmit={saveProfile} className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-6 text-center shadow">
          <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-slate-900 font-serif text-5xl text-amber-400">
            {profile.name ? profile.name.charAt(0).toUpperCase() : "👤"}
          </div>
          <h2 className="mt-4 font-serif text-xl font-bold">{profile.name || "Profile"}</h2>
          <p className="text-slate-500">{profile.email}</p>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-serif text-xl font-bold">Edit Details</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-semibold">
                Full name
                <input
                  type="text"
                  value={profile.name}
                  onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
                  className={`${field} mt-1 font-normal`}
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={loading}
                />
              </label>
              <label className="text-sm font-semibold">
                Email
                <input
                  type="email"
                  value={profile.email}
                  className={`${field} mt-1 bg-slate-50 font-normal`}
                  disabled
                />
              </label>
              <label className="text-sm font-semibold">
                Job title
                <input
                  type="text"
                  value={profile.jobTitle}
                  onChange={(event) => setProfile((current) => ({ ...current, jobTitle: event.target.value }))}
                  className={`${field} mt-1 font-normal`}
                  maxLength={100}
                  disabled={loading}
                />
              </label>
              <label className="text-sm font-semibold">
                Phone number
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))}
                  className={`${field} mt-1 font-normal`}
                  maxLength={40}
                  disabled={loading}
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-serif text-xl font-bold">Notifications</h2>
            <p className="mt-2 text-sm text-slate-500">
              Preferences are saved to your profile. Attendee summary emails are sent via Gmail SMTP configured in Settings.
            </p>
            <div className="mt-4 space-y-3">
              {notificationOptions.map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(profile.notifications[key])}
                    onChange={(event) => setProfile((current) => ({
                      ...current,
                      notifications: {
                        ...current.notifications,
                        [key]: event.target.checked,
                      },
                    }))}
                    className="h-5 w-5 accent-amber-500"
                    disabled={loading}
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || saving}
            className="w-full rounded-md bg-amber-500 py-3 font-semibold text-slate-900 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Profile;
