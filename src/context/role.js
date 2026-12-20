import { createContext, useContext } from "react";

export const RoleContext = createContext(null);
export const ROLES = ["Admin", "Manager", "Member"];
export const ROLE_PAGE_ACCESS = {
  Admin: ["dashboard", "workspaces", "meetings", "tasks", "profile"],
  Manager: ["dashboard", "meetings", "tasks", "profile"],
  Member: ["dashboard", "workspaces", "meetings", "tasks", "profile"],
};

export function canAccessPage(role, page) {
  return ROLE_PAGE_ACCESS[role]?.includes(page) ?? false;
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within a RoleProvider.");
  }
  return context;
}
