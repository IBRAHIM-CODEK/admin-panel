// ---------------------------------------------------------------------
// Database calls for staff: the workers at the branches who don't use
// the panel. "Delete" archives them (see archiveService.ts).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { archiveRecord } from "@/services/archiveService";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { EmploymentType, StaffJob, StaffMember, StaffStatus } from "@/types/database";

// A staff member plus their branch name.
export interface StaffRow extends StaffMember {
  branch: { name: string } | null;
}

const STAFF_SELECT = "*, branch:branches(name)";

export interface StaffFilters {
  // Name, email or phone
  search: string;
  // Branch id, "none" (no branch) or "" (any)
  branchId: string;
  // A job, or "" for any
  job: string;
  // An employment type, or "" for any
  employmentType: string;
  // "current" (working or on leave), "all", or one status
  status: string;
  page: number;
}

export async function fetchStaff(filters: StaffFilters): Promise<PagedResult<StaffRow>> {
  let query = supabase
    .from("staff")
    .select(STAFF_SELECT, { count: "exact" })
    .is("deleted_at", null);

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  }
  if (filters.branchId === "none") {
    query = query.is("branch_id", null);
  } else if (filters.branchId !== "") {
    query = query.eq("branch_id", filters.branchId);
  }
  if (filters.job !== "") {
    query = query.eq("job", filters.job);
  }
  if (filters.employmentType !== "") {
    query = query.eq("employment_type", filters.employmentType);
  }
  if (filters.status === "current") {
    query = query.in("status", ["active", "on_leave"]);
  } else if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  query = query
    .order("full_name")
    .order("id")
    .range(firstRow, firstRow + PAGE_SIZE - 1);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }
  let total = 0;
  if (count !== null) {
    total = count;
  }
  return { rows: data as StaffRow[], total: total };
}

// One staff member (archived ones too, for the Archive page's link).
export async function fetchStaffById(staffId: string): Promise<StaffRow | null> {
  const { data, error } = await supabase
    .from("staff")
    .select(STAFF_SELECT)
    .eq("id", staffId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as StaffRow | null;
}

// The people working at a branch (not those who left), for its page.
export async function fetchStaffForBranch(branchId: string): Promise<StaffMember[]> {
  const { data, error } = await supabase
    .from("staff")
    .select("*")
    .eq("branch_id", branchId)
    .in("status", ["active", "on_leave"])
    .is("deleted_at", null)
    .order("job")
    .order("full_name");
  if (error) {
    throw new Error(error.message);
  }
  return data as StaffMember[];
}

// The values the form sends. Empty boxes are "".
export interface StaffInput {
  full_name: string;
  email: string;
  phone: string;
  // "" = not tied to one branch
  branch_id: string;
  job: StaffJob;
  duties: string;
  employment_type: EmploymentType;
  employer: string;
  status: StaffStatus;
  start_date: string;
  end_date: string;
  licence_number: string;
  licence_expiry: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  notes: string;
}

// "" -> null, other text trimmed.
function emptyToNull(value: string): string | null {
  const text = value.trim();
  if (text === "") {
    return null;
  }
  return text;
}

function toDatabaseRow(input: StaffInput) {
  return {
    full_name: input.full_name.trim(),
    email: emptyToNull(input.email),
    phone: emptyToNull(input.phone),
    branch_id: emptyToNull(input.branch_id),
    job: input.job,
    duties: emptyToNull(input.duties),
    employment_type: input.employment_type,
    employer: emptyToNull(input.employer),
    status: input.status,
    start_date: input.start_date,
    end_date: emptyToNull(input.end_date),
    licence_number: emptyToNull(input.licence_number),
    licence_expiry: emptyToNull(input.licence_expiry),
    emergency_contact_name: emptyToNull(input.emergency_contact_name),
    emergency_contact_phone: emptyToNull(input.emergency_contact_phone),
    notes: emptyToNull(input.notes),
  };
}

// Returns the new staff member's id.
export async function createStaff(input: StaffInput): Promise<string> {
  const { data, error } = await supabase
    .from("staff")
    .insert(toDatabaseRow(input))
    .select("id")
    .single();
  if (error) {
    throw new Error(explainStaffError(error.message));
  }
  return (data as { id: string }).id;
}

export async function updateStaff(
  staffId: string,
  input: StaffInput,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("staff")
    .update(toDatabaseRow(input))
    .eq("id", staffId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(explainStaffError(error.message));
  }
}

// "Delete": moves them to the Archive.
export async function archiveStaff(staffId: string, reason: string): Promise<void> {
  await archiveRecord("staff", staffId, reason);
}

// The database's messages for its rules are technical. Say them plainly.
function explainStaffError(message: string): string {
  if (message.includes("staff_email_key")) {
    return "Someone else on the staff list already uses this email.";
  }
  if (message.includes("staff_drivers_need_licence")) {
    return "Drivers and valets need a driver licence number and expiry date.";
  }
  if (message.includes("staff_contract_needs_end")) {
    return "A contract needs an end date.";
  }
  if (message.includes("staff_left_needs_end")) {
    return "Someone who has left needs their last day as the end date.";
  }
  if (message.includes("staff_end_after_start")) {
    return "The end date can't be before the start date.";
  }
  return message;
}
