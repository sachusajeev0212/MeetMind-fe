import { useEffect, useRef, useState } from "react";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const AVATAR_SIZE = 256;

function resizeImageToAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file is not a valid image."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = AVATAR_SIZE;
        canvas.height = AVATAR_SIZE;
        const ctx = canvas.getContext("2d");
        // Center-crop to a crisp square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const field =
  "w-full rounded-md border border-slate-300 px-4 py-2.5 outline-none focus:border-slate-900";

const notificationOptions = [
  ["meetingSummaries", "Meeting summary notification preference"],
  ["taskDeadlines", "Task deadline reminder preference"],
  ["workspaceInvites", "Workspace invitation notification preference"],
];

function Profile() {
  const { updateUser } = useRole();
  const fileInputRef = useRef(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    jobTitle: "",
    phone: "",
    avatar: "",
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
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwMessage, setPwMessage] = useState("");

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
            avatar: result.user.avatar || "",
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
      updateUser(result.user);
      setMessage("Profile saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(event) {
    event.preventDefault();
    setPwError("");
    setPwMessage("");

    if (newPassword.length < 10) {
      setPwError("New password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }

    setPwSaving(true);
    try {
      const result = await apiRequest("/auth/password", {
        method: "PATCH",
        body: { currentPassword, newPassword },
      });
      setPwMessage(result.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setPwError(requestError.message || "Unable to update password.");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    setError("");
    setMessage("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Please select a PNG, JPG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError("Please choose an image smaller than 10 MB.");
      return;
    }

    setAvatarSaving(true);
    try {
      const dataUrl = await resizeImageToAvatar(file);
      const result = await apiRequest("/auth/me", {
        method: "PATCH",
        body: { avatar: dataUrl },
      });
      setProfile((current) => ({ ...current, avatar: result.user.avatar || "" }));
      updateUser(result.user);
      setMessage("Profile photo updated.");
    } catch (uploadError) {
      setError(uploadError.message || "Unable to upload profile photo.");
    } finally {
      setAvatarSaving(false);
    }
  }

  async function handleRemoveAvatar() {
    setError("");
    setMessage("");
    setAvatarSaving(true);
    try {
      const result = await apiRequest("/auth/me", {
        method: "PATCH",
        body: { avatar: "" },
      });
      setProfile((current) => ({ ...current, avatar: "" }));
      updateUser(result.user);
      setMessage("Profile photo removed.");
    } catch (removeError) {
      setError(removeError.message || "Unable to remove profile photo.");
    } finally {
      setAvatarSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="font-serif text-3xl font-bold">My Profile</h1>

      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}

      <form onSubmit={saveProfile} className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-white p-6 text-center shadow">
          <div className="mx-auto flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-slate-100 bg-slate-900 font-serif text-5xl text-amber-400 shadow-inner">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={`${profile.name || "User"} profile`}
                className="h-full w-full object-cover"
              />
            ) : profile.name ? (
              profile.name.charAt(0).toUpperCase()
            ) : (
              "👤"
            )}
          </div>
          <h2 className="mt-4 font-serif text-xl font-bold">{profile.name || "Profile"}</h2>
          <p className="text-sm text-slate-500">{profile.email}</p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleAvatarChange}
            className="hidden"
          />
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              disabled={loading || avatarSaving}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {avatarSaving
                ? "Uploading..."
                : profile.avatar
                  ? "Change photo"
                  : "Upload photo"}
            </button>
            {profile.avatar && (
              <button
                type="button"
                disabled={loading || avatarSaving}
                onClick={handleRemoveAvatar}
                className="rounded-md border border-slate-300 px-4 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                Remove photo
              </button>
            )}
          </div>
          <p className="mt-3 text-[11px] text-slate-400">
            PNG, JPG, WebP, or GIF. Auto-cropped to a 256×256 square.
          </p>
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

      {/* Change Password Section */}
      <form
        onSubmit={handlePasswordChange}
        className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow lg:ml-[calc(33.333%+0.75rem)]"
      >
        <h2 className="font-serif text-xl font-bold text-slate-900">Change Password</h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter your current password and choose a new password (at least 10 characters).
        </p>

        {pwError && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {pwError}
          </p>
        )}
        {pwMessage && (
          <p role="status" className="mt-4 rounded-md bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {pwMessage}
          </p>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold">
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className={`${field} mt-1 font-normal`}
              required
            />
          </label>
          <label className="text-sm font-semibold">
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className={`${field} mt-1 font-normal`}
              required
            />
          </label>
          <label className="text-sm font-semibold">
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={`${field} mt-1 font-normal`}
              required
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={pwSaving}
          className="mt-5 rounded-md bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {pwSaving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}

export default Profile;
