import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_main/Home")({
  component: Home,
});

function Home() {
  return (
    <div className="w-full h-screen flex items-center justify-center">
      <Button>Hello "/Home"!</Button>
    </div>
  );
}
