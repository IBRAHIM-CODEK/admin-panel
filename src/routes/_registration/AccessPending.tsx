// ---------------------------------------------------------------------
// Shown to signed-in people who are not an active admin.
// Admins are invite-only, so there is nothing to request here:
//   * No admin row        -> "this account hasn't been added"
//   * Status 'pending'    -> "your access isn't active yet"
//   * Status 'suspended'  -> "your access was suspended"
// In every case the super admin is the one who can fix it.
// A customer who signs in here with their website login gets pointed
// back to the website instead.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { store } from "@/store/store";
import { clearSession, setAdminProfile } from "@/store/slices/authSlice";
import { fetchMyAdminProfile } from "@/services/adminProfileService";
import { requireSession } from "@/lib/routeGuards";
import { supabase } from "@/lib/supabaseClient";

export const Route = createFileRoute("/_registration/AccessPending")({
  component: AccessPendingPage,
  beforeLoad: async () => {
    const session = await requireSession();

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
  const [isCustomerLogin, setIsCustomerLogin] = useState(false);

  // Is this a customer's website login? (site_my_profile only answers
  // for customers, and null for everyone else.)
  useEffect(() => {
    if (admin !== null) {
      return;
    }
    let cancelled = false;
    async function checkCustomerLogin() {
      // An error just means "not a customer": nothing to show.
      const { data } = await supabase.rpc("site_my_profile");
      if (!cancelled && data !== null && data !== undefined) {
        setIsCustomerLogin(true);
      }
    }
    void checkCustomerLogin();
    return () => {
      cancelled = true;
    };
  }, [admin]);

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
  if (isCustomerLogin) {
    title = "This is a customer login";
    description =
      "This login is for the Flux website, where you can book cars and see your bookings. The admin panel is only for Flux staff.";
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
