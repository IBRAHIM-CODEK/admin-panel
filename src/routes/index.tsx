import { createFileRoute, redirect } from "@tanstack/react-router";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/")({
  pendingComponent: PendingScreen,
  beforeLoad: () => {
    //   const token = localStorage.getItem("TOEKN");
    //   if (!token) {
    //     throw redirect({ to: "/Login" });
    //   } else {
    throw redirect({ to: "/Home" });
    //   }
  },
});

function PendingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="size-10" />
    </div>
  );
}
