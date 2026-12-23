// ---------------------------------------------------------------------
// Thin moving bar across the top of the window. It shows as soon as a
// link is clicked, and stays while the new page or any data is loading,
// so the user can see their click worked.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { listenToRunningRequests, stopListeningToRunningRequests } from "@/lib/runningRequests";
import "./GlobalLoadingBar.css";

export function GlobalLoadingBar() {
  // True while the router is switching to another page.
  const pageIsChanging = useRouterState({ select: (state) => state.status === "pending" });

  // How many Supabase requests are still running (see src/lib/runningRequests.ts).
  const [runningRequestCount, setRunningRequestCount] = useState(0);

  useEffect(() => {
    listenToRunningRequests(setRunningRequestCount);
    // Stop listening when the bar is removed from the page.
    return () => {
      stopListeningToRunningRequests(setRunningRequestCount);
    };
  }, []);

  let isBusy = false;
  if (pageIsChanging || runningRequestCount > 0) {
    isBusy = true;
  }

  let className = "global-loading-bar";
  if (isBusy) {
    className = className + " global-loading-bar--busy";
  }

  return (
    <div className={className} role="progressbar" aria-label="Loading" aria-hidden={!isBusy}>
      <div className="global-loading-bar__fill" />
    </div>
  );
}
