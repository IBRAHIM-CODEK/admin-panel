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
import type { Admin, AdminStatus } from "@/types/database";
import type { PagedResult } from "@/types/lists";

// An admin row plus the name of its role (or null when no role is set).
export interface AdminWithRole extends Admin {
  role: { name: string } | null;
}

// The filters the All admins page can apply.
export interface AdminFilters {
  search: string;
  // "all" or one of the admin statuses
  status: string;
  page: number;
}

// The values the edit form sends. role_id is "" when no role is picked.
export interface AdminInput {
  role_id: string;
  status: AdminStatus;
}

// Load one page of admins that match the filters, newest first.
export async function fetchAdmins(filters: AdminFilters): Promise<PagedResult<AdminWithRole>> {
  let query = supabase
    .from("admins")
    .select("*, role:roles(name)", { count: "exact" })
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
  // An empty choice in the form means "no role".
  let roleId: string | null = input.role_id;
  if (roleId === "") {
    roleId = null;
  }

  const { data, error } = await supabase
    .from("admins")
    .update({ role_id: roleId, status: input.status })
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
