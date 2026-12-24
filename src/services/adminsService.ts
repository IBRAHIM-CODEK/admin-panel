// ---------------------------------------------------------------------
// All database calls for the "admins" table (people who can use this panel).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { archiveRecord } from "@/services/archiveService";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import dayjs from "dayjs";
import type { Admin, AdminStatus, AuditLog } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// An admin row plus the name of its role (or null when no role is set)
// and of their home branch.
export interface AdminWithRole extends Admin {
  role: { name: string } | null;
  branch: { name: string } | null;
}

// branches!branch_id says which link to follow: branches also link to
// admins (a branch's manager).
const ADMIN_SELECT = "*, role:roles(name), branch:branches!branch_id(name)";

// The filters the All admins page can apply.
export interface AdminFilters {
  search: string;
  // "all" or one of the admin statuses
  status: string;
  page: number;
}

// The values the edit form sends. role_id and branch_id are "" when
// nothing is picked; empty text boxes are "".
export interface AdminInput {
  role_id: string;
  status: AdminStatus;
  job_title: string;
  phone: string;
  branch_id: string;
}

// Load one page of admins that match the filters, newest first.
export async function fetchAdmins(filters: AdminFilters): Promise<PagedResult<AdminWithRole>> {
  let query = supabase
    .from("admins")
    .select(ADMIN_SELECT, { count: "exact" })
    .is("deleted_at", null);

  // Search by name or email.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  // Only ask for the rows on this page.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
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

  return { rows: data as AdminWithRole[], total: total };
}

// Change another admin's role and status.
// The database refuses changes to your own row.
// reason is why the change was made; it is kept in the audit log.
export async function updateAdmin(
  adminId: string,
  input: AdminInput,
  reason: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("admins")
    .update({
      // An empty choice or box is saved as null.
      role_id: emptyToNull(input.role_id),
      status: input.status,
      job_title: emptyToNull(input.job_title),
      phone: emptyToNull(input.phone),
      branch_id: emptyToNull(input.branch_id),
    })
    .eq("id", adminId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));

  if (error) {
    throw new Error(error.message);
  }

  // RLS hides rows you may not change, so 0 rows means "not allowed".
  if (data.length === 0) {
    throw new Error("You are not allowed to change this admin.");
  }
}

// The values the "Add admin" form sends.
export interface NewAdminInput {
  full_name: string;
  email: string;
  password: string;
  role_id: string;
}

// Add a new admin (super admin only). The create-admin Edge Function
// makes their login with this email and password and adds them as an
// active admin with the chosen role. See supabase/functions/create-admin.
export async function createAdmin(input: NewAdminInput): Promise<void> {
  const { error } = await supabase.functions.invoke("create-admin", { body: input });
  if (error !== null) {
    const message = await readEdgeFunctionError(error);
    throw new Error(message);
  }
}

// The Edge Function answers with { error: "message" } when it refuses.
// Supabase only gives a general message like "Edge Function returned a
// non-2xx status code", so read the real one from the answer.
async function readEdgeFunctionError(error: Error): Promise<string> {
  if (!(error instanceof FunctionsHttpError)) {
    return error.message;
  }

  try {
    const body = await error.context.json();
    if (typeof body.error === "string") {
      return body.error;
    }
  } catch {
    // Not JSON: use the general message below.
  }
  return error.message;
}

// Remove another admin's access. Their login account is kept.
// reason is why they were removed; it is kept in the audit log.
// They are also suspended, and their unfinished complaints go back to
// "not assigned".
export async function deleteAdmin(adminId: string, reason: string): Promise<void> {
  await archiveRecord("admins", adminId, reason);
}

// Active admins, A to Z, for "pick an admin" lists (e.g. a branch
// manager). Without "admins.read" the list only has the signed-in admin.
export interface AdminChoice {
  id: string;
  full_name: string;
}

export async function fetchAdminChoices(): Promise<AdminChoice[]> {
  const { data, error } = await supabase
    .from("admins")
    .select("id, full_name")
    .eq("status", "active")
    .is("deleted_at", null)
    .order("full_name");
  if (error) {
    throw new Error(error.message);
  }
  return data as AdminChoice[];
}

// "" -> null, other text trimmed.
function emptyToNull(value: string): string | null {
  const text = value.trim();
  if (text === "") {
    return null;
  }
  return text;
}

// ----- One admin's page -----

// One admin, archived ones too. null if there is none (or you can't see it).
export async function fetchAdminById(adminId: string): Promise<AdminWithRole | null> {
  const { data, error } = await supabase
    .from("admins")
    .select(ADMIN_SELECT)
    .eq("id", adminId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as AdminWithRole | null;
}

// A permission an admin has, and where it comes from.
export interface AdminPermission {
  key: string;
  group_name: string;
  description: string;
  // null = from their role; otherwise temporary access that ends then.
  temporaryUntil: string | null;
}

interface RolePermissionQueryRow {
  permission: { key: string; group_name: string; description: string } | null;
}

interface TemporaryPermissionQueryRow {
  ends_at: string;
  permission: { key: string; group_name: string; description: string } | null;
}

// What this admin can do: their role's permissions, plus temporary
// access running right now. Only the super admin can see other
// admins' temporary access, so for everyone else that part is empty.
export async function fetchAdminPermissions(
  roleId: string | null,
  adminId: string,
): Promise<AdminPermission[]> {
  const result: AdminPermission[] = [];

  if (roleId !== null) {
    const { data, error } = await supabase
      .from("role_permissions")
      .select("permission:permissions(key, group_name, description)")
      .eq("role_id", roleId);
    if (error) {
      throw new Error(error.message);
    }
    for (const row of data as unknown as RolePermissionQueryRow[]) {
      if (row.permission !== null) {
        result.push({ ...row.permission, temporaryUntil: null });
      }
    }
  }

  const now = dayjs().toISOString();
  const { data, error } = await supabase
    .from("temporary_access")
    .select("ends_at, permission:permissions(key, group_name, description)")
    .eq("admin_id", adminId)
    .is("revoked_at", null)
    .lte("starts_at", now)
    .gt("ends_at", now);
  if (error) {
    throw new Error(error.message);
  }
  for (const row of data as unknown as TemporaryPermissionQueryRow[]) {
    if (row.permission === null) {
      continue;
    }
    const permissionKey = row.permission.key;
    // Already in their role: the temporary access adds nothing.
    if (!result.some((item) => item.key === permissionKey)) {
      result.push({ ...row.permission, temporaryUntil: row.ends_at });
    }
  }

  result.sort((a, b) => a.key.localeCompare(b.key));
  return result;
}

// The latest changes this admin made (needs logs.read).
export async function fetchAdminActivity(adminId: string, limit: number): Promise<AuditLog[]> {
  const { data, error } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("actor_id", adminId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    throw new Error(error.message);
  }
  return data as AuditLog[];
}
