// ---------------------------------------------------------------------
// The "/" address. It never shows a page of its own: it sends you to
// Home when you are signed in, or to Login when you are not.
// ---------------------------------------------------------------------
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Spinner } from "@/components/ui/spinner";
import { takeLoginErrorFromAppAddress } from "@/lib/loginErrors";
import { supabase } from "@/lib/supabaseClient";

export const Route = createFileRoute("/")({
  pendingComponent: LoadingScreen,
  beforeLoad: async () => {
    // Coming back from "Login with Google" with a refusal (for example an
    // email the super admin never added)? Show why on the Login page.
    const loginError = takeLoginErrorFromAppAddress();
    if (loginError !== "") {
      throw redirect({ to: "/Login", search: { error: loginError }, replace: true });
    }

    const { data } = await supabase.auth.getSession();
    if (data.session === null) {
      throw redirect({ to: "/Login", replace: true });
    }
    throw redirect({ to: "/Home", replace: true });
  },
});

function LoadingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="size-10" />
    </div>
  );
}
