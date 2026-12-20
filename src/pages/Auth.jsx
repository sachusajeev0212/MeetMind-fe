import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useRole } from "../context/role";
import { apiRequest } from "../lib/api";

const PORTALS = {
  Admin: {
    key: "admin",
    icon: "🛡️",
    title: "Admin Portal",
    badge: "Organization Control",
    badgeCls: "bg-red-100 text-red-800 border-red-200",
    description:
      "Manage all users, roles, workspaces, meetings, tasks, AI/SMTP settings, and org-wide analytics.",
    canRegister: false,
    note: "Admin accounts are created via bootstrap or promoted by another Admin.",
    dashboard: "/admin",
    features: [
      "Promote or demote Admin, Manager, and Member roles",
      "Create workspaces and manage team access",
      "Full control over all meetings, summaries, and tasks",
      "Monitor Gemini AI, Whisper, and Gmail SMTP settings",
    ],
  },
  Manager: {
    key: "manager",
    icon: "📋",
    title: "Manager Portal",
    badge: "Host & Team Lead",
    badgeCls: "bg-amber-100 text-amber-900 border-amber-300",
    description:
      "Host meetings, upload recordings, review AI summaries, assign tasks to members, and send attendee emails.",
    canRegister: false,
    note: "Manager access is assigned by an Admin from the Admin Dashboard.",
    dashboard: "/manager",
    features: [
      "Schedule meetings and upload video, audio, .vtt, or .txt",
      "Review and edit Gemini AI summaries and decisions",
      "Assign, reassign, and track team task cards",
      "Approve and email personalized tasks to each attendee",
    ],
  },
  Member: {
    key: "member",
    icon: "👤",
    title: "Member Portal",
    badge: "Attendee Access",
    badgeCls: "bg-sky-100 text-sky-800 border-sky-200",
    description:
      "View summaries from meetings you attended and track or complete your assigned tasks.",
    canRegister: true,
    note: "New sign-ups start as Member accounts. An Admin can upgrade your role later.",
    dashboard: "/member",
    features: [
      "Read summaries, key points, and decisions from your meetings",
      "View only the tasks assigned to you",
      "Mark your tasks completed or reopen them anytime",
      "Manage your personal profile and notification preferences",
    ],
  },
};

function Auth() {
  const { role: roleParam } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useRole();
  const [mode, setMode] = useState("login");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const selectedRole = Object.keys(PORTALS).find(
    (role) => role.toLowerCase() === roleParam?.toLowerCase(),
  );
  const portal = selectedRole ? PORTALS[selectedRole] : null;
  const isRegistration = portal?.canRegister && mode === "register";

  const input =
    "w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-amber-500";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const body = {
      email: String(formData.get("email") || "").trim(),
      password: String(formData.get("password") || ""),
    };
    if (isRegistration) {
      body.name = String(formData.get("name") || "").trim();
    } else if (selectedRole) {
      body.expectedRole = selectedRole;
    }

    try {
      const session = await apiRequest(
        `/auth/${isRegistration ? "register" : "login"}`,
        { method: "POST", body },
      );
      signIn(session);
      const roleHome = `/${(session.user?.role || "Member").toLowerCase()}`;
      const returnPath = location.state?.from?.pathname;
      const safeReturn =
        returnPath && !returnPath.startsWith("/auth") && returnPath !== "/dashboard"
          ? `${returnPath}${location.state?.from?.search || ""}`
          : roleHome;
      navigate(safeReturn, { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Unable to sign in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 md:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-700">
          MeetMind AI Access
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900 md:text-4xl">
          {portal
            ? `${selectedRole} ${isRegistration ? "Sign Up" : "Login"}`
            : "Choose your login portal"}
        </h1>
        <p className="mx-auto mt-3 text-slate-600">
          {portal
            ? portal.description
            : "Each role has a dedicated login portal and dashboard verified by the backend."}
        </p>
      </div>

      {!portal ? (
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {Object.entries(PORTALS).map(([role, info]) => (
            <Link
              key={role}
              to={`/auth/${info.key}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:border-amber-400 hover:shadow-xl"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-3xl group-hover:bg-amber-100">
                    {info.icon}
                  </span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${info.badgeCls}`}>
                    {info.badge}
                  </span>
                </div>
                <h2 className="mt-5 font-serif text-2xl font-bold text-slate-900">
                  {info.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{info.description}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-500">
                  {info.features.slice(0, 3).map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <span className="mt-6 inline-flex items-center font-semibold text-slate-900 group-hover:text-amber-700">
                Continue to {role} login <span className="ml-1.5" aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mx-auto mt-8 grid max-w-4xl overflow-hidden rounded-2xl bg-white shadow-xl md:grid-cols-2">
          <div className="flex flex-col justify-between bg-slate-900 p-8 text-white md:p-10">
            <div>
              <span className="text-5xl" aria-hidden="true">{portal.icon}</span>
              <div className="mt-4">
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${portal.badgeCls}`}>
                  {portal.badge}
                </span>
              </div>
              <h2 className="mt-3 font-serif text-2xl font-bold">{portal.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">{portal.description}</p>
              <ul className="mt-5 space-y-2 text-sm text-slate-200">
                {portal.features.map((item) => (
                  <li key={item}>✓ {item}</li>
                ))}
              </ul>
            </div>
            <Link
              to="/auth"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className="mt-8 w-fit text-sm font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              ← Switch login portal
            </Link>
          </div>

          <div className="p-8 md:p-10">
            {portal.canRegister && (
              <div className="mb-6 flex rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode("login");
                  }}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                    !isRegistration ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode("register");
                  }}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
                    isRegistration ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Sign up
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegistration && (
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Full name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    placeholder="Your name"
                    className={input}
                    required
                  />
                </div>
              )}
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={input}
                  required
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={isRegistration ? "new-password" : "current-password"}
                  placeholder={isRegistration ? "At least 10 characters" : "Enter your password"}
                  className={input}
                  required
                  minLength={isRegistration ? 10 : undefined}
                  maxLength={128}
                />
              </div>
              {error && (
                <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-amber-500 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                {isSubmitting
                  ? "Please wait..."
                  : isRegistration
                    ? "Create Member account"
                    : `Sign in as ${selectedRole}`}
              </button>
            </form>

            <p className="mt-5 rounded-md bg-slate-50 p-3 text-xs leading-5 text-slate-600">
              {portal.note}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export default Auth;
