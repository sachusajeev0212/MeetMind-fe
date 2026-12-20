import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useRole } from "../context/role";

const ROLE_BADGE_STYLES = {
  Admin: "border-red-200 bg-red-100 text-red-800",
  Manager: "border-amber-300 bg-amber-100 text-amber-900",
  Member: "border-sky-200 bg-sky-100 text-sky-800",
};

function Headers() {
  const { role, user, isAuthenticated, signOut } = useRole();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isPublicPage =
    pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/");

  const roleHome = `/${(role || "Member").toLowerCase()}`;

  const links = !isAuthenticated
    ? [
        { label: "Home", to: "/" },
        { label: "Admin Login", to: "/auth/admin" },
        { label: "Manager Login", to: "/auth/manager" },
        { label: "Member Login", to: "/auth/member" },
      ]
    : role === "Admin"
      ? [
          { label: "Admin Dashboard", to: "/admin" },
          { label: "Users", to: "/admin/users" },
          { label: "Workspaces", to: "/workspaces" },
          { label: "Meetings", to: "/meetings" },
          { label: "New Meeting", to: "/meetings/new" },
          { label: "Tasks", to: "/tasks" },
          { label: "Settings", to: "/settings" },
          { label: "Profile", to: "/profile" },
        ]
      : role === "Manager"
        ? [
            { label: "Manager Dashboard", to: "/manager" },
            { label: "Workspaces", to: "/workspaces" },
            { label: "Meetings", to: "/meetings" },
            { label: "New Meeting", to: "/meetings/new" },
            { label: "Tasks", to: "/tasks" },
            { label: "Profile", to: "/profile" },
          ]
        : [
            { label: "My Dashboard", to: "/member" },
            { label: "Meetings", to: "/meetings" },
            { label: "My Tasks", to: "/tasks" },
            { label: "Profile", to: "/profile" },
          ];

  return (
    <header className="sticky top-0 z-40 shadow-lg shadow-slate-900/10">
      <div className="border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
          <Link to={isAuthenticated ? roleHome : "/"} className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              className="h-10 w-10 rounded-xl shadow-md shadow-slate-900/20"
            />
            <div>
              <span className="block font-serif text-xl font-bold tracking-wide text-slate-900">
                MeetMind AI
              </span>
              <span className="hidden text-xs text-slate-500 sm:block">
                Free-first meeting summaries &amp; task follow-ups
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <div className="hidden items-center gap-2.5 sm:flex">
                <Link
                  to="/profile"
                  title="Edit profile & photo"
                  className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-900 text-xs font-bold text-amber-300"
                >
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    (user?.name || "U").charAt(0).toUpperCase()
                  )}
                </Link>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    ROLE_BADGE_STYLES[role] || ROLE_BADGE_STYLES.Member
                  }`}
                >
                  {role}
                </span>
                {user?.name && (
                  <span className="text-sm font-medium text-slate-700">{user.name}</span>
                )}
              </div>
            )}
            {isPublicPage && !isAuthenticated && (
              <Link
                to="/auth"
                className="rounded-full border-2 border-slate-800 px-5 py-1.5 text-sm font-semibold text-slate-800 transition hover:border-amber-500 hover:bg-amber-500 hover:text-slate-950"
              >
                Login Portals
              </Link>
            )}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  signOut();
                  navigate("/");
                }}
                className="rounded-full border-2 border-slate-800 px-4 py-1.5 text-sm font-semibold text-slate-800 transition hover:border-amber-500 hover:bg-amber-500 hover:text-slate-950"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </div>

      <nav className="border-t border-white/10 bg-slate-900">
        <ul className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2 px-4 py-2.5">
          {links.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === "/meetings" || item.to === "/" || item.to === "/admin"}
                className={({ isActive }) =>
                  `rounded-full px-4 py-1.5 text-sm font-semibold tracking-wide transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
                    isActive
                      ? "bg-amber-500 text-slate-950 shadow-md shadow-black/20"
                      : "text-white/90 hover:bg-white/10 hover:text-amber-300"
                  }`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export default Headers;
