import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/utils/GoogleIcon";
import { supabase } from "@/utils/supabase";

export const Route = createFileRoute("/_registration/Signup")({
  component: RouteComponent,
});

const signupSchema = Yup.object({
  fullName: Yup.string().trim().min(2, "Name is too short").required("Full name is required"),
  email: Yup.string().trim().email("Enter a valid email").required("Email is required"),
  phone: Yup.string().matches(/^\+?[0-9\s-]{7,15}$/, "Enter a valid phone number"),
  password: Yup.string()
    .min(8, "Use at least 8 characters")
    .matches(/[a-z]/, "Add a lowercase letter")
    .matches(/[A-Z]/, "Add an uppercase letter")
    .matches(/[0-9]/, "Add a number")
    .required("Password is required"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords don't match")
    .required("Confirm your password"),
  acceptTerms: Yup.boolean().oneOf([true], "You must accept the terms"),
});

const fields = [
  {
    name: "fullName",
    label: "Full Name",
    type: "text",
    autoComplete: "name",
    placeholder: "John Doe",
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    autoComplete: "email",
    placeholder: "abc@example.com",
  },
  {
    name: "phone",
    label: "Phone (optional)",
    type: "tel",
    autoComplete: "tel",
    placeholder: "+92 300 1234567",
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    placeholder: "********",
  },
  {
    name: "confirmPassword",
    label: "Confirm Password",
    type: "password",
    autoComplete: "new-password",
    placeholder: "********",
  },
] as const;

function RouteComponent() {
  const navigate = useNavigate();
  const [authError, setAuthError] = useState("");
  const [message, setMessage] = useState("");

  const formik = useFormik({
    initialValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
    validationSchema: signupSchema,
    onSubmit: async ({ fullName, email, phone, password }) => {
      setAuthError("");
      setMessage("");

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim(), phone: phone.trim() },
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        setAuthError(error.message);
        return;
      }

      if (data.session) {
        await navigate({ to: "/Home" });
      } else {
        setMessage("Check your email to confirm your account.");
      }
    },
  });

  async function handleGoogleSignup() {
    setAuthError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(error.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Signup</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={formik.handleSubmit} noValidate className="flex flex-col gap-4">
          {fields.map(({ name, label, ...inputProps }) => {
            const error = formik.touched[name] && formik.errors[name];

            return (
              <div key={name} className="flex flex-col gap-2">
                <Label htmlFor={name}>{label}</Label>
                <Input
                  id={name}
                  aria-invalid={!!error}
                  {...inputProps}
                  {...formik.getFieldProps(name)}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            );
          })}

          <div className="flex items-center gap-2">
            <Checkbox
              id="acceptTerms"
              checked={formik.values.acceptTerms}
              onCheckedChange={(checked) => formik.setFieldValue("acceptTerms", checked)}
            />
            <Label htmlFor="acceptTerms">I accept the terms and conditions</Label>
          </div>
          {formik.touched.acceptTerms && formik.errors.acceptTerms && (
            <p className="text-sm text-destructive">{formik.errors.acceptTerms}</p>
          )}

          {authError && (
            <p role="alert" className="text-sm text-destructive">
              {authError}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}

          <Button type="submit" disabled={formik.isSubmitting}>
            {formik.isSubmitting ? "Creating account..." : "Signup"}
          </Button>
          <Button type="button" variant="secondary" onClick={handleGoogleSignup}>
            <GoogleIcon /> Continue with Google
          </Button>

          <p>
            Already have an account?{" "}
            <Link to="/Login" className="underline">
              Login here
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
