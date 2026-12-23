import { createRootRoute, Outlet } from "@tanstack/react-router";

export const Route = createRootRoute({
  component: () => (
    <div className="bg-gray-950 text-white">
      <Outlet />
    </div>
  ),
});
