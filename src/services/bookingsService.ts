// ---------------------------------------------------------------------
// All database calls for the "bookings" table (rentals).
//
// The database does the important work itself: it works out the price,
// gives each booking its number, refuses double bookings, and updates
// the car when it is picked up or returned. These functions only send
// what the admin typed or clicked.
// Every change to an existing booking needs the admin's reason, which
// the database keeps in the audit log (see src/lib/changeReason.ts).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { Booking, BookingStatus, VerificationStatus } from "@/types/database";

// The filters the Bookings page can apply.
export interface BookingFilters {
  // Part of a booking number, e.g. "123" finds BK-000123.
  search: string;
  // "all" or one of the booking statuses
  status: string;
  // "all", "pickup_today", "return_today" or "overdue"
  timing: string;
  page: number;
}

// A booking plus the names of the customer, car and branches.
// Supabase fills these in from the "embedded" parts of the select below.
export interface BookingRow extends Booking {
  customer: { full_name: string; email: string; verification_status: string } | null;
  car: { plate_number: string; make: string; model: string } | null;
  pickup_branch: { name: string } | null;
  return_branch: { name: string } | null;
}

// The related rows we ask Supabase to include with every booking.
// "branches!pickup_branch_id" means "the branch in pickup_branch_id",
// because a booking links to the branches table twice.
const BOOKING_SELECT =
  "*, customer:users(full_name, email, verification_status), car:cars(plate_number, make, model), pickup_branch:branches!pickup_branch_id(name), return_branch:branches!return_branch_id(name)";

// How many bookings the car and customer pages show.
const RECENT_BOOKINGS_LIMIT = 10;

// Midnight at the start of today and of tomorrow, as ISO text.
function getTodayRange(): { startOfToday: string; startOfTomorrow: string } {
  const startOfToday = dayjs().startOf("day");
  const startOfTomorrow = startOfToday.add(1, "day");
  return {
    startOfToday: startOfToday.toISOString(),
    startOfTomorrow: startOfTomorrow.toISOString(),
  };
}

// Load one page of bookings that match the filters.
export async function fetchBookings(filters: BookingFilters): Promise<PagedResult<BookingRow>> {
  let query = supabase.from("bookings").select(BOOKING_SELECT, { count: "exact" });

  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.ilike("booking_number", `%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const { startOfToday, startOfTomorrow } = getTodayRange();
  if (filters.timing === "pickup_today") {
    // Cars still to be collected today.
    query = query
      .in("status", ["pending", "confirmed"])
      .gte("pickup_at", startOfToday)
      .lt("pickup_at", startOfTomorrow);
  } else if (filters.timing === "return_today") {
    // Cars out now that are due back today.
    query = query
      .eq("status", "active")
      .gte("return_at", startOfToday)
      .lt("return_at", startOfTomorrow);
  } else if (filters.timing === "overdue") {
    // Cars out now that should already be back.
    query = query.eq("status", "active").lt("return_at", dayjs().toISOString());
  }

  // Soonest pickup first for the "today" filters, newest pickup first otherwise.
  let soonestFirst = false;
  if (filters.timing !== "all") {
    soonestFirst = true;
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("pickup_at", { ascending: soonestFirst })
    // Rows with the same pickup_at are sorted by id, so a row never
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

  return { rows: data as BookingRow[], total: total };
}

export async function fetchBookingById(bookingId: string): Promise<BookingRow> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("id", bookingId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as BookingRow;
}

// The newest bookings of one car (for the car details page).
export async function fetchBookingsForCar(carId: string): Promise<BookingRow[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("car_id", carId)
    .order("pickup_at", { ascending: false })
    .limit(RECENT_BOOKINGS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as BookingRow[];
}

// The newest bookings of one customer (for the user details page).
export async function fetchBookingsForUser(userId: string): Promise<BookingRow[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("user_id", userId)
    .order("pickup_at", { ascending: false })
    .limit(RECENT_BOOKINGS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as BookingRow[];
}

// ----- Creating and editing -----

// The values the create/edit form sends. Money and dates are text
// because that is what the form inputs give us.
export interface BookingInput {
  user_id: string;
  car_id: string;
  pickup_branch_id: string;
  return_branch_id: string;
  // From <input type="datetime-local">, e.g. "2026-12-24T09:00"
  pickup_at: string;
  return_at: string;
  status: BookingStatus;
  discount_amount: string;
  deposit_amount: string;
  notes: string;
}

// Turn the form values into a database row. The price per day is not
// sent: the database copies it from the car.
function toDatabaseRow(input: BookingInput) {
  let notes: string | null = input.notes.trim();
  if (notes === "") {
    notes = null;
  }

  let discount = 0;
  if (input.discount_amount.trim() !== "") {
    discount = Number(input.discount_amount);
  }

  let deposit = 0;
  if (input.deposit_amount.trim() !== "") {
    deposit = Number(input.deposit_amount);
  }

  return {
    user_id: input.user_id,
    car_id: input.car_id,
    pickup_branch_id: input.pickup_branch_id,
    return_branch_id: input.return_branch_id,
    // The browser's local time, turned into a full date with time zone.
    pickup_at: dayjs(input.pickup_at).toISOString(),
    return_at: dayjs(input.return_at).toISOString(),
    status: input.status,
    discount_amount: discount,
    deposit_amount: deposit,
    notes: notes,
  };
}

// Make a new booking. Returns its id, to open its page.
export async function createBooking(input: BookingInput): Promise<string> {
  const { data, error } = await supabase
    .from("bookings")
    .insert(toDatabaseRow(input))
    .select("id")
    .single();
  if (error) {
    throw new Error(explainBookingError(error.message));
  }
  const created = data as { id: string };
  return created.id;
}

// Change a booking that hasn't started yet. The customer can't change.
// `reason` is why the admin made the change (kept in the audit log).
export async function updateBooking(
  bookingId: string,
  input: BookingInput,
  reason: string,
): Promise<void> {
  const row = toDatabaseRow(input);
  const { error } = await supabase
    .from("bookings")
    .update({
      car_id: row.car_id,
      pickup_branch_id: row.pickup_branch_id,
      return_branch_id: row.return_branch_id,
      pickup_at: row.pickup_at,
      return_at: row.return_at,
      discount_amount: row.discount_amount,
      deposit_amount: row.deposit_amount,
      notes: row.notes,
    })
    .eq("id", bookingId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(explainBookingError(error.message));
  }
}

// The database's message for a double booking is technical. Say it plainly.
function explainBookingError(message: string): string {
  if (message.includes("bookings_no_double_booking")) {
    return "This car is already booked for some of those days. Pick other dates or another car.";
  }
  if (message.includes("bookings_dates_order")) {
    return "The return time must be after the pickup time.";
  }
  return message;
}

// ----- Status changes (the buttons on the booking page) -----
// Each one takes the admin's reason, which is kept in the audit log.
// When the car changes too (hand over / take back), the database logs
// that with the same reason, so it is only sent once.

async function updateBookingFields(
  bookingId: string,
  fields: object,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("bookings")
    .update(fields)
    .eq("id", bookingId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(explainBookingError(error.message));
  }
}

// pending -> confirmed
export async function confirmBooking(bookingId: string, reason: string): Promise<void> {
  await updateBookingFields(bookingId, { status: "confirmed" }, reason);
}

// The customer collects the car. The database marks the car "in use".
export async function pickUpBooking(
  bookingId: string,
  odometerOut: number,
  reason: string,
): Promise<void> {
  await updateBookingFields(bookingId, { status: "active", odometer_out: odometerOut }, reason);
}

// The customer brings the car back. The database marks the car
// "available" and saves the new odometer reading.
export async function returnBooking(
  bookingId: string,
  odometerIn: number,
  reason: string,
): Promise<void> {
  await updateBookingFields(bookingId, { status: "completed", odometer_in: odometerIn }, reason);
}

// The cancel reason is saved on the booking and is also the reason kept
// in the audit log, so the admin only types it once.
export async function cancelBooking(bookingId: string, reason: string): Promise<void> {
  const fields = { status: "cancelled", cancel_reason: reason.trim() };
  await updateBookingFields(bookingId, fields, reason);
}

// The customer never came to collect the car.
export async function markBookingNoShow(bookingId: string, reason: string): Promise<void> {
  await updateBookingFields(bookingId, { status: "no_show" }, reason);
}

// ----- Pickers for the booking form -----

// A customer to pick in the booking form.
export interface CustomerOption {
  id: string;
  full_name: string;
  email: string;
  // The booking form warns when the customer's licence isn't checked yet.
  verification_status: VerificationStatus;
}

// A car to pick in the booking form, with its price.
export interface CarOption {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  daily_rate: number;
}

// How many customers the dropdown lists.
const CUSTOMER_LIST_LIMIT = 500;

// Active customers, A to Z.
export async function fetchCustomerOptions(): Promise<CustomerOption[]> {
  const { data, error } = await supabase
    .from("users")
    .select("id, full_name, email, verification_status")
    .eq("status", "active")
    .order("full_name", { ascending: true })
    .limit(CUSTOMER_LIST_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as CustomerOption[];
}

// Every car that can be booked (not inactive), by plate.
export async function fetchBookableCars(): Promise<CarOption[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("id, plate_number, make, model, daily_rate")
    .neq("status", "inactive")
    .order("plate_number", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as CarOption[];
}
