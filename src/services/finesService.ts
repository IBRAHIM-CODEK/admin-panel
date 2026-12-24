// ---------------------------------------------------------------------
// Database calls for traffic fines and tolls (table traffic_fines).
// When a fine is saved the database finds the rental (and customer)
// that had the car at that moment.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { FineOffenceType, FineStatus, TrafficFine } from "@/types/database";

// A fine plus the car plate, booking number and customer name.
export interface FineRow extends TrafficFine {
  car: { plate_number: string } | null;
  booking: { booking_number: string } | null;
  customer: { full_name: string } | null;
}

const FINE_SELECT =
  "*, car:cars(plate_number), booking:bookings(booking_number), customer:users(full_name)";

export interface FineFilters {
  // Notice number or issuer
  search: string;
  // "all", "open" (received or disputed) or one status
  status: string;
  page: number;
}

// Fines that still need someone to act.
const OPEN_STATUSES: FineStatus[] = ["received", "disputed"];

export async function fetchFines(filters: FineFilters): Promise<PagedResult<FineRow>> {
  let query = supabase.from("traffic_fines").select(FINE_SELECT, { count: "exact" });

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`notice_number.ilike.%${search}%,issuer.ilike.%${search}%`);
  }

  if (filters.status === "open") {
    query = query.in("status", OPEN_STATUSES);
  } else if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  query = query
    .order("offence_at", { ascending: false })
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
  return { rows: data as FineRow[], total: total };
}

export interface FineInput {
  car_id: string;
  // ISO date and time
  offence_at: string;
  offence_type: FineOffenceType;
  issuer: string;
  notice_number: string;
  amount: number;
  // "" = not given
  due_date: string;
  notes: string;
}

function toDatabaseRow(input: FineInput) {
  let dueDate: string | null = input.due_date;
  if (dueDate === "") {
    dueDate = null;
  }
  let notes: string | null = input.notes.trim();
  if (notes === "") {
    notes = null;
  }
  return {
    car_id: input.car_id,
    offence_at: input.offence_at,
    offence_type: input.offence_type,
    issuer: input.issuer.trim(),
    notice_number: input.notice_number.trim(),
    amount: input.amount,
    due_date: dueDate,
    notes: notes,
  };
}

// Returns the saved fine, so the page can say which rental it matched.
export async function createFine(input: FineInput): Promise<FineRow> {
  const { data, error } = await supabase
    .from("traffic_fines")
    .insert(toDatabaseRow(input))
    .select(FINE_SELECT)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as FineRow;
}

export async function updateFine(fineId: string, input: FineInput, reason: string): Promise<void> {
  const { error } = await supabase
    .from("traffic_fines")
    .update(toDatabaseRow(input))
    .eq("id", fineId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// nominated, paid_by_business, disputed, cancelled or back to received.
// ("charged" only happens through chargeFineToCustomer.)
export async function setFineStatus(
  fineId: string,
  status: FineStatus,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("traffic_fines")
    .update({ status: status })
    .eq("id", fineId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// Add the fine plus the admin fee to the rental's extra charges.
export async function chargeFineToCustomer(fineId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .rpc("charge_fine_to_customer", { fine_id: fineId })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}
