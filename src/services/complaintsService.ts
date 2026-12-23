// ---------------------------------------------------------------------
// All database calls for the "complaints" table.
// Car complaints and driver complaints live in the same table; the
// subject_type column ("car" or "driver") tells them apart.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/database";
import type {
  Admin,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintSubject,
  PagedResult,
} from "@/types/database";

// The filters a complaints page can apply.
export interface ComplaintFilters {
  search: string;
  // "all" or one of the complaint statuses
  status: string;
  // "all" or one of the priorities
  priority: string;
  page: number;
}

// A complaint plus the names of the car, driver, user and admin it links to.
// Supabase fills these in from the "embedded" parts of the select below.
export interface ComplaintRow extends Complaint {
  car: { plate_number: string } | null;
  driver: { full_name: string } | null;
  user: { full_name: string } | null;
  assigned_admin: { full_name: string; email: string } | null;
}

// The related rows we ask Supabase to include with every complaint.
const COMPLAINT_SELECT =
  "*, car:cars(plate_number), driver:drivers(full_name), user:users(full_name), assigned_admin:admins(full_name, email)";

// The values the "Update complaint" form sends.
export interface ComplaintUpdateInput {
  status: ComplaintStatus;
  priority: ComplaintPriority;
  // Empty string means "nobody assigned".
  assigned_admin_id: string;
  resolution_note: string;
}

// Load one page of car or driver complaints that match the filters.
export async function fetchComplaints(
  subjectType: ComplaintSubject,
  filters: ComplaintFilters,
): Promise<PagedResult<ComplaintRow>> {
  let query = supabase
    .from("complaints")
    .select(COMPLAINT_SELECT, { count: "exact" })
    .eq("subject_type", subjectType);

  // Search by title.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.ilike("title", `%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.priority !== "all") {
    query = query.eq("priority", filters.priority);
  }

  // Only ask for the rows on this page.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query.order("created_at", { ascending: false }).range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as ComplaintRow[], total: total };
}

// Load a single complaint (with its related names) by id.
export async function fetchComplaintById(complaintId: string): Promise<ComplaintRow> {
  const { data, error } = await supabase
    .from("complaints")
    .select(COMPLAINT_SELECT)
    .eq("id", complaintId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintRow;
}

// Save the status, priority, assignee and resolution note.
// resolved_at is filled in by the database when the status is resolved/closed.
export async function updateComplaint(
  complaintId: string,
  input: ComplaintUpdateInput,
): Promise<ComplaintRow> {
  // Empty values are saved as null.
  let assignedAdminId: string | null = input.assigned_admin_id;
  if (assignedAdminId === "") {
    assignedAdminId = null;
  }

  let resolutionNote: string | null = input.resolution_note.trim();
  if (resolutionNote === "") {
    resolutionNote = null;
  }

  const { data, error } = await supabase
    .from("complaints")
    .update({
      status: input.status,
      priority: input.priority,
      assigned_admin_id: assignedAdminId,
      resolution_note: resolutionNote,
    })
    .eq("id", complaintId)
    .select(COMPLAINT_SELECT)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintRow;
}

export async function deleteComplaint(complaintId: string): Promise<void> {
  const { error } = await supabase.from("complaints").delete().eq("id", complaintId);
  if (error) {
    throw new Error(error.message);
  }
}

// Active admins, for the "Assigned to" dropdown.
// Admins without "admins.read" only see their own row, which is fine.
export async function fetchActiveAdmins(): Promise<Admin[]> {
  const { data, error } = await supabase
    .from("admins")
    .select("*")
    .eq("status", "active")
    .order("full_name", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as Admin[];
}
