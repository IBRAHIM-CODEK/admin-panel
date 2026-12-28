// ---------------------------------------------------------------------
// Layout for every signed-in page: sidebar on the left, page on the right.
//
// beforeLoad runs before any page inside it opens and checks:
//   1. Is someone signed in?            If not -> Login page.
//   2. Are they an ACTIVE admin?        If not -> Access pending page.
// Then it loads the business's country, currency and time zone, which
// every page needs to show money and times.
// ---------------------------------------------------------------------
import { createFileRoute, Outlet, redirect, useLocation, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { store } from "@/store/store";
import { setReportPreset } from "@/store/slices/reportPeriodSlice";
import { setAdminProfile } from "@/store/slices/authSlice";
import { fetchMyAdminProfile } from "@/services/adminProfileService";
import { isRegionLoaded, setRegion } from "@/lib/region";
import { requireSession } from "@/lib/routeGuards";
import { fetchRentalSettings } from "@/services/rentalService";
import { useRefreshMyAccess } from "@/features/admins/useRefreshMyAccess";
import { NotificationBell } from "@/features/myWork/NotificationBell";
import { useRefreshMyWork } from "@/features/myWork/useRefreshMyWork";

export const Route = createFileRoute("/_main")({
  component: MainLayout,
  beforeLoad: async () => {
    // 1. Check for a session.
    const session = await requireSession();

    // 2. Load the admin profile once per user (not on every page change).
    const authState = store.getState().auth;
    let admin = authState.admin;
    const alreadyLoaded = authState.profileLoaded && admin !== null && admin.id === session.user.id;
    if (!alreadyLoaded) {
      const profile = await fetchMyAdminProfile(session.user.id);
      store.dispatch(setAdminProfile(profile));
      admin = profile.admin;
    }

    if (admin === null || admin.status !== "active") {
      throw redirect({ to: "/AccessPending" });
    }

    // 3. The business's region, once (see lib/region.ts).
    if (!isRegionLoaded()) {
      setRegion(await fetchRentalSettings());
      // "Last 30 days" ends today, which depends on the time zone.
      store.dispatch(setReportPreset("last_30_days"));
    }
  },
});

function MainLayout() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const router = useRouter();
  const isHomePage = pathname === "/Home";

  // Pick up role and temporary access changes while the panel is open.
  useRefreshMyAccess();

  // Keep the bell and the "my complaints" number up to date.
  useRefreshMyWork();

  return (
    <SidebarProvider>
      <AppSidebar />

      {/* min-w-0 lets wide tables scroll inside the page instead of stretching it */}
      <SidebarInset className="min-w-0">
        {/* Top bar: open/close the sidebar, go back, and the bell on the right */}
        <header data-print-hide className="flex h-14 items-center gap-2 px-4">
          <SidebarTrigger />
          {!isHomePage && (
            <Button variant="ghost" size="sm" onClick={() => router.history.back()}>
              <ArrowLeft data-icon="inline-start" />
              Back
            </Button>
          )}
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>

        {/* The current page */}
        <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 pb-10 md:px-8">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
