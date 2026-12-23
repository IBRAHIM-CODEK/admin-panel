import { createFileRoute, redirect } from "@tanstack/react-router";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/utils/supabase";

export const Route = createFileRoute("/")({
  pendingComponent: PendingScreen,
  beforeLoad: async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      throw redirect({ to: "/Login" });
    }

    throw redirect({ to: "/Home" });
  },
});

function PendingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="size-10" />
    </div>
  );
}
