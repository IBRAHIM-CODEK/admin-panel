// ---------------------------------------------------------------------
// Numbers and short lists for the Home dashboard.
// Counts use { head: true } so Supabase returns only the count, no rows.
// Row Level Security still applies: if your role can't read a table,
// its count comes back as 0.
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import type { Complaint, VerificationRequest } from "@/types/database";

// Count rows in a table. If `values` is not empty, only rows whose
// `column` is one of those values are counted.
async function countRows(tableName: string, column: string, values: string[]): Promise<number> {
  let query = supabase.from(tableName).select("*", { count: "exact", head: true });
  if (values.length > 0) {
    query = query.in(column, values);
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

export interface DashboardCounts {
  totalUsers: number;
  pendingVerifications: number;
  activeDrivers: number;
  carsInUse: number;
  totalCars: number;
  openComplaints: number;
  openQueries: number;
}

// Each count is only asked for when the admin's role can read that
// table, so we don't run queries that would just return 0.
export interface DashboardAccess {
  users: boolean;
  verification: boolean;
  drivers: boolean;
  cars: boolean;
  complaints: boolean;
  queries: boolean;
}

// Same as countRows, but only asks the database when `allowed` is true.
// Otherwise it returns 0 straight away.
async function countRowsIfAllowed(
  allowed: boolean,
  tableName: string,
  column: string,
  values: string[],
): Promise<number> {
  if (!allowed) {
    return 0;
  }
  return countRows(tableName, column, values);
}

export async function fetchDashboardCounts(access: DashboardAccess): Promise<DashboardCounts> {
  // All counts are asked for at the same time and we wait for them
  // together. One after another would take about 7 times as long.
  const [
    totalUsers,
    pendingVerifications,
    activeDrivers,
    carsInUse,
    totalCars,
    openComplaints,
    openQueries,
  ] = await Promise.all([
    countRowsIfAllowed(access.users, "users", "status", []),
    countRowsIfAllowed(access.verification, "verification_requests", "status", ["pending"]),
    countRowsIfAllowed(access.drivers, "drivers", "status", ["active"]),
    countRowsIfAllowed(access.cars, "cars", "status", ["in_use"]),
    countRowsIfAllowed(access.cars, "cars", "status", []),
    countRowsIfAllowed(access.complaints, "complaints", "status", ["open", "in_progress"]),
    countRowsIfAllowed(access.queries, "car_queries", "status", ["open"]),
  ]);

  return {
    totalUsers,
    pendingVerifications,
    activeDrivers,
    carsInUse,
    totalCars,
    openComplaints,
    openQueries,
  };
}

// An open complaint with the car plate or driver name it is about.
export interface DashboardComplaint extends Complaint {
  car: { plate_number: string } | null;
  driver: { full_name: string } | null;
}

// The five newest complaints that still need work.
export async function fetchRecentOpenComplaints(): Promise<DashboardComplaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*, car:cars(plate_number), driver:drivers(full_name)")
    .in("status", ["open", "in_progress"])
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardComplaint[];
}

// A pending verification request with the user's name.
export interface DashboardVerification extends VerificationRequest {
  user: { full_name: string } | null;
}

// The five pending requests that have waited the longest.
export async function fetchOldestPendingVerifications(): Promise<DashboardVerification[]> {
  const { data, error } = await supabase
    .from("verification_requests")
    .select("*, user:users(full_name)")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(5);
  if (error) {
    throw new Error(error.message);
  }
  return data as DashboardVerification[];
}
