import { useCallback, useEffect, useState } from "react";
import { RoleContext, ROLES } from "./role";
import { apiRequest, clearAuthSession, getAuthToken, saveAuthSession } from "../lib/api";

const ROLE_STORAGE_KEY = "meetmind-role";

function getStoredRole() {
  try {
    const storedRole = window.sessionStorage.getItem(ROLE_STORAGE_KEY);
    return ROLES.includes(storedRole) ? storedRole : "Member";
  } catch (error) {
    console.error("Unable to restore the saved role:", error);
    return "Member";
  }
}

export function RoleProvider({ children }) {
  const [role, setCurrentRole] = useState(getStoredRole);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAuthToken()));
  const [authReady, setAuthReady] = useState(() => !getAuthToken());

  useEffect(() => {
    if (!getAuthToken()) {
      return undefined;
    }
    let active = true;
    apiRequest("/auth/me")
      .then(({ user: currentUser }) => {
        if (!active) return;
        setUser(currentUser);
        setIsAuthenticated(true);
        if (ROLES.includes(currentUser.role)) {
          setCurrentRole(currentUser.role);
          try {
            window.sessionStorage.setItem(ROLE_STORAGE_KEY, currentUser.role);
          } catch (storageError) {
            console.error("Unable to refresh the saved role:", storageError);
          }
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          clearAuthSession();
          try {
            window.sessionStorage.removeItem(ROLE_STORAGE_KEY);
          } catch (storageError) {
            console.error("Unable to clear the expired role:", storageError);
          }
          setCurrentRole("Member");
          setUser(null);
          setIsAuthenticated(false);
        } else {
          console.error("Unable to refresh the authenticated user:", error);
        }
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setRole = useCallback((nextRole) => {
    if (!ROLES.includes(nextRole)) {
      throw new Error(`Unknown role: ${nextRole}`);
    }
    try {
      window.sessionStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch (error) {
      console.error("Unable to save the selected role:", error);
    }
    setCurrentRole(nextRole);
  }, []);

  const signIn = useCallback((session) => {
    saveAuthSession(session);
    setUser(session.user || null);
    setIsAuthenticated(true);
    setAuthReady(true);
    if (session.user?.role && ROLES.includes(session.user.role)) {
      try {
        window.sessionStorage.setItem(ROLE_STORAGE_KEY, session.user.role);
      } catch (error) {
        console.error("Unable to save the selected role:", error);
      }
      setCurrentRole(session.user.role);
    }
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser((current) => ({ ...(current || {}), ...(nextUser || {}) }));
  }, []);

  const signOut = useCallback(() => {
    clearAuthSession();
    try {
      window.sessionStorage.removeItem(ROLE_STORAGE_KEY);
    } catch (error) {
      console.error("Unable to clear the saved role:", error);
    }
    setCurrentRole("Member");
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  return (
    <RoleContext.Provider
      value={{ role, user, setRole, signIn, signOut, updateUser, isAuthenticated, authReady }}
    >
      {children}
    </RoleContext.Provider>
  );
}
