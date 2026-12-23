// ---------------------------------------------------------------------
// Numbers and short lists for the Home dashboard.
// Counts use { head: true } so Supabase returns only the count, no rows.
// Row Level Security still applies: if your role can't read a table,
// its count comes back as 0.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import type { Complaint, VerificationRequest } from "@/types/database";

// How many rows the two short lists on the dashboard show.
const DASHBOARD_LIST_SIZE = 5;

// Count every row in a table.
async function countAllRows(tableName: string): Promise<number> {
  const { count, error } = await supabase
    .from(tableName)
    .select("*", { count: "exact", head: true });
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
  const { count, error } = await supabase
    .from(tableName)
    .select("*", { count: "exact", head: true })
    .in("status", statuses);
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
}

// Which parts of the dashboard the admin's role can read. Parts it
// can't read are skipped, so we don't run queries that would return 0.
export interface DashboardAccess {
  users: boolean;
  verification: boolean;
  cars: boolean;
  complaints: boolean;
  queries: boolean;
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

  // Wait until every count has finished. If one fails, this throws.
  await Promise.all([
    totalUsersRequest,
    pendingVerificationsRequest,
    carsInUseRequest,
    totalCarsRequest,
    openComplaintsRequest,
    openQueriesRequest,
  ]);

  // All finished, so these just read the results.
  const totalUsers = await totalUsersRequest;
  const pendingVerifications = await pendingVerificationsRequest;
  const carsInUse = await carsInUseRequest;
  const totalCars = await totalCarsRequest;
  const openComplaints = await openComplaintsRequest;
  const openQueries = await openQueriesRequest;

  return {
    totalUsers: totalUsers,
    pendingVerifications: pendingVerifications,
    carsInUse: carsInUse,
    totalCars: totalCars,
    openComplaints: openComplaints,
    openQueries: openQueries,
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
