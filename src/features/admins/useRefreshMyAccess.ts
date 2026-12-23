// ---------------------------------------------------------------------
// Keeps the signed-in admin's permissions up to date while the panel is
// open, so pages appear and disappear without a page reload:
//   - every few minutes (a role or temporary access may have changed)
//   - just after a piece of temporary access ends
// After loading, the route guards run again, so a page the admin can no
// longer open sends them to Home.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { fetchMyAdminProfile } from "@/services/adminProfileService";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setAdminProfile } from "@/store/slices/authSlice";

const FIVE_MINUTES_MS = 5 * 60 * 1000;
// Wait a moment past the end time, so the database agrees it has ended.
const AFTER_END_MS = 1000;

// How long to wait before the next reload.
function getWaitTime(endTimes: string[]): number {
  let wait = FIVE_MINUTES_MS;
  for (const endsAt of endTimes) {
    const timeLeft = dayjs(endsAt).diff(dayjs()) + AFTER_END_MS;
    if (timeLeft < wait) {
      wait = Math.max(timeLeft, AFTER_END_MS);
    }
  }
  return wait;
}

export function useRefreshMyAccess() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const admin = useAppSelector((state) => state.auth.admin);
  const temporaryAccess = useAppSelector((state) => state.auth.temporaryAccess);

  useEffect(() => {
    if (admin === null) {
      return;
    }
    const adminId = admin.id;

    const endTimes: string[] = [];
    for (const access of temporaryAccess) {
      endTimes.push(access.endsAt);
    }

    async function reloadMyAccess() {
      try {
        const profile = await fetchMyAdminProfile(adminId);
        dispatch(setAdminProfile(profile));
        await router.invalidate();
      } catch (error) {
        // A network blip: the next timer tries again.
        console.warn("Could not refresh permissions", error);
      }
    }

    // Saving the new profile changes `admin`, which runs this effect
    // again and starts the next timer.
    const timer = setTimeout(() => void reloadMyAccess(), getWaitTime(endTimes));
    return () => clearTimeout(timer);
  }, [admin, temporaryAccess, dispatch, router]);
}
