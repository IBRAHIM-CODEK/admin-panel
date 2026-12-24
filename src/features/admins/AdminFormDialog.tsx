// ---------------------------------------------------------------------
// Pop-up form to change another admin's role, status, job title,
// phone and home branch.
// New admins are added with AddAdminDialog instead.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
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
import { updateAdmin } from "@/services/adminsService";
import { fetchOpenBranches } from "@/services/branchesService";
import type { AdminInput, AdminWithRole } from "@/services/adminsService";
import type { Branch, Role } from "@/types/database";
import type { SelectOption } from "@/types/options";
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
  job_title: Yup.string().trim().max(80, "Use 80 characters or fewer"),
  phone: Yup.string()
    .trim()
    .matches(/^[+0-9 ()-]{6,30}$/, {
      message: "Use digits, spaces and + ( ) - only",
      excludeEmptyString: true,
    }),
  reason: changeReasonRule,
});

// "All branches", then the open branches (plus their current one if it
// has closed since).
function buildBranchOptions(branches: Branch[], admin: AdminWithRole): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "All branches / head office" }];
  for (const branch of branches) {
    options.push({ value: branch.id, label: branch.name });
  }
  if (admin.branch_id !== null && admin.branch !== null) {
    const currentId = admin.branch_id;
    if (!options.some((option) => option.value === currentId)) {
      options.push({ value: currentId, label: `${admin.branch.name} (closed)` });
    }
  }
  return options;
}

// Null from the database -> "" for a text box.
function textOrEmpty(value: string | null): string {
  if (value === null) {
    return "";
  }
  return value;
}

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
  const [branches, setBranches] = useState<Branch[]>([]);

  useEffect(() => {
    fetchOpenBranches()
      .then(setBranches)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  // Starting values of the form.
  const initialValues: AdminFormValues = {
    role_id: textOrEmpty(admin.role_id),
    status: admin.status,
    job_title: textOrEmpty(admin.job_title),
    phone: textOrEmpty(admin.phone),
    branch_id: textOrEmpty(admin.branch_id),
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
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit admin</DialogTitle>
          <DialogDescription>
            Change the role, status and work details of {getAdminDisplayName(admin)}. Suspended
            admins can't sign in to the panel.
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
                  help={
                    "What they can see and do. Each role's permissions are set on the Roles page."
                  }
                  options={buildRoleOptions(roles, "No role")}
                />
                <SelectField name="status" label="Status" options={ADMIN_STATUS_OPTIONS} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="job_title"
                    label="Job title (optional)"
                    placeholder="e.g. Night support lead"
                  />
                  <TextField name="phone" label="Phone (optional)" type="tel" autoComplete="off" />
                </div>
                <SelectField
                  name="branch_id"
                  label="Home branch"
                  help={"Their usual branch. It doesn't limit what they can see."}
                  options={buildBranchOptions(branches, admin)}
                />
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
