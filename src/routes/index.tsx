import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/")({
  loader: () => new Promise((resolve) => setTimeout(resolve, 3000)),
  pendingComponent: PendingScreen,
  component: RouteComponent,
});

function PendingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="size-10" />
    </div>
  );
}

function RouteComponent() {
  const navigate = useNavigate();

  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-2">
      <h1 className="text-2xl">Dashboard</h1>
      <Button onClick={() => navigate({ to: "/Home" })}>Home Page</Button>
      <Button onClick={() => navigate({ to: "/Users" })}>Users Page</Button>
    </div>
  );
}
