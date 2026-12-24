// ---------------------------------------------------------------------
// The signed-in admin's own profile: their admin row, role name, and
// what they are allowed to do (for example "users.read").
//
// What they may do = their role's permissions + any temporary access
// the super admin gave them that is running right now.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { supabase } from "@/lib/supabaseClient";
import type { Admin } from "@/types/database";

// One running piece of temporary access.
export interface MyTemporaryAccess {
  permissionKey: string;
  // When it stops working, e.g. "2026-12-24T09:00:00+00:00"
  endsAt: string;
}

export interface MyAdminProfile {
  admin: Admin | null;
  roleName: string;
  // Everything they may do now (role + temporary access).
  permissions: string[];
  // Only their role's permissions. Role managers can only hand these out.
  rolePermissions: string[];
  temporaryAccess: MyTemporaryAccess[];
}

// Shape of the nested data Supabase returns for the admin query below.
interface ProfileQueryRow extends Admin {
  role: {
    name: string;
    role_permissions: { permission: { key: string } | null }[];
  } | null;
}

// Shape of one row of the temporary access query below.
interface TemporaryAccessQueryRow {
  ends_at: string;
  permission: { key: string } | null;
}

// Temporary access of this admin that has not ended or been taken back.
async function fetchMyTemporaryAccess(userId: string): Promise<MyTemporaryAccess[]> {
  const now = dayjs().toISOString();
  const { data, error } = await supabase
    .from("temporary_access")
    .select("ends_at, permission:permissions(key)")
    .eq("admin_id", userId)
    .is("revoked_at", null)
    .lte("starts_at", now)
    .gt("ends_at", now);
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as unknown as TemporaryAccessQueryRow[];
  const result: MyTemporaryAccess[] = [];
  for (const row of rows) {
    if (row.permission !== null) {
      result.push({ permissionKey: row.permission.key, endsAt: row.ends_at });
    }
  }
  return result;
}

export async function fetchMyAdminProfile(userId: string): Promise<MyAdminProfile> {
  // Load the admin row together with its role and that role's permissions.
  const { data, error } = await supabase
    .from("admins")
    .select("*, role:roles(name, role_permissions(permission:permissions(key)))")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  // No row yet: this person has never asked for access.
  if (data === null) {
    return { admin: null, roleName: "", permissions: [], rolePermissions: [], temporaryAccess: [] };
  }

  const row = data as ProfileQueryRow;

  // Turn the nested role data into a plain list of permission keys.
  let roleName = "";
  const rolePermissions: string[] = [];
  if (row.role !== null) {
    roleName = row.role.name;
    for (const item of row.role.role_permissions) {
      if (item.permission !== null) {
        rolePermissions.push(item.permission.key);
      }
    }
  }

  // Add temporary access on top, without listing a key twice.
  const temporaryAccess = await fetchMyTemporaryAccess(userId);
  const permissions = [...rolePermissions];
  for (const access of temporaryAccess) {
    if (!permissions.includes(access.permissionKey)) {
      permissions.push(access.permissionKey);
    }
  }

  const admin: Admin = {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role_id: row.role_id,
    status: row.status,
    phone: row.phone,
    job_title: row.job_title,
    branch_id: row.branch_id,
    deleted_at: row.deleted_at,
    deleted_by: row.deleted_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  return { admin, roleName, permissions, rolePermissions, temporaryAccess };
}
