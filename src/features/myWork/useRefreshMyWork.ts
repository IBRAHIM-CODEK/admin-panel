// ---------------------------------------------------------------------
// Keeps the bell and the "my complaints" number up to date:
//   - when the panel opens
//   - every minute
//   - when the admin comes back to the browser tab
//
// useReloadMyWork() gives pages a function to refresh them straight
// away, for example after assigning a complaint.
// ---------------------------------------------------------------------
import { useCallback, useEffect } from "react";
import { useAppDispatch, useAppSelector, useHasPermission } from "@/store/hooks";
import { loadMyWork } from "@/store/slices/myWorkSlice";

const ONE_MINUTE_MS = 60 * 1000;

// Returns a function that reloads the numbers now.
export function useReloadMyWork(): () => void {
  const dispatch = useAppDispatch();
  const admin = useAppSelector((state) => state.auth.admin);
  const canSeeComplaints = useHasPermission("complaints.read");

  return useCallback(() => {
    if (admin === null) {
      return;
    }
    void dispatch(loadMyWork({ myAdminId: admin.id, canSeeComplaints: canSeeComplaints }));
  }, [dispatch, admin, canSeeComplaints]);
}

// Used once, in the main layout (src/routes/_main.tsx).
export function useRefreshMyWork() {
  const reloadMyWork = useReloadMyWork();

  useEffect(() => {
    reloadMyWork();

    const timer = setInterval(reloadMyWork, ONE_MINUTE_MS);

    // Coming back to the tab after a while: show fresh numbers at once.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        reloadMyWork();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [reloadMyWork]);
}
