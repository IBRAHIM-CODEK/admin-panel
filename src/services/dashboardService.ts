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

export async function fetchDashboardCounts(access: DashboardAccess): Promise<DashboardCounts> {
  const counts: DashboardCounts = {
    totalUsers: 0,
    pendingVerifications: 0,
    activeDrivers: 0,
    carsInUse: 0,
    totalCars: 0,
    openComplaints: 0,
    openQueries: 0,
  };

  if (access.users) {
    counts.totalUsers = await countRows("users", "status", []);
  }
  if (access.verification) {
    counts.pendingVerifications = await countRows("verification_requests", "status", ["pending"]);
  }
  if (access.drivers) {
    counts.activeDrivers = await countRows("drivers", "status", ["active"]);
  }
  if (access.cars) {
    counts.carsInUse = await countRows("cars", "status", ["in_use"]);
    counts.totalCars = await countRows("cars", "status", []);
  }
  if (access.complaints) {
    counts.openComplaints = await countRows("complaints", "status", ["open", "in_progress"]);
  }
  if (access.queries) {
    counts.openQueries = await countRows("car_queries", "status", ["open"]);
  }

  return counts;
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
