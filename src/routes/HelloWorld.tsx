import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";

const HelloWorld = () => {
  return (
    <div className="w-screen h-screen flex items-center justify-center">
      <Button>HelloWorld!</Button>
    </div>
  );
};

export const Route = createFileRoute("/HelloWorld")({
  component: HelloWorld,
});
