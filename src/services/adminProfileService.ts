// ---------------------------------------------------------------------
// The signed-in admin's own profile: their admin row, role name and
// the list of permission keys their role has (for example "users.read").
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import type { Admin } from "@/types/database";

export interface MyAdminProfile {
  admin: Admin | null;
  roleName: string;
  permissions: string[];
}

// Shape of the nested data Supabase returns for the query below.
interface ProfileQueryRow extends Admin {
  role: {
    name: string;
    role_permissions: { permission: { key: string } | null }[];
  } | null;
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
    return { admin: null, roleName: "", permissions: [] };
  }

  const row = data as ProfileQueryRow;

  // Turn the nested role data into a plain list of permission keys.
  let roleName = "";
  const permissions: string[] = [];
  if (row.role !== null) {
    roleName = row.role.name;
    for (const item of row.role.role_permissions) {
      if (item.permission !== null) {
        permissions.push(item.permission.key);
      }
    }
  }

  const admin: Admin = {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role_id: row.role_id,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  return { admin, roleName, permissions };
}

// Create a 'pending' admin row for the signed-in person. The database
// only allows this for your own account and your own email.
export async function requestAdminAccess(
  userId: string,
  email: string,
  fullName: string,
): Promise<void> {
  const { error } = await supabase.from("admins").insert({
    id: userId,
    email: email,
    full_name: fullName,
  });

  if (error) {
    throw new Error(error.message);
  }
}
