// ---------------------------------------------------------------------
// All database calls for the "users" table (the app's customers).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type {
  AppUser,
  Complaint,
  UserDevice,
  UserStatus,
  VerificationRequest,
} from "@/types/database";
import type { PagedResult } from "@/types/lists";

// How many complaints the user details page shows.
const RECENT_ITEMS_LIMIT = 10;

// The filters the All users page can apply.
export interface UserFilters {
  search: string;
  // "all" or one of the user statuses
  status: string;
  // "all" or one of the verification statuses
  verification: string;
  page: number;
}

// The values the create/edit form sends.
export interface UserInput {
  full_name: string;
  email: string;
  phone: string;
  city: string;
  status: UserStatus;
}

// Load one page of users that match the filters, newest first.
export async function fetchUsers(filters: UserFilters): Promise<PagedResult<AppUser>> {
  let query = supabase.from("users").select("*", { count: "exact" });

  // Search by name or email.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.verification !== "all") {
    query = query.eq("verification_status", filters.verification);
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

  return { rows: data as AppUser[], total: total };
}

// Load a single user by id.
export async function fetchUserById(userId: string): Promise<AppUser> {
  const { data, error } = await supabase.from("users").select("*").eq("id", userId).single();
  if (error) {
    throw new Error(error.message);
  }
  return data as AppUser;
}

// Empty text boxes are saved as null, not as "".
function toDatabaseRow(input: UserInput) {
  let phone: string | null = input.phone.trim();
  if (phone === "") {
    phone = null;
  }

  let city: string | null = input.city.trim();
  if (city === "") {
    city = null;
  }

  return {
    full_name: input.full_name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: phone,
    city: city,
    status: input.status,
  };
}

export async function createUser(input: UserInput): Promise<AppUser> {
  const { data, error } = await supabase
    .from("users")
    .insert(toDatabaseRow(input))
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as AppUser;
}

// reason is why the admin made the change; it is kept in the audit log.
export async function updateUser(
  userId: string,
  input: UserInput,
  reason: string,
): Promise<AppUser> {
  const { data, error } = await supabase
    .from("users")
    .update(toDatabaseRow(input))
    .eq("id", userId)
    .select()
    .single()
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as AppUser;
}

// reason is why the admin deleted the user; it is kept in the audit log.
export async function deleteUser(userId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from("users")
    .delete()
    .eq("id", userId)
    .select("id")
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// Verification requests this user has sent, newest first.
export async function fetchVerificationsForUser(userId: string): Promise<VerificationRequest[]> {
  const { data, error } = await supabase
    .from("verification_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data as VerificationRequest[];
}

// The phones this user runs the customer app on, last opened first.
export async function fetchDevicesForUser(userId: string): Promise<UserDevice[]> {
  const { data, error } = await supabase
    .from("user_devices")
    .select("*")
    .eq("user_id", userId)
    .order("last_seen_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data as UserDevice[];
}

// A complaint with the plate of the car it is about.
export interface UserComplaint extends Complaint {
  car: { plate_number: string } | null;
}

// Complaints this user has made, newest first (only the latest few).
export async function fetchComplaintsByUser(userId: string): Promise<UserComplaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*, car:cars(plate_number)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(RECENT_ITEMS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as UserComplaint[];
}
