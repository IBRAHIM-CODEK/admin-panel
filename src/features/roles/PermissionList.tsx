// ---------------------------------------------------------------------
// The permissions of one role, grouped by area (Users, Cars, ...).
// Each permission has a checkbox; ticking it gives the role that
// permission, unticking takes it away.
// ---------------------------------------------------------------------
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import type { Permission } from "@/types/database";
import { groupPermissions } from "./permissionGroups";

interface PermissionListProps {
  permissions: Permission[];
  // Ids of the permissions this role has.
  grantedIds: string[];
  // False when the role can't be changed at all (a system role, or the
  // role manager's own role).
  editable: boolean;
  // Ids of the permissions this admin may tick or untick. The others are
  // shown but locked (role managers can only hand out what they have).
  allowedIds: string[];
  // Id of the permission currently being saved (its checkbox is disabled).
  savingId: string;
  onToggle: (permission: Permission, granted: boolean) => void;
}

export function PermissionList({
  permissions,
  grantedIds,
  editable,
  allowedIds,
  savingId,
  onToggle,
}: PermissionListProps) {
  const groups = groupPermissions(permissions);

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.groupName} className="flex flex-col gap-3">
          <h3 className="text-xs font-medium text-muted-foreground">{group.groupName}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.permissions.map((permission) => {
              const isGranted = grantedIds.includes(permission.id);
              const isSaving = savingId === permission.id;
              const isAllowed = allowedIds.includes(permission.id);
              const checkboxId = `permission-${permission.id}`;

              return (
                <label
                  key={permission.id}
                  htmlFor={checkboxId}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-3",
                    editable && !isAllowed && "opacity-60",
                  )}
                >
                  <Checkbox
                    id={checkboxId}
                    className="mt-0.5"
                    checked={isGranted}
                    disabled={!editable || !isAllowed || isSaving}
                    onCheckedChange={(checked) => onToggle(permission, checked)}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm">{permission.description}</span>
                    <code className="text-xs text-muted-foreground">{permission.key}</code>
                    {editable && !isAllowed && (
                      <span className="text-xs text-muted-foreground">
                        Your role doesn&apos;t have this
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
