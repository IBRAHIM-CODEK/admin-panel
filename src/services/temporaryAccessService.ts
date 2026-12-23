// ---------------------------------------------------------------------
// Database calls for "temporary_access": extra permissions the super
// admin gives one admin for a while (at most 30 days).
//
// The database fills in who gave it and when it starts, and only lets
// the super admin give it or take it back. Rows are never deleted.
// Every function throws an Error with a plain message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { TemporaryAccess } from "@/types/database";

// What the list shows: "current" (still running) or "all".
export type TemporaryAccessFilter = "current" | "all";

// A row plus the admin it is for, the permission, and who gave it.
export interface TemporaryAccessRow extends TemporaryAccess {
  admin: { full_name: string; email: string } | null;
  permission: { key: string; description: string; group_name: string } | null;
  granted_by_admin: { full_name: string; email: string } | null;
}

// admins!admin_id and admins!granted_by say which link to admins to follow
// (the table links to admins three times).
const TEMPORARY_ACCESS_SELECT =
  "*, admin:admins!admin_id(full_name, email), " +
  "permission:permissions(key, description, group_name), " +
  "granted_by_admin:admins!granted_by(full_name, email)";

const ONE_HOUR_MS = 60 * 60 * 1000;

// Turn database errors into plain words.
function explainTemporaryAccessError(message: string): string {
  if (message.includes("max_30_days")) {
    return "Temporary access can last 30 days at most.";
  }
  if (message.includes("reason_length")) {
    return "Give a reason of 3 to 300 characters.";
  }
  if (message.includes("row-level security")) {
    return "Only the super admin can give temporary access, and not to themselves.";
  }
  return message;
}

export async function fetchTemporaryAccess(
  filter: TemporaryAccessFilter,
  page: number,
): Promise<PagedResult<TemporaryAccessRow>> {
  let query = supabase.from("temporary_access").select(TEMPORARY_ACCESS_SELECT, { count: "exact" });

  if (filter === "current") {
    query = query.is("revoked_at", null).gt("ends_at", new Date().toISOString());
  }

  const firstRow = (page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("created_at", { ascending: false })
    // Rows with the same created_at are sorted by id, so a row never
    // shows on two pages (or on none).
    .order("id")
    .range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }
  return { rows: data as unknown as TemporaryAccessRow[], total: total };
}

export interface GiveTemporaryAccessInput {
  adminId: string;
  permissionIds: string[];
  // How long it lasts, from now.
  hours: number;
  reason: string;
}

// One row per permission, all saved in one request (all or nothing).
export async function giveTemporaryAccess(input: GiveTemporaryAccessInput): Promise<void> {
  const endsAt = new Date(Date.now() + input.hours * ONE_HOUR_MS).toISOString();

  const rows = [];
  for (const permissionId of input.permissionIds) {
    rows.push({
      admin_id: input.adminId,
      permission_id: permissionId,
      reason: input.reason.trim(),
      ends_at: endsAt,
    });
  }

  const { error } = await supabase.from("temporary_access").insert(rows);
  if (error) {
    throw new Error(explainTemporaryAccessError(error.message));
  }
}

// End it now. The database records who did it and when.
// reason is why it was taken back; it is kept in the audit log.
export async function takeBackTemporaryAccess(accessId: string, reason: string): Promise<void> {
  const { data, error } = await supabase
    .from("temporary_access")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", accessId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(explainTemporaryAccessError(error.message));
  }
  if (data.length === 0) {
    throw new Error("You are not allowed to take this access back.");
  }
}

// An admin who can be given temporary access.
export interface AccessAdminOption {
  id: string;
  full_name: string;
  email: string;
  role_id: string | null;
  role: { name: string } | null;
}

// Active admins, A to Z. The super admin already has everything, so
// super admins are left out.
export async function fetchAdminsForTemporaryAccess(): Promise<AccessAdminOption[]> {
  const { data, error } = await supabase
    .from("admins")
    .select("id, full_name, email, role_id, role:roles(name)")
    .eq("status", "active")
    .order("full_name");
  if (error) {
    throw new Error(error.message);
  }

  const admins = data as unknown as AccessAdminOption[];
  const result: AccessAdminOption[] = [];
  for (const admin of admins) {
    const isSuperAdmin = admin.role !== null && admin.role.name === "super_admin";
    if (!isSuperAdmin) {
      result.push(admin);
    }
  }
  return result;
}
