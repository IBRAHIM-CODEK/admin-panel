// ---------------------------------------------------------------------
// Pop-up form to change another admin's role and status.
// New admins are added with AddAdminDialog instead.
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
import { SelectField } from "@/components/form/FormFields";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { updateAdmin } from "@/services/adminsService";
import type { AdminInput, AdminWithRole } from "@/services/adminsService";
import type { Role } from "@/types/database";
import { ADMIN_STATUS_OPTIONS } from "./adminOptions";
import { getAdminDisplayName } from "./adminText";
import { buildRoleOptions } from "./roleOptions";

// Same rules as the database: an active admin must have a role.
// This form only edits, so it always asks for a reason (kept in the logs).
const adminSchema = Yup.object({
  status: Yup.string().oneOf(["pending", "active", "suspended"]).required(),
  role_id: Yup.string().when("status", {
    is: "active",
    then: (schema) => schema.required("Pick a role before making this admin active"),
  }),
  reason: changeReasonRule,
});

// The form's values: the admin fields plus the reason for the change.
interface AdminFormValues extends AdminInput {
  reason: string;
}

interface AdminFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The admin being edited.
  admin: AdminWithRole;
  roles: Role[];
  onSaved: () => void;
}

export function AdminFormDialog({
  open,
  onOpenChange,
  admin,
  roles,
  onSaved,
}: AdminFormDialogProps) {
  // Starting values of the form.
  let initialRoleId = "";
  if (admin.role_id !== null) {
    initialRoleId = admin.role_id;
  }
  const initialValues: AdminFormValues = {
    role_id: initialRoleId,
    status: admin.status,
    reason: "",
  };

  async function handleSubmit(values: AdminFormValues) {
    try {
      await updateAdmin(admin.id, values, values.reason);
      toast.success("Admin updated");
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
          <DialogTitle>Edit admin</DialogTitle>
          <DialogDescription>
            Change the role and status of {getAdminDisplayName(admin)}. Suspended admins can't sign
            in to the panel.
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
                <SelectField
                  name="role_id"
                  label="Role"
                  options={buildRoleOptions(roles, "No role")}
                />
                <SelectField name="status" label="Status" options={ADMIN_STATUS_OPTIONS} />
                <ChangeReasonField />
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
