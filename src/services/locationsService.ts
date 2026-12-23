// ---------------------------------------------------------------------
// Latest GPS position of every car and every driver.
// Reads the car_latest_locations / driver_latest_locations views, which
// hold one row per car/driver: their newest GPS point.
// ---------------------------------------------------------------------
import { supabase } from "@/utils/supabase";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/database";
import type { CarLatestLocation, DriverLatestLocation, PagedResult } from "@/types/database";

export interface LocationFilters {
  search: string;
  // "all" or a car/driver status
  status: string;
  page: number;
}

// Supabase may send numbers as text; make sure they are real numbers.
function toNumber(value: unknown): number {
  return Number(value);
}

export async function fetchCarLocations(
  filters: LocationFilters,
): Promise<PagedResult<CarLatestLocation>> {
  let query = supabase.from("car_latest_locations").select("*", { count: "exact" });

  // Search by plate, make or model.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(
      `plate_number.ilike.%${search}%,make.ilike.%${search}%,model.ilike.%${search}%`,
    );
  }

  if (filters.status !== "all") {
    query = query.eq("car_status", filters.status);
  }

  // Most recently seen first.
  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query.order("recorded_at", { ascending: false }).range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows: CarLatestLocation[] = [];
  for (const row of data as CarLatestLocation[]) {
    rows.push({
      ...row,
      latitude: toNumber(row.latitude),
      longitude: toNumber(row.longitude),
    });
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: rows, total: total };
}

export async function fetchDriverLocations(
  filters: LocationFilters,
): Promise<PagedResult<DriverLatestLocation>> {
  let query = supabase.from("driver_latest_locations").select("*", { count: "exact" });

  // Search by driver name or phone.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  if (filters.status !== "all") {
    query = query.eq("driver_status", filters.status);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query.order("recorded_at", { ascending: false }).range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const rows: DriverLatestLocation[] = [];
  for (const row of data as DriverLatestLocation[]) {
    rows.push({
      ...row,
      latitude: toNumber(row.latitude),
      longitude: toNumber(row.longitude),
    });
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: rows, total: total };
}
