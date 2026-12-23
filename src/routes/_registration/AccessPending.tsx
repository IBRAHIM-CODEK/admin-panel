// ---------------------------------------------------------------------
// Shown to signed-in people who are not (yet) an active admin.
//   * No admin row yet   -> form to request access
//   * Status 'pending'   -> "waiting for approval"
//   * Status 'suspended' -> "your access was suspended"
// ---------------------------------------------------------------------
import { useState } from "react";
import { createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/form/FormFields";
import { useAppDispatch, useAppSelector } from "@/Redux/hooks";
import { store } from "@/Redux/store";
import { clearSession, setAdminProfile, setSession } from "@/Redux/slices/authSlice";
import { fetchMyAdminProfile, requestAdminAccess } from "@/services/adminProfileService";
import { getErrorMessage } from "@/lib/errors";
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

    // Always reload here, so an admin who was just approved can continue.
    const profile = await fetchMyAdminProfile(session.user.id);
    store.dispatch(setAdminProfile(profile));
    if (profile.admin !== null && profile.admin.status === "active") {
      throw redirect({ to: "/Home" });
    }
  },
});

const requestSchema = Yup.object({
  full_name: Yup.string().trim().min(2, "Name is too short").max(120).required("Enter your name"),
});

function AccessPendingPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const admin = useAppSelector((state) => state.auth.admin);
  const [checking, setChecking] = useState(false);

  async function handleSignOut() {
    await supabase.auth.signOut({ scope: "local" });
    dispatch(clearSession());
    await navigate({ to: "/Login", replace: true });
  }

  // Re-check the status (e.g. after another admin approved you).
  async function handleCheckAgain() {
    setChecking(true);
    // invalidate() runs beforeLoad again, which goes to Home if approved.
    await router.invalidate();
    setChecking(false);
  }

  async function handleRequest(values: { full_name: string }) {
    if (user === null || user.email === undefined) {
      toast.error("Your session has expired. Please sign in again.");
      return;
    }
    try {
      await requestAdminAccess(user.id, user.email, values.full_name.trim());
      const profile = await fetchMyAdminProfile(user.id);
      dispatch(setAdminProfile(profile));
      toast.success("Request sent. An admin will review it.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Pick the text to show for each situation.
  let title = "Request admin access";
  let description = "Your account is not an admin yet. Send a request and an admin will review it.";
  if (admin !== null && admin.status === "pending") {
    title = "Waiting for approval";
    description = "Your request was sent. You can sign in once an admin approves it.";
  }
  if (admin !== null && admin.status === "suspended") {
    title = "Access suspended";
    description = "Your admin access was suspended. Contact another admin if this is a mistake.";
  }

  let defaultName = "";
  if (user !== null && typeof user.user_metadata.full_name === "string") {
    defaultName = user.user_metadata.full_name;
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {admin === null && (
          <Formik
            initialValues={{ full_name: defaultName }}
            validationSchema={requestSchema}
            onSubmit={handleRequest}
          >
            {(formik) => (
              <Form className="flex flex-col gap-4" noValidate>
                <TextField name="full_name" label="Your name" />
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Sending..." : "Request access"}
                </Button>
              </Form>
            )}
          </Formik>
        )}

        {admin !== null && admin.status === "pending" && (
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
