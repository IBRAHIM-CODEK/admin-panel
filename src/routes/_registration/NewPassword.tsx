// ---------------------------------------------------------------------
// The link in the "reset your password" email opens this page, already
// signed in. The admin chooses a new password here, which also signs
// them out everywhere else.
// ---------------------------------------------------------------------
import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Form, Formik } from "formik";
import { toast } from "sonner";
import * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/form/FormFields";
import {
  getPasswordErrorMessage,
  signedInWithEmailLink,
  takeResetLinkFromAppAddress,
} from "@/lib/passwordReset";
import { supabase } from "@/lib/supabaseClient";

export const Route = createFileRoute("/_registration/NewPassword")({
  component: NewPasswordPage,
  beforeLoad: async () => {
    // An old link must not open this page, even if someone is still
    // signed in on this browser.
    if (takeResetLinkFromAppAddress() === "expired") {
      throw redirect({ to: "/ForgotPassword", search: { linkExpired: true }, replace: true });
    }

    const { data } = await supabase.auth.getSession();
    if (data.session === null) {
      throw redirect({ to: "/ForgotPassword", replace: true });
    }

    // Someone who logged in the normal way didn't come from the email.
    // This keeps a passer-by at an unlocked computer from using this page.
    if (!(await signedInWithEmailLink())) {
      throw redirect({ to: "/Home", replace: true });
    }
  },
});

// Keep in step with MIN_PASSWORD_LENGTH in AddAdminDialog.tsx
// and minimum_password_length in supabase/config.jsonc.
const MIN_PASSWORD_LENGTH = 8;

interface NewPasswordValues {
  password: string;
  repeatPassword: string;
}

const passwordSchema = Yup.object({
  password: Yup.string()
    .min(MIN_PASSWORD_LENGTH, "That's too short")
    .required("Enter a new password"),
  repeatPassword: Yup.string()
    .oneOf([Yup.ref("password")], "The passwords don't match")
    .required("Enter the new password again"),
});

function NewPasswordPage() {
  const navigate = useNavigate();
  const [saveError, setSaveError] = useState("");

  async function handleSubmit(values: NewPasswordValues) {
    setSaveError("");
    const { error } = await supabase.auth.updateUser({ password: values.password });
    if (error) {
      setSaveError(getPasswordErrorMessage(error));
      return;
    }

    // Whoever knew the old password may still be logged in somewhere.
    const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
    if (signOutError) {
      toast.warning("Your new password is saved, but other devices may still be logged in.");
    } else {
      toast.success("Your new password is saved. Other devices were logged out.");
    }
    await navigate({ to: "/Home", replace: true });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Choose a new password</CardTitle>
        <CardDescription>Saving it logs you out on your other devices.</CardDescription>
      </CardHeader>
      <CardContent>
        <Formik
          initialValues={{ password: "", repeatPassword: "" }}
          validationSchema={passwordSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <TextField
                name="password"
                label="New password"
                type="password"
                autoComplete="new-password"
                description={`At least ${MIN_PASSWORD_LENGTH} characters.`}
              />
              <TextField
                name="repeatPassword"
                label="New password again"
                type="password"
                autoComplete="new-password"
              />

              {saveError !== "" && (
                <p role="alert" className="text-sm text-destructive">
                  {saveError}
                </p>
              )}

              <Button type="submit" disabled={formik.isSubmitting}>
                {formik.isSubmitting ? "Saving..." : "Save password"}
              </Button>
            </Form>
          )}
        </Formik>
      </CardContent>
    </Card>
  );
}
