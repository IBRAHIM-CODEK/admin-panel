// ---------------------------------------------------------------------
// The outermost layout: wraps every page in the app. It adds the loading
// bar, and the page shown for an address that doesn't exist.
// ---------------------------------------------------------------------
import { createRootRoute, Outlet, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GlobalLoadingBar } from "@/components/layout/GlobalLoadingBar";

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: GlobalNotFound,
});

function RootLayout() {
  return (
    <div className="min-h-screen text-white">
      <GlobalLoadingBar />
      <Outlet />
    </div>
  );
}

function GlobalNotFound() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-2xl font-bold">OOPS! Route Not Found</h1>
      <Button size="lg" onClick={() => router.history.back()}>
        Go Back
      </Button>
    </div>
  );
}
