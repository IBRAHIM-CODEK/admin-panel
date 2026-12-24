// ---------------------------------------------------------------------
// All database calls for the "users" table (the app's customers).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { archiveRecord } from "@/services/archiveService";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type {
  AppUser,
  CarRegistrationState,
  Complaint,
  UserDevice,
  UserStatus,
  VerificationRequest,
  VerificationStatus,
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
  // "" = not entered
  licence_number: string;
  licence_state: CarRegistrationState | "";
  licence_expiry: string;
  date_of_birth: string;
}

// Load one page of users that match the filters, newest first.
export async function fetchUsers(filters: UserFilters): Promise<PagedResult<AppUser>> {
  let query = supabase.from("users").select("*", { count: "exact" }).is("deleted_at", null);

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
    licence_number: emptyToNull(input.licence_number.toUpperCase()),
    licence_state: emptyToNull(input.licence_state),
    licence_expiry: emptyToNull(input.licence_expiry),
    date_of_birth: emptyToNull(input.date_of_birth),
  };
}

// An empty text box is saved as null.
function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  return trimmed;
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
  await archiveRecord("users", userId, reason);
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

// --- Finding one user (the "pick a user" box on many forms) ---

// The most matches the search shows.
const USER_SEARCH_LIMIT = 8;

// A user id looks like 3b1f7bce-3b30-4780-810a-0efc5e8cedb1.
const USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const USER_SUMMARY_COLUMNS = "id, full_name, email, phone, status, verification_status";

// What the picker needs to show a person.
export interface UserSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  verification_status: VerificationStatus;
}

// Find users by name, email or phone. A pasted user id finds exactly
// that user. activeOnly leaves out suspended and banned users.
export async function searchUsers(text: string, activeOnly: boolean): Promise<UserSummary[]> {
  const search = cleanSearchText(text);
  if (search === "") {
    return [];
  }

  let query = supabase.from("users").select(USER_SUMMARY_COLUMNS).is("deleted_at", null);
  if (USER_ID_PATTERN.test(search)) {
    query = query.eq("id", search);
  } else {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  }
  if (activeOnly) {
    query = query.eq("status", "active");
  }

  const { data, error } = await query.order("full_name").limit(USER_SEARCH_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as UserSummary[];
}

// One user by id, or null if there is none.
export async function fetchUserSummary(userId: string): Promise<UserSummary | null> {
  const { data, error } = await supabase
    .from("users")
    .select(USER_SUMMARY_COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as UserSummary | null;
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
    .is("deleted_at", null)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(RECENT_ITEMS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as UserComplaint[];
}
