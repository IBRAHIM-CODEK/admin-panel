// ---------------------------------------------------------------------
// All database calls for complaints: the "complaints" table, its
// history ("complaint_activity") and the functions that go with them.
// Every complaint is about one car.
// Every function throws an Error with Supabase's message if it fails.
//
// Who may change what (the database checks this too):
//   complaints.write    raise, edit the priority, delete
//   complaints.assign   choose who handles a complaint
//   complaints.resolve  the assignee changes the status and resolution
//                       note, adds notes and contacts the customer
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { archiveRecord } from "@/services/archiveService";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type {
  BookingStatus,
  Complaint,
  ComplaintActivity,
  ComplaintPriority,
  ComplaintStaff,
  ComplaintStatus,
} from "@/types/database";
import type { PagedResult } from "@/types/lists";

// Values of the "Assigned to" filter.
//   all     every complaint
//   me      assigned to the signed-in admin
//   nobody  not assigned yet
export type ComplaintAssignedFilter = "all" | "me" | "nobody";

// The filters a complaints page can apply.
export interface ComplaintFilters {
  search: string;
  // "all" or one of the complaint statuses
  status: string;
  // "all" or one of the priorities
  priority: string;
  assigned: ComplaintAssignedFilter;
  page: number;
}

// A complaint plus the car, customer and booking it links to. Supabase fills
// these in from the "embedded" parts of the select below.
// The assignee's name comes from fetchComplaintStaff(), because admins
// without "admins.read" can't read the admins table.
export interface ComplaintRow extends Complaint {
  car: { plate_number: string } | null;
  user: { full_name: string; email: string | null; phone: string | null } | null;
  // Only for complaints made on the website. Null when there is none, or
  // when this admin can't read bookings.
  booking: { booking_number: string; status: BookingStatus } | null;
}

// The related rows we ask Supabase to include with every complaint.
const COMPLAINT_SELECT =
  "*, car:cars(plate_number), user:users(full_name, email, phone), booking:bookings(booking_number, status)";

// Complaints that still need work.
export const OPEN_COMPLAINT_STATUSES: ComplaintStatus[] = ["open", "in_progress"];

// Finished complaints. Saving one of these statuses also unassigns the
// complaint (the database does it), so it leaves the assignee's list.
export const FINISHED_COMPLAINT_STATUSES: ComplaintStatus[] = ["resolved", "closed"];

// Load one page of complaints that match the filters.
// myAdminId is needed for the "Assigned to me" filter.
export async function fetchComplaints(
  filters: ComplaintFilters,
  myAdminId: string,
): Promise<PagedResult<ComplaintRow>> {
  let query = supabase
    .from("complaints")
    .select(COMPLAINT_SELECT, { count: "exact" })
    .is("deleted_at", null);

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

  if (filters.assigned === "me") {
    query = query.eq("assigned_admin_id", myAdminId);
  } else if (filters.assigned === "nobody") {
    query = query.is("assigned_admin_id", null);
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

// The complaints assigned to this admin that still need work, most
// urgent first (for the Home page).
export async function fetchMyOpenComplaints(
  myAdminId: string,
  limit: number,
): Promise<PagedResult<ComplaintRow>> {
  const { data, error, count } = await supabase
    .from("complaints")
    .select(COMPLAINT_SELECT, { count: "exact" })
    .is("deleted_at", null)
    .eq("assigned_admin_id", myAdminId)
    .in("status", OPEN_COMPLAINT_STATUSES)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }
  return { rows: data as ComplaintRow[], total: total };
}

// How many complaints assigned to this admin still need work
// (the number next to "Complaints" in the sidebar).
export async function countMyOpenComplaints(myAdminId: string): Promise<number> {
  const { count, error } = await supabase
    .from("complaints")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null)
    .eq("assigned_admin_id", myAdminId)
    .in("status", OPEN_COMPLAINT_STATUSES);
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

// Every admin's name, and whether they can be assigned a complaint.
export async function fetchComplaintStaff(): Promise<ComplaintStaff[]> {
  const { data, error } = await supabase.rpc("complaint_staff");
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintStaff[];
}

// The values the "Triage" form sends. A field is only sent when the
// admin may change it (undefined = leave it as it is).
export interface ComplaintTriageInput {
  priority?: ComplaintPriority;
  // null means "nobody assigned".
  assigned_admin_id?: string | null;
}

// Change the priority and/or the assignee.
export async function updateComplaintTriage(
  complaintId: string,
  input: ComplaintTriageInput,
  reason: string,
): Promise<ComplaintRow> {
  const { data, error } = await supabase
    .from("complaints")
    .update(input)
    .eq("id", complaintId)
    .select(COMPLAINT_SELECT)
    .single()
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintRow;
}

// The values the "Work on this complaint" form sends.
export interface ComplaintWorkInput {
  status: ComplaintStatus;
  resolution_note: string;
}

// Change the status and resolution note (the assignee's job).
// resolved_at is filled in by the database when the status is resolved/closed.
export async function updateComplaintWork(
  complaintId: string,
  input: ComplaintWorkInput,
  reason: string,
): Promise<ComplaintRow> {
  // An empty note is saved as null.
  let resolutionNote: string | null = input.resolution_note.trim();
  if (resolutionNote === "") {
    resolutionNote = null;
  }

  const { data, error } = await supabase
    .from("complaints")
    .update({ status: input.status, resolution_note: resolutionNote })
    .eq("id", complaintId)
    .select(COMPLAINT_SELECT)
    .single()
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintRow;
}

export async function deleteComplaint(complaintId: string, reason: string): Promise<void> {
  await archiveRecord("complaints", complaintId, reason);
}

// The history of a complaint, oldest first.
export async function fetchComplaintActivity(complaintId: string): Promise<ComplaintActivity[]> {
  const { data, error } = await supabase
    .from("complaint_activity")
    .select("*")
    .eq("complaint_id", complaintId)
    .order("created_at", { ascending: true })
    .order("id");
  if (error) {
    throw new Error(error.message);
  }
  return data as ComplaintActivity[];
}

// Add a note to the history. The database fills in who wrote it.
export async function addComplaintNote(complaintId: string, note: string): Promise<void> {
  const { error } = await supabase
    .from("complaint_activity")
    .insert({ complaint_id: complaintId, kind: "note", body: note.trim() });
  if (error) {
    throw new Error(error.message);
  }
}

// Send the customer who raised the complaint an in-app notification.
// It is also written in the complaint's history.
export async function notifyComplaintCustomer(
  complaintId: string,
  title: string,
  body: string,
): Promise<void> {
  const { error } = await supabase.rpc("notify_complaint_customer", {
    target_complaint_id: complaintId,
    message_title: title.trim(),
    message_body: body.trim(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

// The values the "Raise complaint" form sends.
export interface ComplaintInput {
  // The customer who complained, or "" for one raised by staff.
  user_id: string;
  car_id: string;
  title: string;
  description: string;
  priority: ComplaintPriority;
}

// Raise a complaint for a customer (or for staff). It starts as open.
export async function createComplaint(input: ComplaintInput): Promise<void> {
  let userId: string | null = input.user_id;
  if (userId === "") {
    userId = null;
  }

  const { error } = await supabase.from("complaints").insert({
    user_id: userId,
    car_id: input.car_id,
    title: input.title.trim(),
    description: input.description.trim(),
    priority: input.priority,
  });
  if (error) {
    throw new Error(error.message);
  }
}
