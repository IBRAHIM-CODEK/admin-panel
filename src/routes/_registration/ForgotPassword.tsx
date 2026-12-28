// ---------------------------------------------------------------------
// "Forgot your password?": Supabase emails a link that opens the
// NewPassword page.
// The answer is the same whether or not the email has a login, so
// nobody can use this page to find out who is an admin.
// ---------------------------------------------------------------------
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/form/FormFields";
import { getPasswordErrorMessage } from "@/lib/passwordReset";
import { supabase } from "@/lib/supabaseClient";

// ?linkExpired=true: they came here from a reset link that no longer works.
interface ForgotPasswordSearch {
  linkExpired?: boolean;
}

export const Route = createFileRoute("/_registration/ForgotPassword")({
  component: ForgotPasswordPage,
  validateSearch: (search: Record<string, unknown>): ForgotPasswordSearch => {
    if (search.linkExpired === true) {
      return { linkExpired: true };
    }
    return {};
  },
});

interface ForgotPasswordValues {
  email: string;
}

const emailSchema = Yup.object({
  email: Yup.string().trim().email("Enter a valid email").required("Email is required"),
});

function ForgotPasswordPage() {
  const search = Route.useSearch();
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");

  async function handleSubmit(values: ForgotPasswordValues) {
    setSendError("");
    const { error } = await supabase.auth.resetPasswordForEmail(values.email.trim(), {
      redirectTo: `${window.location.origin}/NewPassword`,
    });
    if (error) {
      setSendError(getPasswordErrorMessage(error));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Check your email</CardTitle>
          <CardDescription>
            If that email has a login, we sent it a link to choose a new password. The link works
            once. Can't find it? Look in your spam folder, or ask the super admin for help.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to="/Login" className="text-sm underline underline-offset-4">
            Back to login
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Forgot your password?</CardTitle>
        <CardDescription>
          {search.linkExpired === true
            ? "That link has expired or was already used. Enter your email to get a new one."
            : "Enter your email and we'll send you a link to choose a new one."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Formik
          initialValues={{ email: "" }}
          validationSchema={emailSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <TextField
                name="email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="abc@example.com"
              />

              {sendError !== "" && (
                <p role="alert" className="text-sm text-destructive">
                  {sendError}
                </p>
              )}

              <Button type="submit" disabled={formik.isSubmitting}>
                {formik.isSubmitting ? "Sending..." : "Send the link"}
              </Button>
              <Link
                to="/Login"
                className="text-sm text-muted-foreground underline underline-offset-4"
              >
                Back to login
              </Link>
            </Form>
          )}
        </Formik>
      </CardContent>
    </Card>
  );
}
