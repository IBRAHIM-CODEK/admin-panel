// ---------------------------------------------------------------------
// A Formik field that holds a list of permission keys, shown as
// checkboxes grouped by area. Used by the "Add role" and "Give temporary
// access" forms.
//
//   <PermissionCheckboxesField
//     name="permissionKeys"
//     permissions={permissions}
//     lockedKeys={["users.read"]}
//     lockedNote="Already in their role"
//   />
// ---------------------------------------------------------------------
import { useField } from "formik";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field";
import type { Permission } from "@/types/database";
import { groupPermissions } from "./permissionGroups";

interface PermissionCheckboxesFieldProps {
  name: string;
  permissions: Permission[];
  // Keys that can't be ticked, with a note saying why.
  lockedKeys: string[];
  lockedNote: string;
}

export function PermissionCheckboxesField({
  name,
  permissions,
  lockedKeys,
  lockedNote,
}: PermissionCheckboxesFieldProps) {
  const [field, meta, helpers] = useField<string[]>(name);
  const tickedKeys = field.value;
  const showError = meta.touched === true && typeof meta.error === "string";

  function handleChange(key: string, checked: boolean) {
    if (checked) {
      void helpers.setValue([...tickedKeys, key]);
    } else {
      const remainingKeys: string[] = [];
      for (const tickedKey of tickedKeys) {
        if (tickedKey !== key) {
          remainingKeys.push(tickedKey);
        }
      }
      void helpers.setValue(remainingKeys);
    }
    void helpers.setTouched(true, false);
  }

  const groups = groupPermissions(permissions);

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.groupName} className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">{group.groupName}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.permissions.map((permission) => {
              const isLocked = lockedKeys.includes(permission.key);
              const isTicked = !isLocked && tickedKeys.includes(permission.key);
              const checkboxId = `${name}-${permission.key}`;

              return (
                <label
                  key={permission.key}
                  htmlFor={checkboxId}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-3",
                    isLocked && "opacity-60",
                  )}
                >
                  <Checkbox
                    id={checkboxId}
                    className="mt-0.5"
                    checked={isTicked}
                    disabled={isLocked}
                    onCheckedChange={(checked) => handleChange(permission.key, checked)}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm">{permission.description}</span>
                    {isLocked && (
                      <span className="text-xs text-muted-foreground">{lockedNote}</span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      {showError && <FieldError>{meta.error}</FieldError>}
    </div>
  );
}
