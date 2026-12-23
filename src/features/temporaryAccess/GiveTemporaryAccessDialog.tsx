// ---------------------------------------------------------------------
// Pop-up form for the super admin to give an admin extra permissions for
// a while: who, which pages or features, how long, and why.
// Permissions the admin's role already has are shown but locked.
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
import { FieldGroup, FieldLabel } from "@/components/ui/field";
import { SelectField, TextareaField } from "@/components/form/FormFields";
import { PermissionCheckboxesField } from "@/features/roles/PermissionCheckboxesField";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { fetchPermissions, fetchRolePermissions } from "@/services/rolesService";
import {
  fetchAdminsForTemporaryAccess,
  giveTemporaryAccess,
} from "@/services/temporaryAccessService";
import type { AccessAdminOption } from "@/services/temporaryAccessService";
import type { Permission, RolePermission } from "@/types/database";
import type { SelectOption } from "@/types/options";
import { DURATION_OPTIONS } from "./temporaryAccessOptions";

interface GiveAccessFormValues {
  adminId: string;
  permissionKeys: string[];
  // Hours, as text because it comes from a dropdown.
  hours: string;
  reason: string;
}

const giveAccessSchema = Yup.object({
  adminId: Yup.string().required("Choose an admin"),
  permissionKeys: Yup.array().of(Yup.string()).min(1, "Choose at least one permission"),
  hours: Yup.string().required(),
  reason: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(300, "Use 300 characters or fewer")
    .required("Say why they need it"),
});

const INITIAL_VALUES: GiveAccessFormValues = {
  adminId: "",
  permissionKeys: [],
  hours: "24",
  reason: "",
};

interface GiveTemporaryAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function GiveTemporaryAccessDialog({
  open,
  onOpenChange,
  onSaved,
}: GiveTemporaryAccessDialogProps) {
  const [admins, setAdmins] = useState<AccessAdminOption[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  // Which role has which permission (to lock what an admin already has).
  const [roleLinks, setRoleLinks] = useState<RolePermission[]>([]);

  useEffect(() => {
    Promise.all([fetchAdminsForTemporaryAccess(), fetchPermissions(), fetchRolePermissions()])
      .then(([loadedAdmins, loadedPermissions, loadedLinks]) => {
        setAdmins(loadedAdmins);
        setPermissions(loadedPermissions);
        setRoleLinks(loadedLinks);
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  const adminOptions: SelectOption[] = [{ value: "", label: "Choose an admin" }];
  for (const admin of admins) {
    let roleText = "no role";
    if (admin.role !== null) {
      roleText = formatLabel(admin.role.name);
    }
    adminOptions.push({ value: admin.id, label: `${admin.full_name} (${roleText})` });
  }

  // The permission keys the chosen admin's role already has.
  function getKeysAdminAlreadyHas(adminId: string): string[] {
    let roleId: string | null = null;
    for (const admin of admins) {
      if (admin.id === adminId) {
        roleId = admin.role_id;
      }
    }

    const keys: string[] = [];
    for (const link of roleLinks) {
      if (link.role_id !== roleId) {
        continue;
      }
      for (const permission of permissions) {
        if (permission.id === link.permission_id) {
          keys.push(permission.key);
        }
      }
    }
    return keys;
  }

  async function handleSubmit(values: GiveAccessFormValues) {
    // Skip anything the admin already has (they may have changed the
    // chosen admin after ticking boxes).
    const alreadyHas = getKeysAdminAlreadyHas(values.adminId);
    const permissionIds: string[] = [];
    for (const permission of permissions) {
      const isTicked = values.permissionKeys.includes(permission.key);
      if (isTicked && !alreadyHas.includes(permission.key)) {
        permissionIds.push(permission.id);
      }
    }
    if (permissionIds.length === 0) {
      toast.error("Their role already allows everything you ticked.");
      return;
    }

    try {
      await giveTemporaryAccess({
        adminId: values.adminId,
        permissionIds: permissionIds,
        hours: Number(values.hours),
        reason: values.reason,
      });
      toast.success("Temporary access given");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Give temporary access</DialogTitle>
          <DialogDescription>
            It starts now and ends by itself. You can take it back sooner.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={INITIAL_VALUES}
          validationSchema={giveAccessSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="adminId" label="Admin" options={adminOptions} />
                  <SelectField name="hours" label="For how long" options={DURATION_OPTIONS} />
                </div>
                <TextareaField
                  name="reason"
                  label="Reason"
                  placeholder="Covering the front desk while Sam is away"
                  rows={2}
                />
                <div className="flex flex-col gap-3">
                  <FieldLabel>What they can use</FieldLabel>
                  <PermissionCheckboxesField
                    name="permissionKeys"
                    permissions={permissions}
                    lockedKeys={getKeysAdminAlreadyHas(formik.values.adminId)}
                    lockedNote="Their role already allows this"
                  />
                </div>
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Give access"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
