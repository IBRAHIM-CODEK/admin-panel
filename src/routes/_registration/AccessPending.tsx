// ---------------------------------------------------------------------
// Shown to signed-in people who are not an active admin.
// Admins are invite-only, so there is nothing to request here:
//   * No admin row        -> "this account hasn't been added"
//   * Status 'pending'    -> "your access isn't active yet"
//   * Status 'suspended'  -> "your access was suspended"
// In every case the super admin is the one who can fix it.
// ---------------------------------------------------------------------
import { useState } from "react";
import { createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppDispatch, useAppSelector } from "@/Redux/hooks";
import { store } from "@/Redux/store";
import { clearSession, setAdminProfile, setSession } from "@/Redux/slices/authSlice";
import { fetchMyAdminProfile } from "@/services/adminProfileService";
import { supabase } from "@/utils/supabase";

export const Route = createFileRoute("/_registration/AccessPending")({
  component: AccessPendingPage,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (session === null) {
      throw redirect({ to: "/Login" });
    }
    store.dispatch(setSession(session));

    // Always reload here, so an admin who was just activated can continue.
    const profile = await fetchMyAdminProfile(session.user.id);
    store.dispatch(setAdminProfile(profile));
    if (profile.admin !== null && profile.admin.status === "active") {
      throw redirect({ to: "/Home" });
    }
  },
});

function AccessPendingPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const admin = useAppSelector((state) => state.auth.admin);
  const [checking, setChecking] = useState(false);

  async function handleSignOut() {
    await supabase.auth.signOut({ scope: "local" });
    dispatch(clearSession());
    await navigate({ to: "/Login", replace: true });
  }

  // Check again (for example after the super admin activated you).
  async function handleCheckAgain() {
    setChecking(true);
    // invalidate() runs beforeLoad again, which goes to Home if active.
    await router.invalidate();
    setChecking(false);
  }

  // Pick the text to show for each situation.
  let title = "No admin access";
  let description =
    "This account hasn't been added as an admin. Ask the super admin to add you, then sign in again.";
  if (admin !== null && admin.status === "pending") {
    title = "Access not active yet";
    description = "Your admin account isn't active yet. Ask the super admin to activate it.";
  }
  if (admin !== null && admin.status === "suspended") {
    title = "Access suspended";
    description = "Your admin access was suspended. Contact the super admin if this is a mistake.";
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {admin !== null && (
          <Button variant="outline" disabled={checking} onClick={handleCheckAgain}>
            {checking ? "Checking..." : "Check again"}
          </Button>
        )}
        <Button variant="ghost" onClick={handleSignOut}>
          Sign out
        </Button>
      </CardContent>
    </Card>
  );
}
