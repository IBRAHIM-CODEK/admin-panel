// ---------------------------------------------------------------------
// Thin moving bar across the top of the window. It shows as soon as a
// link is clicked, and stays while the new page or any data is loading,
// so the user can see their click worked.
// ---------------------------------------------------------------------
import { useSyncExternalStore } from "react";
import { useRouterState } from "@tanstack/react-router";
import { getActiveRequestCount, subscribeToRequests } from "@/lib/requestTracker";
import "./GlobalLoadingBar.css";

export function GlobalLoadingBar() {
  // True while the router is switching to another page.
  const pageIsChanging = useRouterState({ select: (state) => state.status === "pending" });

  // How many Supabase requests are still running.
  const activeRequests = useSyncExternalStore(subscribeToRequests, getActiveRequestCount);

  let busy = false;
  if (pageIsChanging || activeRequests > 0) {
    busy = true;
  }

  let className = "global-loading-bar";
  if (busy) {
    className = className + " global-loading-bar--busy";
  }

  return (
    <div className={className} role="progressbar" aria-label="Loading" aria-hidden={!busy}>
      <div className="global-loading-bar__fill" />
    </div>
  );
}
