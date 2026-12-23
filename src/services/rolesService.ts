// ---------------------------------------------------------------------
// Database calls for roles, permissions and the role_permissions links.
// Used by the Roles page and the admin edit form.
//
// Role managers (not the super admin) can only hand out permissions their
// own role has, and can't change their own role; the database checks it.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import type { Permission, Role, RolePermission } from "@/types/database";

// A role plus how many admins currently have it.
export interface RoleWithCount extends Role {
  adminCount: number;
}

// Shape Supabase returns when we embed a count of admins.
interface RoleCountRow extends Role {
  admins: { count: number }[];
}

// All roles, A to Z.
export async function fetchRoles(): Promise<Role[]> {
  const { data, error } = await supabase.from("roles").select("*").order("name");
  if (error) {
    throw new Error(error.message);
  }
  return data as Role[];
}

// All roles with the number of admins in each.
export async function fetchRolesWithCounts(): Promise<RoleWithCount[]> {
  const { data, error } = await supabase.from("roles").select("*, admins(count)").order("name");
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as RoleCountRow[];
  const roles: RoleWithCount[] = [];
  for (const row of rows) {
    let adminCount = 0;
    if (row.admins.length > 0) {
      adminCount = row.admins[0].count;
    }
    roles.push({
      id: row.id,
      name: row.name,
      description: row.description,
      is_system: row.is_system,
      created_at: row.created_at,
      updated_at: row.updated_at,
      adminCount: adminCount,
    });
  }
  return roles;
}

// Every permission, sorted by group then key.
export async function fetchPermissions(): Promise<Permission[]> {
  const { data, error } = await supabase
    .from("permissions")
    .select("id, key, group_name, description")
    .order("group_name")
    .order("key");
  if (error) {
    throw new Error(error.message);
  }
  return data as Permission[];
}

// Every role/permission link.
export async function fetchRolePermissions(): Promise<RolePermission[]> {
  const { data, error } = await supabase.from("role_permissions").select("role_id, permission_id");
  if (error) {
    throw new Error(error.message);
  }
  return data as RolePermission[];
}

// Turn database errors about roles into plain words.
function explainRoleError(message: string): string {
  if (message.includes("roles_name_key")) {
    return "A role with this name already exists.";
  }
  if (message.includes("roles_name_format")) {
    return "Use 2–40 letters and spaces for the role name.";
  }
  if (message.includes("row-level security")) {
    return "You can only give a role permissions your own role has.";
  }
  return message;
}

// Give a role a permission.
export async function addPermissionToRole(roleId: string, permissionId: string): Promise<void> {
  const { error } = await supabase
    .from("role_permissions")
    .insert({ role_id: roleId, permission_id: permissionId });
  if (error) {
    throw new Error(explainRoleError(error.message));
  }
}

// Take a permission away from a role.
// reason is why it was taken away; it is kept in the audit log.
export async function removePermissionFromRole(
  roleId: string,
  permissionId: string,
  reason: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("role_permissions")
    .delete()
    .eq("role_id", roleId)
    .eq("permission_id", permissionId)
    .select("role_id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("You are not allowed to change this role.");
  }
}

export interface NewRoleInput {
  // As typed, e.g. "Front desk". Saved as "front_desk".
  name: string;
  description: string;
  permissionKeys: string[];
}

// "Front desk" -> "front_desk": the form the database stores role names in.
// formatLabel() turns it back into "Front desk" for display.
export function toRoleName(typedName: string): string {
  return typedName.trim().toLowerCase().split(/\s+/).join("_");
}

// Create a role and give it its permissions in one step (the database
// function create_role does both, or neither). Returns the new role id.
export async function createRoleWithPermissions(input: NewRoleInput): Promise<string> {
  const { data, error } = await supabase.rpc("create_role", {
    role_name: toRoleName(input.name),
    role_description: input.description.trim(),
    permission_keys: input.permissionKeys,
  });
  if (error) {
    throw new Error(explainRoleError(error.message));
  }
  return data as string;
}

// Delete a custom role. Admins who had it are left without a role.
// reason is why it was deleted; it is kept in the audit log.
export async function deleteRole(roleId: string, reason: string): Promise<void> {
  const { data, error } = await supabase
    .from("roles")
    .delete()
    .eq("id", roleId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("You are not allowed to delete this role.");
  }
}
