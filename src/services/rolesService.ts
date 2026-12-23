// ---------------------------------------------------------------------
// Database calls for roles, permissions and the role_permissions links.
// Used by the Access control page and the admin edit form.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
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

// Give a role a permission.
export async function addPermissionToRole(roleId: string, permissionId: string): Promise<void> {
  const { error } = await supabase
    .from("role_permissions")
    .insert({ role_id: roleId, permission_id: permissionId });
  if (error) {
    throw new Error(error.message);
  }
}

// Take a permission away from a role.
export async function removePermissionFromRole(
  roleId: string,
  permissionId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("role_permissions")
    .delete()
    .eq("role_id", roleId)
    .eq("permission_id", permissionId)
    .select("role_id");
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("You are not allowed to change this role.");
  }
}

export interface RoleInput {
  name: string;
  description: string;
}

// Create a new (non-system) role with no permissions.
export async function createRole(input: RoleInput): Promise<Role> {
  const { data, error } = await supabase
    .from("roles")
    .insert({ name: input.name.trim(), description: input.description.trim() })
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as Role;
}

// Delete a custom role. Admins who had it are left without a role.
export async function deleteRole(roleId: string): Promise<void> {
  const { data, error } = await supabase.from("roles").delete().eq("id", roleId).select("id");
  if (error) {
    throw new Error(error.message);
  }
  if (data.length === 0) {
    throw new Error("You are not allowed to delete this role.");
  }
}
