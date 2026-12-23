// ---------------------------------------------------------------------
// Pop-up form the super admin uses to add a new admin: name, email,
// password and role. The new admin then signs in with that email and
// password (or with Google, if the email is a Google account).
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import type { FormikHelpers } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { SelectField, TextField } from "@/components/form/FormFields";
import type { SelectOption } from "@/components/shared/FilterSelect";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { createAdmin } from "@/services/adminsService";
import type { NewAdminInput } from "@/services/adminsService";
import type { Role } from "@/types/database";

// Keep in step with MIN_PASSWORD_LENGTH in supabase/functions/create-admin
// and minimum_password_length in supabase/config.jsonc.
const MIN_PASSWORD_LENGTH = 8;

const newAdminSchema = Yup.object({
  full_name: Yup.string().trim().min(2, "Name is too short").max(120).required("Enter a name"),
  email: Yup.string().trim().email("Enter a valid email").required("Enter an email"),
  password: Yup.string()
    .min(MIN_PASSWORD_LENGTH, `At least ${MIN_PASSWORD_LENGTH} characters`)
    .required("Enter a password"),
  role_id: Yup.string().required("Pick a role"),
});

const EMPTY_FORM: NewAdminInput = { full_name: "", email: "", password: "", role_id: "" };

// Letters and digits that are hard to mix up (no 0/O, 1/l/I).
const PASSWORD_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

// A random 14-character password, from the browser's secure random numbers.
function makeRandomPassword(): string {
  const numbers = new Uint32Array(14);
  crypto.getRandomValues(numbers);
  let password = "";
  for (const number of numbers) {
    password = password + PASSWORD_CHARACTERS[number % PASSWORD_CHARACTERS.length];
  }
  return password;
}

// Role dropdown, with an empty "Pick a role" choice first.
function buildRoleOptions(roles: Role[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "Pick a role" }];
  for (const role of roles) {
    options.push({ value: role.id, label: formatLabel(role.name) });
  }
  return options;
}

interface AddAdminDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  onSaved: () => void;
}

export function AddAdminDialog({ open, onOpenChange, roles, onSaved }: AddAdminDialogProps) {
  async function handleSubmit(values: NewAdminInput, helpers: FormikHelpers<NewAdminInput>) {
    try {
      await createAdmin({
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        password: values.password,
        role_id: values.role_id,
      });
      toast.success("Admin added. Share the email and password with them.");
      helpers.resetForm();
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add admin</DialogTitle>
          <DialogDescription>
            They can sign in straight away with this email and password, or with Google if it is a
            Google account.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={EMPTY_FORM}
          validationSchema={newAdminSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="full_name" label="Name" autoComplete="off" />
                <TextField name="email" label="Email" type="email" autoComplete="off" />
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {/* Shown as plain text: you need to read it to share it. */}
                    <TextField
                      name="password"
                      label="Password"
                      autoComplete="new-password"
                      description="Share this with the new admin."
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-6"
                    onClick={() => void formik.setFieldValue("password", makeRandomPassword())}
                  >
                    Generate
                  </Button>
                </div>
                <SelectField name="role_id" label="Role" options={buildRoleOptions(roles)} />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Adding..." : "Add admin"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
