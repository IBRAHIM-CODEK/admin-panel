// ---------------------------------------------------------------------
// All database calls for the "drivers" table and the data shown on the
// driver details page. Every function throws an Error if Supabase fails.
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/database";
import type {
  Complaint,
  Driver,
  DriverLatestLocation,
  DriverStatus,
  PagedResult,
} from "@/types/database";

// A driver row plus the plate of their assigned car (if any).
export interface DriverWithCar extends Driver {
  car: { plate_number: string } | null;
}

// The filters the All drivers page can apply.
export interface DriverFilters {
  search: string;
  // "all" or one of the driver statuses
  status: string;
  page: number;
}

// The values the create/edit form sends. Everything is text because
// that is what form inputs give us; "" means "not set".
export interface DriverInput {
  full_name: string;
  email: string;
  phone: string;
  license_number: string;
  license_expiry: string;
  status: DriverStatus;
  rating: string;
  car_id: string;
}

// Load one page of drivers that match the filters, newest first.
// "car:cars(plate_number)" also loads the plate of the assigned car.
export async function fetchDrivers(filters: DriverFilters): Promise<PagedResult<DriverWithCar>> {
  let query = supabase.from("drivers").select("*, car:cars(plate_number)", { count: "exact" });

  // Search by name, email or licence number.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(
      `full_name.ilike.%${search}%,email.ilike.%${search}%,license_number.ilike.%${search}%`,
    );
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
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

  return { rows: data as DriverWithCar[], total: total };
}

// Load a single driver (with their car's plate) by id.
export async function fetchDriverById(driverId: string): Promise<DriverWithCar> {
  const { data, error } = await supabase
    .from("drivers")
    .select("*, car:cars(plate_number)")
    .eq("id", driverId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as DriverWithCar;
}

// Ids of every car that already has a driver. The driver form uses this
// to hide cars that are taken.
export async function fetchAssignedCarIds(): Promise<string[]> {
  const { data, error } = await supabase.from("drivers").select("car_id").not("car_id", "is", null);
  if (error) {
    throw new Error(error.message);
  }

  const rows = data as { car_id: string }[];
  const carIds: string[] = [];
  for (const row of rows) {
    carIds.push(row.car_id);
  }
  return carIds;
}

// Turn the form values into a database row.
// Empty text boxes are saved as null.
function toDatabaseRow(input: DriverInput) {
  // A number input can hand us a number or text, so turn it into text first.
  const ratingText = String(input.rating).trim();
  let rating: number | null = null;
  if (ratingText !== "") {
    rating = Number(ratingText);
  }

  let carId: string | null = null;
  if (input.car_id !== "") {
    carId = input.car_id;
  }

  return {
    full_name: input.full_name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    license_number: input.license_number.trim().toUpperCase(),
    license_expiry: input.license_expiry,
    status: input.status,
    rating: rating,
    car_id: carId,
  };
}

export async function createDriver(input: DriverInput): Promise<DriverWithCar> {
  const { data, error } = await supabase
    .from("drivers")
    .insert(toDatabaseRow(input))
    .select("*, car:cars(plate_number)")
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as DriverWithCar;
}

export async function updateDriver(driverId: string, input: DriverInput): Promise<DriverWithCar> {
  const { data, error } = await supabase
    .from("drivers")
    .update(toDatabaseRow(input))
    .eq("id", driverId)
    .select("*, car:cars(plate_number)")
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as DriverWithCar;
}

export async function deleteDriver(driverId: string): Promise<void> {
  const { error } = await supabase.from("drivers").delete().eq("id", driverId);
  if (error) {
    throw new Error(error.message);
  }
}

// The newest GPS point for this driver, or null if they have none.
export async function fetchLatestLocationForDriver(
  driverId: string,
): Promise<DriverLatestLocation | null> {
  const { data, error } = await supabase
    .from("driver_latest_locations")
    .select("*")
    .eq("driver_id", driverId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  if (data === null) {
    return null;
  }
  return data as DriverLatestLocation;
}

// Complaints about this driver, newest first (latest 10).
export async function fetchComplaintsForDriver(driverId: string): Promise<Complaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .eq("driver_id", driverId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    throw new Error(error.message);
  }
  return data as Complaint[];
}
