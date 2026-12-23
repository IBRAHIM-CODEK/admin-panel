import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_main/Users/$userId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { userId } = Route.useParams();
  return <div className="w-screen h-screen">Hello user: {userId}</div>;
}
