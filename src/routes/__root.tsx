import { Button } from "@/components/ui/button";
import { createRootRoute, Outlet, useRouter } from "@tanstack/react-router";
import { GlobalLoadingBar } from "@/components/layout/GlobalLoadingBar";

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

export const Route = createRootRoute({
  component: () => (
    <div className="min-h-screen text-white">
      <GlobalLoadingBar />
      <Outlet />
    </div>
  ),
  notFoundComponent: GlobalNotFound,
});
