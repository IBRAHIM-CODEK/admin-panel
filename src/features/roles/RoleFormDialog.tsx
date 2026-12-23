// ---------------------------------------------------------------------
// Pop-up form to create a new role: its name, what it is for, and the
// permissions it allows. The role and its permissions are saved together.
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
import { FieldGroup, FieldLabel } from "@/components/ui/field";
import { TextareaField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import { createRoleWithPermissions, toRoleName } from "@/services/rolesService";
import type { NewRoleInput } from "@/services/rolesService";
import type { Permission } from "@/types/database";
import { PermissionCheckboxesField } from "./PermissionCheckboxesField";

// The database stores names like "front_desk" (see roles_name_format).
const ROLE_NAME_PATTERN = /^[a-z][a-z_]{1,39}$/;

const roleSchema = Yup.object({
  name: Yup.string()
    .required("Enter a role name")
    .test(
      "role-name",
      "Use 2–40 letters and spaces, for example Front desk",
      (value) => value !== undefined && ROLE_NAME_PATTERN.test(toRoleName(value)),
    ),
  description: Yup.string().trim().max(300, "Use 300 characters or fewer"),
  permissionKeys: Yup.array().of(Yup.string()).min(1, "Choose at least one permission"),
});

interface RoleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Every permission there is.
  permissions: Permission[];
  // Permissions this admin can't hand out (role managers only have some).
  lockedKeys: string[];
  // Called with the new role's id.
  onSaved: (roleId: string) => void;
}

export function RoleFormDialog({
  open,
  onOpenChange,
  permissions,
  lockedKeys,
  onSaved,
}: RoleFormDialogProps) {
  const initialValues: NewRoleInput = { name: "", description: "", permissionKeys: [] };

  async function handleSubmit(values: NewRoleInput) {
    try {
      const roleId = await createRoleWithPermissions(values);
      toast.success("Role created");
      onSaved(roleId);
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add role</DialogTitle>
          <DialogDescription>
            Name the role and tick what it allows. You can change the permissions later.
          </DialogDescription>
        </DialogHeader>

        <Formik initialValues={initialValues} validationSchema={roleSchema} onSubmit={handleSubmit}>
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="name" label="Role name" placeholder="Front desk" />
                <TextareaField
                  name="description"
                  label="Description (optional)"
                  placeholder="What this role is for"
                  rows={2}
                />
                <div className="flex flex-col gap-3">
                  <FieldLabel>Permissions</FieldLabel>
                  <PermissionCheckboxesField
                    name="permissionKeys"
                    permissions={permissions}
                    lockedKeys={lockedKeys}
                    lockedNote="Your role doesn't have this"
                  />
                </div>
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
