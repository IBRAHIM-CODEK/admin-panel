// ---------------------------------------------------------------------
// The permissions of one role, grouped by area (Users, Cars, ...).
// Each permission has a checkbox; ticking it gives the role that
// permission, unticking takes it away.
// ---------------------------------------------------------------------
import { Checkbox } from "@/components/ui/checkbox";
import type { Permission } from "@/types/database";

interface PermissionGroup {
  groupName: string;
  permissions: Permission[];
}

// The group with this name, or null if it is not in the list yet.
function findGroup(groups: PermissionGroup[], groupName: string): PermissionGroup | null {
  for (const group of groups) {
    if (group.groupName === groupName) {
      return group;
    }
  }
  return null;
}

// Put permissions with the same group_name together, keeping their order.
function groupPermissions(permissions: Permission[]): PermissionGroup[] {
  const groups: PermissionGroup[] = [];
  for (const permission of permissions) {
    let group = findGroup(groups, permission.group_name);
    if (group === null) {
      group = { groupName: permission.group_name, permissions: [] };
      groups.push(group);
    }
    group.permissions.push(permission);
  }
  return groups;
}

interface PermissionListProps {
  permissions: Permission[];
  // Ids of the permissions this role has.
  grantedIds: string[];
  // False for system roles: their permissions can't be changed.
  editable: boolean;
  // Id of the permission currently being saved (its checkbox is disabled).
  savingId: string;
  onToggle: (permission: Permission, granted: boolean) => void;
}

export function PermissionList({
  permissions,
  grantedIds,
  editable,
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
              const checkboxId = `permission-${permission.id}`;

              return (
                <label
                  key={permission.id}
                  htmlFor={checkboxId}
                  className="flex items-start gap-3 rounded-2xl border p-3"
                >
                  <Checkbox
                    id={checkboxId}
                    className="mt-0.5"
                    checked={isGranted}
                    disabled={!editable || isSaving}
                    onCheckedChange={(checked) => onToggle(permission, checked)}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm">{permission.description}</span>
                    <code className="text-xs text-muted-foreground">{permission.key}</code>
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
