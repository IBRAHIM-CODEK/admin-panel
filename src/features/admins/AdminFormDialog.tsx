// ---------------------------------------------------------------------
// Pop-up form to change another admin's role and status.
// This is how a pending sign-up gets approved: pick a role, set Active.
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
import { SelectField } from "@/components/form/FormFields";
import type { SelectOption } from "@/components/shared/FilterSelect";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { updateAdmin } from "@/services/adminsService";
import type { AdminInput, AdminWithRole } from "@/services/adminsService";
import type { Role } from "@/types/database";
import { ADMIN_STATUS_OPTIONS } from "./adminOptions";

// Same rules as the database: an active admin must have a role.
const adminSchema = Yup.object({
  status: Yup.string().oneOf(["pending", "active", "suspended"]).required(),
  role_id: Yup.string().when("status", {
    is: "active",
    then: (schema) => schema.required("Pick a role before making this admin active"),
  }),
});

interface AdminFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The admin being edited (null while nothing is selected).
  admin: AdminWithRole | null;
  roles: Role[];
  onSaved: () => void;
}

// Build the role dropdown, with an empty "No role" choice first.
function buildRoleOptions(roles: Role[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "No role" }];
  for (const role of roles) {
    options.push({ value: role.id, label: formatLabel(role.name) });
  }
  return options;
}

export function AdminFormDialog({
  open,
  onOpenChange,
  admin,
  roles,
  onSaved,
}: AdminFormDialogProps) {
  if (admin === null) {
    return null;
  }

  // Starting values of the form.
  let initialRoleId = "";
  if (admin.role_id !== null) {
    initialRoleId = admin.role_id;
  }
  const initialValues: AdminInput = { role_id: initialRoleId, status: admin.status };

  async function handleSubmit(values: AdminInput) {
    if (admin === null) {
      return;
    }
    try {
      await updateAdmin(admin.id, values);
      toast.success("Admin updated");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let adminName = admin.email;
  if (admin.full_name !== "") {
    adminName = admin.full_name;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit admin</DialogTitle>
          <DialogDescription>
            Change the role and status of {adminName}. To approve a pending sign-up, pick a role and
            set the status to Active.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={adminSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <SelectField name="role_id" label="Role" options={buildRoleOptions(roles)} />
                <SelectField name="status" label="Status" options={ADMIN_STATUS_OPTIONS} />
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
