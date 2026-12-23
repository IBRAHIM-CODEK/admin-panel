import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN_ERROR_MESSAGES, readLoginErrorCode } from "@/lib/loginErrors";
import type { LoginErrorCode } from "@/lib/loginErrors";
import { GoogleIcon } from "@/utils/GoogleIcon";
import { supabase } from "@/utils/supabase";

// ?error=not_invited (for example) explains why a login was refused.
interface LoginSearch {
  error?: LoginErrorCode;
}

export const Route = createFileRoute("/_registration/Login")({
  component: RouteComponent,
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    const code = readLoginErrorCode(search.error);
    if (code === undefined) {
      return {};
    }
    return { error: code };
  },
});

const loginSchema = Yup.object({
  email: Yup.string().trim().email("Enter a valid email").required("Email is required"),
  password: Yup.string().required("Password is required"),
});

function RouteComponent() {
  const navigate = useNavigate();
  const search = Route.useSearch();

  // Start with the reason a Google login was refused, if there is one.
  let firstError = "";
  if (search.error !== undefined) {
    firstError = LOGIN_ERROR_MESSAGES[search.error];
  }
  const [authError, setAuthError] = useState(firstError);

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: loginSchema,
    onSubmit: async ({ email, password }) => {
      setAuthError("");
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setAuthError(error.message);
        return;
      }
      await navigate({ to: "/Home" });
    },
  });

  async function handleGoogleLogin() {
    setAuthError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(error.message);
  }

  const emailError = formik.touched.email && formik.errors.email;
  const passwordError = formik.touched.password && formik.errors.password;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Login</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={formik.handleSubmit} noValidate className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="abc@example.com"
              aria-invalid={!!emailError}
              {...formik.getFieldProps("email")}
            />
            {emailError && <p className="text-sm text-destructive">{emailError}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="********"
              aria-invalid={!!passwordError}
              {...formik.getFieldProps("password")}
            />
            {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
          </div>

          {authError && (
            <p role="alert" className="text-sm text-destructive">
              {authError}
            </p>
          )}

          <Button type="submit" disabled={formik.isSubmitting}>
            {formik.isSubmitting ? "Logging in..." : "Login"}
          </Button>
          <Button type="button" variant="secondary" onClick={handleGoogleLogin}>
            <GoogleIcon /> Login with Google
          </Button>

          {/* Admins are invite-only, so there is no sign-up link. */}
          <p className="text-sm text-muted-foreground">
            Need access? Ask the super admin to add you.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
