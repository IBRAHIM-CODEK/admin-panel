// ---------------------------------------------------------------------
// Puts permissions with the same group_name together (Users, Cars...),
// for the permission lists on the Roles and Temporary access pages.
// ---------------------------------------------------------------------
import type { Permission } from "@/types/database";

export interface PermissionGroup {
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

// Group the permissions, keeping their order.
export function groupPermissions(permissions: Permission[]): PermissionGroup[] {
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
