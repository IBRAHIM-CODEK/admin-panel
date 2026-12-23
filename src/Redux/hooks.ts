// ---------------------------------------------------------------------
// Typed versions of useDispatch and useSelector.
// Use these in components instead of the plain react-redux hooks so
// TypeScript knows the shape of the store.
// ---------------------------------------------------------------------
import { useDispatch, useSelector } from "react-redux";
import type { PermissionKey } from "@/config/permissions";
import type { AppDispatch, RootState } from "./store";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

// Returns true when the signed-in admin's role has this permission.
// Example: const canEdit = useHasPermission("users.write");
// The keys come from src/config/permissions.ts, so a typo is a type error.
export function useHasPermission(permissionKey: PermissionKey): boolean {
  const permissions = useAppSelector((state) => state.auth.permissions);
  return permissions.includes(permissionKey);
}

// Returns true when the signed-in admin has the built-in super_admin
// role. Only the super admin can approve, edit and remove other admins
// and change roles on the Access control page.
// This only hides buttons and pages; the database checks it again.
export function useIsSuperAdmin(): boolean {
  const roleName = useAppSelector((state) => state.auth.roleName);
  return roleName === "super_admin";
}
