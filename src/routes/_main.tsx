// ---------------------------------------------------------------------
// Layout for every signed-in page: sidebar on the left, page on the right.
//
// beforeLoad runs before any page inside it opens and checks:
//   1. Is someone signed in?            If not -> Login page.
//   2. Are they an ACTIVE admin?        If not -> Access pending page.
// ---------------------------------------------------------------------
import { createFileRoute, Outlet, redirect, useLocation, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { store } from "@/store/store";
import { setAdminProfile } from "@/store/slices/authSlice";
import { fetchMyAdminProfile } from "@/services/adminProfileService";
import { requireSession } from "@/lib/routeGuards";
import { useRefreshMyAccess } from "@/features/admins/useRefreshMyAccess";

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
  },
});

function MainLayout() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const router = useRouter();
  const isHomePage = pathname === "/Home";

  // Pick up role and temporary access changes while the panel is open.
  useRefreshMyAccess();

  return (
    <SidebarProvider>
      <AppSidebar />

      {/* min-w-0 lets wide tables scroll inside the page instead of stretching it */}
      <SidebarInset className="min-w-0">
        {/* Top bar: open/close the sidebar, and go back */}
        <header className="flex h-14 items-center gap-2 px-4">
          <SidebarTrigger />
          {!isHomePage && (
            <Button variant="ghost" size="sm" onClick={() => router.history.back()}>
              <ArrowLeft data-icon="inline-start" />
              Back
            </Button>
          )}
        </header>

        {/* The current page */}
        <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 pb-10 md:px-8">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
