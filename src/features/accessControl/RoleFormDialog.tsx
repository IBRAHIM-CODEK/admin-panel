// ---------------------------------------------------------------------
// Pop-up form to create a new role. A new role starts with no
// permissions; tick them in the permissions list afterwards.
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
import { TextareaField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import { createRole } from "@/services/rolesService";
import type { RoleInput } from "@/services/rolesService";
import type { Role } from "@/types/database";

// Same rules as the database constraints on public.roles.
const roleSchema = Yup.object({
  name: Yup.string()
    .trim()
    .matches(
      /^[a-z][a-z_]{1,39}$/,
      "Use 2–40 lowercase letters or underscores, starting with a letter (e.g. finance_team)",
    )
    .required("Enter a role name"),
  description: Yup.string().trim().max(300, "Use 300 characters or fewer"),
});

interface RoleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (role: Role) => void;
}

export function RoleFormDialog({ open, onOpenChange, onSaved }: RoleFormDialogProps) {
  const initialValues: RoleInput = { name: "", description: "" };

  async function handleSubmit(values: RoleInput) {
    try {
      const savedRole = await createRole(values);
      toast.success("Role created");
      onSaved(savedRole);
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add role</DialogTitle>
          <DialogDescription>
            Create a role, then choose its permissions in the list.
          </DialogDescription>
        </DialogHeader>

        <Formik initialValues={initialValues} validationSchema={roleSchema} onSubmit={handleSubmit}>
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="name" label="Name" placeholder="finance_team" />
                <TextareaField
                  name="description"
                  label="Description (optional)"
                  placeholder="What this role is for"
                  rows={3}
                />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Create role"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
