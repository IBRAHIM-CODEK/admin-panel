import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_main/Users/")({
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = useNavigate();

  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Button onClick={() => navigate({ to: "/Users/$userId", params: { userId: "1" } })}>
        Go to the user details page!
      </Button>
    </div>
  );
}
