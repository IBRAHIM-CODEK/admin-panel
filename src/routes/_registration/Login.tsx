// ---------------------------------------------------------------------
// Login page: email + password, or Google. Admins are invite-only, so
// there is no sign-up; the super admin adds new admins.
// ---------------------------------------------------------------------
import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/form/FormFields";
import { GoogleIcon } from "@/components/shared/GoogleIcon";
import { LOGIN_ERROR_MESSAGES, readLoginErrorCode } from "@/lib/loginErrors";
import type { LoginErrorCode } from "@/lib/loginErrors";
import { supabase } from "@/lib/supabaseClient";

// ?error=not_invited (for example) explains why a login was refused.
interface LoginSearch {
  error?: LoginErrorCode;
}

export const Route = createFileRoute("/_registration/Login")({
  component: LoginPage,
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    const code = readLoginErrorCode(search.error);
    if (code === undefined) {
      return {};
    }
    return { error: code };
  },
});

interface LoginValues {
  email: string;
  password: string;
}

const loginSchema = Yup.object({
  email: Yup.string().trim().email("Enter a valid email").required("Email is required"),
  password: Yup.string().required("Password is required"),
});

function LoginPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();

  // Start with the reason a Google login was refused, if there is one.
  let firstLoginError = "";
  if (search.error !== undefined) {
    firstLoginError = LOGIN_ERROR_MESSAGES[search.error];
  }
  const [loginError, setLoginError] = useState(firstLoginError);

  async function handleSubmit(values: LoginValues) {
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email.trim(),
      password: values.password,
    });
    if (error) {
      setLoginError(error.message);
      return;
    }
    await navigate({ to: "/Home" });
  }

  async function handleGoogleLogin() {
    setLoginError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setLoginError(error.message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Login</CardTitle>
      </CardHeader>
      <CardContent>
        <Formik
          initialValues={{ email: "", password: "" }}
          validationSchema={loginSchema}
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
              <TextField
                name="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="********"
              />
              <Link
                to="/ForgotPassword"
                className="self-start text-sm text-muted-foreground underline underline-offset-4"
              >
                Forgot your password?
              </Link>

              {loginError !== "" && (
                <p role="alert" className="text-sm text-destructive">
                  {loginError}
                </p>
              )}

              <Button type="submit" disabled={formik.isSubmitting}>
                {formik.isSubmitting ? "Logging in..." : "Login"}
              </Button>
              <Button type="button" variant="secondary" onClick={handleGoogleLogin}>
                <GoogleIcon /> Login with Google
              </Button>

              <p className="text-sm text-muted-foreground">
                Need access? Ask the super admin to add you.
              </p>
            </Form>
          )}
        </Formik>
      </CardContent>
    </Card>
  );
}
