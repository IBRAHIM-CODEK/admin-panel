import { createFileRoute, redirect } from "@tanstack/react-router";
import { Spinner } from "@/components/ui/spinner";
import { getLoginErrorFromAddress } from "@/lib/loginErrors";
import { startAddress, supabase } from "@/utils/supabase";

// The starting address is only checked once. Later visits to "/" (for
// example after logging out) must not show an old error again.
let startAddressChecked = false;

export const Route = createFileRoute("/")({
  pendingComponent: PendingScreen,
  beforeLoad: async () => {
    // Coming back from "Login with Google" with a refusal (for example an
    // email the super admin never added)? Show why on the Login page.
    if (!startAddressChecked) {
      startAddressChecked = true;
      const loginError = getLoginErrorFromAddress(startAddress);
      if (loginError !== "") {
        throw redirect({ to: "/Login", search: { error: loginError }, replace: true });
      }
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    throw redirect({ to: session ? "/Home" : "/Login", replace: true });
  },
});

function PendingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <Spinner className="size-10" />
    </div>
  );
}
