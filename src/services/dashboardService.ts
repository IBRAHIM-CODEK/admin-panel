// ---------------------------------------------------------------------
// Numbers and short lists for the Home dashboard.
// Counts use { head: true } so Supabase returns only the count, no rows.
// Row Level Security still applies: if your role can't read a table,
// its count comes back as 0.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { supabase } from "@/lib/supabaseClient";
import { isArchivableTable } from "@/services/archiveService";
import type { Booking, Complaint, VerificationRequest } from "@/types/database";

// How many rows the two short lists on the dashboard show.
const DASHBOARD_LIST_SIZE = 5;

// How many pickups, and how many returns, "Today at the counter" shows.
const TODAY_AT_COUNTER_LIST_SIZE = 8;

// A booking waiting to be picked up is "pending" or "confirmed".
// A booking whose car is out with the customer is "active".
const WAITING_FOR_PICKUP_STATUSES = ["pending", "confirmed"];
const CAR_OUT_STATUSES = ["active"];

// Midnight at the start of today and of tomorrow, in the admin's own
// time zone, as ISO text for the database.
function getTodayRange(): { startOfToday: string; startOfTomorrow: string } {
  const startOfToday = dayjs().startOf("day");
  const startOfTomorrow = startOfToday.add(1, "day");
  return {
    startOfToday: startOfToday.toISOString(),
    startOfTomorrow: startOfTomorrow.toISOString(),
  };
}

// Count every row in a table.
async function countAllRows(tableName: string): Promise<number> {
  let query = supabase.from(tableName).select("*", { count: "exact", head: true });
  if (isArchivableTable(tableName)) {
    query = query.is("deleted_at", null);
  }
  const { count, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

// Count the rows in a table whose status is one of `statuses`.
async function countRowsWithStatus(tableName: string, statuses: string[]): Promise<number> {
  let query = supabase
    .from(tableName)
    .select("*", { count: "exact", head: true })
    .in("status", statuses);
  if (isArchivableTable(tableName)) {
    query = query.is("deleted_at", null);
  }
  const { count, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

// Count the bookings in one of `statuses` whose pickup (or return,
// depending on `timeColumn`) is today.
async function countBookingsToday(
  statuses: string[],
  timeColumn: "pickup_at" | "return_at",
): Promise<number> {
  const { startOfToday, startOfTomorrow } = getTodayRange();
  const { count, error } = await supabase
    .from("bookings")
    .select("*", { count: "exact", head: true })
    .in("status", statuses)
    .gte(timeColumn, startOfToday)
    .lt(timeColumn, startOfTomorrow);
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

// Count the cars that are out and should already be back.
async function countOverdueBookings(): Promise<number> {
  const now = dayjs().toISOString();
  const { count, error } = await supabase
    .from("bookings")
    .select("*", { count: "exact", head: true })
    .in("status", CAR_OUT_STATUSES)
    .lt("return_at", now);
  if (error) {
    throw new Error(error.message);
  }
  if (count === null) {
    return 0;
  }
  return count;
}

export interface DashboardCounts {
  totalUsers: number;
  pendingVerifications: number;
  carsInUse: number;
  totalCars: number;
  openComplaints: number;
  openQueries: number;
  // Rentals
  pickupsToday: number;
  returnsToday: number;
  rentalsOut: number;
  overdueReturns: number;
}

// Which parts of the dashboard the admin's role can read. Parts it
// can't read are skipped, so we don't run queries that would return 0.
export interface DashboardAccess {
  users: boolean;
  verification: boolean;
  cars: boolean;
  complaints: boolean;
  queries: boolean;
  bookings: boolean;
  payments: boolean;
}

export async function fetchDashboardCounts(access: DashboardAccess): Promise<DashboardCounts> {
  // Each request starts straight away and they all run at the same time.
  // We only wait for them below, so this takes as long as the slowest
  // one instead of all of them added together.
  let totalUsersRequest = Promise.resolve(0);
  if (access.users) {
    totalUsersRequest = countAllRows("users");
  }

  let pendingVerificationsRequest = Promise.resolve(0);
  if (access.verification) {
    pendingVerificationsRequest = countRowsWithStatus("verification_requests", ["pending"]);
  }

  let carsInUseRequest = Promise.resolve(0);
  let totalCarsRequest = Promise.resolve(0);
  if (access.cars) {
    carsInUseRequest = countRowsWithStatus("cars", ["in_use"]);
    totalCarsRequest = countAllRows("cars");
  }

  let openComplaintsRequest = Promise.resolve(0);
  if (access.complaints) {
    openComplaintsRequest = countRowsWithStatus("complaints", ["open", "in_progress"]);
  }

  let openQueriesRequest = Promise.resolve(0);
  if (access.queries) {
    openQueriesRequest = countRowsWithStatus("car_queries", ["open"]);
  }

  let pickupsTodayRequest = Promise.resolve(0);
  let returnsTodayRequest = Promise.resolve(0);
  let rentalsOutRequest = Promise.resolve(0);
  let overdueReturnsRequest = Promise.resolve(0);
  if (access.bookings) {
    pickupsTodayRequest = countBookingsToday(WAITING_FOR_PICKUP_STATUSES, "pickup_at");
    returnsTodayRequest = countBookingsToday(CAR_OUT_STATUSES, "return_at");
    rentalsOutRequest = countRowsWithStatus("bookings", CAR_OUT_STATUSES);
    overdueReturnsRequest = countOverdueBookings();
  }

  // Wait until every count has finished. If one fails, this throws.
  await Promise.all([
    totalUsersRequest,
    pendingVerificationsRequest,
    carsInUseRequest,
    totalCarsRequest,
    openComplaintsRequest,
    openQueriesRequest,
    pickupsTodayRequest,
    returnsTodayRequest,
    rentalsOutRequest,
    overdueReturnsRequest,
  ]);

  // All finished, so these just read the results.
  const totalUsers = await totalUsersRequest;
  const pendingVerifications = await pendingVerificationsRequest;
  const carsInUse = await carsInUseRequest;
  const totalCars = await totalCarsRequest;
  const openComplaints = await openComplaintsRequest;
  const openQueries = await openQueriesRequest;
  const pickupsToday = await pickupsTodayRequest;
  const returnsToday = await returnsTodayRequest;
  const rentalsOut = await rentalsOutRequest;
  const overdueReturns = await overdueReturnsRequest;

  return {
    totalUsers: totalUsers,
    pendingVerifications: pendingVerifications,
    carsInUse: carsInUse,
    totalCars: totalCars,
    openComplaints: openComplaints,
    openQueries: openQueries,
    pickupsToday: pickupsToday,
    returnsToday: returnsToday,
    rentalsOut: rentalsOut,
    overdueReturns: overdueReturns,
  };
}

// An open complaint with the plate of the car it is about.
export interface DashboardComplaint extends Complaint {
  car: { plate_number: string } | null;
}

// The newest complaints that still need work.
// Returns an empty list when the admin may not read complaints.
export async function fetchRecentOpenComplaints(allowed: boolean): Promise<DashboardComplaint[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("complaints")
    .select("*, car:cars(plate_number)")
    .is("deleted_at", null)
    .in("status", ["open", "in_progress"])
    .order("created_at", { ascending: false })
    .limit(DASHBOARD_LIST_SIZE);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardComplaint[];
}

// A pending verification request with the user's name.
export interface DashboardVerification extends VerificationRequest {
  user: { full_name: string } | null;
}

// The pending requests that have waited the longest.
// Returns an empty list when the admin may not read verification requests.
export async function fetchOldestPendingVerifications(
  allowed: boolean,
): Promise<DashboardVerification[]> {
  if (!allowed) {
    return [];
  }

  const { data, error } = await supabase
    .from("verification_requests")
    .select("*, user:users(full_name)")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(DASHBOARD_LIST_SIZE);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardVerification[];
}

// A booking on the "Today at the counter" card, plus who is renting
// which car and at which branches.
export interface DashboardBooking extends Booking {
  customer: { full_name: string } | null;
  car: { plate_number: string } | null;
  pickup_branch: { name: string } | null;
  return_branch: { name: string } | null;
}

// "branches!pickup_branch_id" means "the branch in pickup_branch_id",
// because a booking links to the branches table twice.
const DASHBOARD_BOOKING_SELECT =
  "*, customer:users(full_name), car:cars(plate_number), pickup_branch:branches!pickup_branch_id(name), return_branch:branches!return_branch_id(name)";

// Cars to hand over today, earliest first.
// Returns an empty list when the admin may not read bookings.
export async function fetchTodaysPickups(allowed: boolean): Promise<DashboardBooking[]> {
  if (!allowed) {
    return [];
  }

  const { startOfToday, startOfTomorrow } = getTodayRange();
  const { data, error } = await supabase
    .from("bookings")
    .select(DASHBOARD_BOOKING_SELECT)
    .in("status", WAITING_FOR_PICKUP_STATUSES)
    .gte("pickup_at", startOfToday)
    .lt("pickup_at", startOfTomorrow)
    .order("pickup_at", { ascending: true })
    .limit(TODAY_AT_COUNTER_LIST_SIZE);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardBooking[];
}

// Cars due back today, earliest first.
// Returns an empty list when the admin may not read bookings.
export async function fetchTodaysReturns(allowed: boolean): Promise<DashboardBooking[]> {
  if (!allowed) {
    return [];
  }

  const { startOfToday, startOfTomorrow } = getTodayRange();
  const { data, error } = await supabase
    .from("bookings")
    .select(DASHBOARD_BOOKING_SELECT)
    .in("status", CAR_OUT_STATUSES)
    .gte("return_at", startOfToday)
    .lt("return_at", startOfTomorrow)
    .order("return_at", { ascending: true })
    .limit(TODAY_AT_COUNTER_LIST_SIZE);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardBooking[];
}
