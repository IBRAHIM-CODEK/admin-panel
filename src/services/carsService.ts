// ---------------------------------------------------------------------
// All database calls for the "cars" table and the data shown on the
// car details page. Every function throws an Error if Supabase fails.
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/database";
import type {
  Car,
  CarLatestLocation,
  CarQuery,
  CarStatus,
  Complaint,
  Driver,
  PagedResult,
} from "@/types/database";

// The filters the All cars page can apply.
export interface CarFilters {
  search: string;
  // "all" or one of the car statuses
  status: string;
  page: number;
}

// The values the create/edit form sends. Numbers are kept as text
// because that is what the form inputs give us.
export interface CarInput {
  plate_number: string;
  make: string;
  model: string;
  year: string;
  color: string;
  seats: string;
  vin: string;
  status: CarStatus;
}

// Load one page of cars that match the filters, newest first.
export async function fetchCars(filters: CarFilters): Promise<PagedResult<Car>> {
  let query = supabase.from("cars").select("*", { count: "exact" });

  // Search by plate, make or model.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(
      `plate_number.ilike.%${search}%,make.ilike.%${search}%,model.ilike.%${search}%`,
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

  return { rows: data as Car[], total: total };
}

// Load a single car by id.
export async function fetchCarById(carId: string): Promise<Car> {
  const { data, error } = await supabase.from("cars").select("*").eq("id", carId).single();
  if (error) {
    throw new Error(error.message);
  }
  return data as Car;
}

// Load every car, sorted by plate. The driver form uses this to
// choose an assigned car.
export async function fetchAllCarsForPicker(): Promise<Car[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("*")
    .order("plate_number", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as Car[];
}

// Turn the form values into a database row.
// Empty text boxes are saved as null, and numbers are converted.
function toDatabaseRow(input: CarInput) {
  let color: string | null = input.color.trim();
  if (color === "") {
    color = null;
  }

  let vin: string | null = input.vin.trim().toUpperCase();
  if (vin === "") {
    vin = null;
  }

  return {
    plate_number: input.plate_number.trim().toUpperCase(),
    make: input.make.trim(),
    model: input.model.trim(),
    year: Number(input.year),
    color: color,
    seats: Number(input.seats),
    vin: vin,
    status: input.status,
  };
}

export async function createCar(input: CarInput): Promise<Car> {
  const { data, error } = await supabase
    .from("cars")
    .insert(toDatabaseRow(input))
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as Car;
}

export async function updateCar(carId: string, input: CarInput): Promise<Car> {
  const { data, error } = await supabase
    .from("cars")
    .update(toDatabaseRow(input))
    .eq("id", carId)
    .select()
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as Car;
}

export async function deleteCar(carId: string): Promise<void> {
  const { error } = await supabase.from("cars").delete().eq("id", carId);
  if (error) {
    throw new Error(error.message);
  }
}

// The driver assigned to this car, or null if nobody drives it.
export async function fetchDriverForCar(carId: string): Promise<Driver | null> {
  const { data, error } = await supabase
    .from("drivers")
    .select("*")
    .eq("car_id", carId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  if (data === null) {
    return null;
  }
  return data as Driver;
}

// The newest GPS point for this car, or null if it has none.
export async function fetchLatestLocationForCar(carId: string): Promise<CarLatestLocation | null> {
  const { data, error } = await supabase
    .from("car_latest_locations")
    .select("*")
    .eq("car_id", carId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  if (data === null) {
    return null;
  }
  return data as CarLatestLocation;
}

// Complaints about this car, newest first (latest 10).
export async function fetchComplaintsForCar(carId: string): Promise<Complaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .eq("car_id", carId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    throw new Error(error.message);
  }
  return data as Complaint[];
}

// Questions users asked about this car, newest first (latest 10).
export async function fetchQueriesForCar(carId: string): Promise<CarQuery[]> {
  const { data, error } = await supabase
    .from("car_queries")
    .select("*")
    .eq("car_id", carId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    throw new Error(error.message);
  }
  return data as CarQuery[];
}
