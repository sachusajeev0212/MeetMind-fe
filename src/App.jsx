import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Headers from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import ManagerDashboard from "./pages/ManagerDashboard";
import MemberDashboard from "./pages/MemberDashboard";
import Workspaces from "./pages/Workspace";
import Meetings from "./pages/Meetings";
import NewMeeting from "./pages/NewMeeting";
import MeetingDetails from "./pages/MeetingDetails";
import Review from "./pages/Review";
import Send from "./pages/Send";
import Tasks from "./pages/Tasks";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import PNF from "./pages/PNF";
import { RoleProvider } from "./context/RoleContext";
import { useRole } from "./context/role";

function RoleHomeRedirect() {
  const { role } = useRole();
  return <Navigate to={`/${(role || "Member").toLowerCase()}`} replace />;
}

function RequireAuth({ children }) {
  const { isAuthenticated, authReady } = useRole();
  const location = useLocation();
  if (!authReady) {
    return (
      <div role="status" className="mx-auto max-w-xl px-6 py-20 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }
  return isAuthenticated
    ? children
    : <Navigate to="/auth" replace state={{ from: location }} />;
}

function RequireRoles({ allow, children }) {
  const { role } = useRole();
  if (!allow.includes(role)) {
    return <Navigate to={`/${(role || "Member").toLowerCase()}`} replace />;
  }
  return children;
}

function AppContent() {
  return (
    <div className="flex min-h-screen flex-col">
      <Headers />

      <main className="app-main flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/:role" element={<Auth />} />

          <Route path="/dashboard" element={<RequireAuth><RoleHomeRedirect /></RequireAuth>} />

          {/* Dedicated Role Dashboards */}
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin"]}>
                  <AdminDashboard />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin"]}>
                  <AdminUsers />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/manager"
            element={
              <RequireAuth>
                <RequireRoles allow={["Manager"]}>
                  <ManagerDashboard />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/member"
            element={
              <RequireAuth>
                <RequireRoles allow={["Member"]}>
                  <MemberDashboard />
                </RequireRoles>
              </RequireAuth>
            }
          />

          {/* Admin & Manager Management Routes */}
          <Route
            path="/workspaces"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin", "Manager"]}>
                  <Workspaces />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/meetings/new"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin", "Manager"]}>
                  <NewMeeting />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/meetings/:id/review"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin", "Manager"]}>
                  <Review />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/meetings/:id/send"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin", "Manager"]}>
                  <Send />
                </RequireRoles>
              </RequireAuth>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireAuth>
                <RequireRoles allow={["Admin"]}>
                  <Settings />
                </RequireRoles>
              </RequireAuth>
            }
          />

          {/* Shared Authenticated Routes (UI adapts by role) */}
          <Route path="/meetings" element={<RequireAuth><Meetings /></RequireAuth>} />
          <Route path="/meetings/details" element={<RequireAuth><MeetingDetails /></RequireAuth>} />
          <Route path="/meetings/:id" element={<RequireAuth><MeetingDetails /></RequireAuth>} />
          <Route path="/tasks" element={<RequireAuth><Tasks /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />

          <Route path="*" element={<PNF />} />
        </Routes>
      </main>

      <Footer />
    </div>
  );
}

function App() {
  return (
    <RoleProvider>
      <AppContent />
    </RoleProvider>
  );
}

export default App;
