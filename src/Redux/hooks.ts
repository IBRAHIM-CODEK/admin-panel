// ---------------------------------------------------------------------
// Typed versions of useDispatch and useSelector.
// Use these in components instead of the plain react-redux hooks so
// TypeScript knows the shape of the store.
// ---------------------------------------------------------------------
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "./store";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

// Returns true when the signed-in admin's role has this permission.
// Example: const canEdit = useHasPermission("users.write");
export function useHasPermission(permissionKey: string): boolean {
  const permissions = useAppSelector((state) => state.auth.permissions);
  return permissions.includes(permissionKey);
}
