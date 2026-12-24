// ---------------------------------------------------------------------
// Pop-up form to create a new user or edit an existing one.
// Pass `user={null}` to create, or a user to edit.
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { SelectField, TextField } from "@/components/form/FormFields";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { createUser, updateUser } from "@/services/usersService";
import type { UserInput } from "@/services/usersService";
import type { AppUser, CarRegistrationState } from "@/types/database";
import { CAR_REGISTRATION_STATE_OPTIONS } from "@/features/cars/carOptions";
import { USER_STATUS_OPTIONS } from "./userOptions";

// Same rules as the database constraints, so errors show before saving.
const userSchema = Yup.object({
  full_name: Yup.string().trim().max(120, "Use 120 characters or fewer").required("Enter a name"),
  email: Yup.string().trim().email("Enter a valid email").required("Enter an email"),
  phone: Yup.string()
    .trim()
    .matches(/^\+?[0-9 ()-]{6,20}$/, "Enter a valid phone number"),
  city: Yup.string().trim().max(80, "Use 80 characters or fewer"),
  status: Yup.string().oneOf(["active", "suspended", "banned"]).required(),
  licence_number: Yup.string()
    .trim()
    .min(4, "Use at least 4 characters")
    .max(20, "Use 20 characters or fewer"),
});

// Editing also needs a reason (it is kept in the logs).
const editUserSchema = userSchema.shape({ reason: changeReasonRule });

// The form's values: the user fields plus the reason for an edit.
interface UserFormValues extends UserInput {
  reason: string;
}

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new user
  user: AppUser | null;
  // Called with the saved user after a successful save.
  onSaved: (user: AppUser) => void;
}

// The form's text boxes need "" instead of null.
function nullToEmpty(value: string | null): string {
  if (value === null) {
    return "";
  }
  return value;
}

// Work out the starting values of the form.
function getInitialValues(user: AppUser | null): UserFormValues {
  if (user === null) {
    return {
      full_name: "",
      email: "",
      phone: "",
      city: "",
      status: "active",
      licence_number: "",
      licence_state: "",
      licence_expiry: "",
      date_of_birth: "",
      reason: "",
    };
  }

  let licenceState: CarRegistrationState | "" = "";
  if (user.licence_state !== null) {
    licenceState = user.licence_state;
  }

  let phone = "";
  if (user.phone !== null) {
    phone = user.phone;
  }
  let city = "";
  if (user.city !== null) {
    city = user.city;
  }

  return {
    full_name: user.full_name,
    email: user.email,
    phone: phone,
    city: city,
    status: user.status,
    licence_number: nullToEmpty(user.licence_number),
    licence_state: licenceState,
    licence_expiry: nullToEmpty(user.licence_expiry),
    date_of_birth: nullToEmpty(user.date_of_birth),
    reason: "",
  };
}

export function UserFormDialog({ open, onOpenChange, user, onSaved }: UserFormDialogProps) {
  async function handleSubmit(values: UserFormValues) {
    try {
      let savedUser: AppUser;
      if (user === null) {
        savedUser = await createUser(values);
        toast.success("User created");
      } else {
        savedUser = await updateUser(user.id, values, values.reason);
        toast.success("User updated");
      }
      onSaved(savedUser);
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Title and description depend on whether we create or edit.
  let title = "Add user";
  let description = "Create a new customer account.";
  let schema = userSchema;
  if (user !== null) {
    title = "Edit user";
    description = "Change this user's details.";
    schema = editUserSchema;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(user)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="full_name" label="Full name" />
                <TextField name="email" label="Email" type="email" />
                <TextField name="phone" label="Phone (optional)" type="tel" />
                <TextField name="city" label="City (optional)" />
                <SelectField name="status" label="Status" options={USER_STATUS_OPTIONS} />

                <div className="mt-2 flex flex-col gap-1 border-t pt-4">
                  <h3 className="font-medium">Driver licence</h3>
                  <p className="text-sm text-muted-foreground">
                    Needed before a car can be handed over. The licence must be valid until the car
                    is due back, and the customer must be old enough to rent.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="licence_number" label="Licence number (optional)" />
                  <SelectField
                    name="licence_state"
                    label="Issued in (optional)"
                    options={CAR_REGISTRATION_STATE_OPTIONS}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="licence_expiry" label="Licence expires (optional)" type="date" />
                  <TextField name="date_of_birth" label="Date of birth (optional)" type="date" />
                </div>
                {user !== null && <ChangeReasonField />}
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
