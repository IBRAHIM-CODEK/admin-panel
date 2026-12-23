import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_registration")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="w-screen h-screen flex items-center justify-center">
      <Outlet></Outlet>
    </div>
  );
}
