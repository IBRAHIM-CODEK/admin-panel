// ---------------------------------------------------------------------
// Latest GPS position of every car.
// Reads the car_latest_locations view, which holds one row per car:
// its newest GPS point.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type { CarLatestLocation } from "@/types/database";
import type { PagedResult } from "@/types/lists";

export interface LocationFilters {
  search: string;
  // "all" or a car status
  status: string;
  page: number;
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
  query = query
    .order("recorded_at", { ascending: false })
    // Rows with the same recorded_at are sorted by car_id, so a row never
    // shows on two pages (or on none).
    .order("car_id")
    .range(firstRow, lastRow);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  // Supabase may send the coordinates as text; make them real numbers.
  const rows: CarLatestLocation[] = [];
  for (const row of data as CarLatestLocation[]) {
    rows.push({
      ...row,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
    });
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: rows, total: total };
}
