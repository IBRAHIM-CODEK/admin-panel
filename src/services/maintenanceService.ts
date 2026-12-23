// ---------------------------------------------------------------------
// All database calls for the "maintenance_records" table: services,
// repairs, inspections, tyres and cleaning done on cars.
//
// The database keeps the car in step: starting work makes the car
// "maintenance", finishing it makes the car "available" again and saves
// the odometer reading.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { PAGE_SIZE } from "@/types/lists";
import type { PagedResult } from "@/types/lists";
import type { MaintenanceKind, MaintenanceRecord, MaintenanceStatus } from "@/types/database";

// The filters the Maintenance page can apply.
export interface MaintenanceFilters {
  // "open" (scheduled or in progress), "all", or one status
  status: string;
  page: number;
}

// A record plus the car it is for.
export interface MaintenanceRow extends MaintenanceRecord {
  car: { plate_number: string; make: string; model: string } | null;
}

const MAINTENANCE_SELECT = "*, car:cars(plate_number, make, model)";

// How many records the car details page shows.
const RECENT_MAINTENANCE_LIMIT = 10;

// Load one page of maintenance records. Work still to do is shown
// soonest first; everything else newest first.
export async function fetchMaintenance(
  filters: MaintenanceFilters,
): Promise<PagedResult<MaintenanceRow>> {
  let query = supabase.from("maintenance_records").select(MAINTENANCE_SELECT, { count: "exact" });

  let soonestFirst = false;
  if (filters.status === "open") {
    query = query.in("status", ["scheduled", "in_progress"]);
    soonestFirst = true;
  } else if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const firstRow = (filters.page - 1) * PAGE_SIZE;
  const lastRow = firstRow + PAGE_SIZE - 1;
  query = query
    .order("scheduled_for", { ascending: soonestFirst })
    // Rows with the same scheduled_for are sorted by id, so a row never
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

  return { rows: data as MaintenanceRow[], total: total };
}

// The newest records of one car (for the car details page).
export async function fetchMaintenanceForCar(carId: string): Promise<MaintenanceRow[]> {
  const { data, error } = await supabase
    .from("maintenance_records")
    .select(MAINTENANCE_SELECT)
    .eq("car_id", carId)
    .order("scheduled_for", { ascending: false })
    .limit(RECENT_MAINTENANCE_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as MaintenanceRow[];
}

// The values the add/edit form sends. Numbers and dates are text
// because that is what the form inputs give us; "" means "not entered".
export interface MaintenanceInput {
  car_id: string;
  kind: MaintenanceKind;
  description: string;
  status: MaintenanceStatus;
  // A day like "2026-12-30"
  scheduled_for: string;
  cost: string;
  odometer_km: string;
}

// "" -> null, anything else -> a number. Number boxes in Formik can give
// a number or text, so the value is turned into text before checking.
function numberOrNull(value: string | number): number | null {
  if (String(value).trim() === "") {
    return null;
  }
  return Number(value);
}

function toDatabaseRow(input: MaintenanceInput) {
  return {
    kind: input.kind,
    description: input.description.trim(),
    status: input.status,
    scheduled_for: input.scheduled_for,
    cost: numberOrNull(input.cost),
    odometer_km: numberOrNull(input.odometer_km),
  };
}

export async function createMaintenance(input: MaintenanceInput): Promise<void> {
  const { error } = await supabase
    .from("maintenance_records")
    .insert({ car_id: input.car_id, ...toDatabaseRow(input) });
  if (error) {
    throw new Error(error.message);
  }
}

// The car of a record can't change; everything else can.
export async function updateMaintenance(
  recordId: string,
  input: MaintenanceInput,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("maintenance_records")
    .update(toDatabaseRow(input))
    .eq("id", recordId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteMaintenance(recordId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from("maintenance_records")
    .delete()
    .eq("id", recordId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// A car to pick in the form.
export interface MaintenanceCarOption {
  id: string;
  plate_number: string;
  make: string;
  model: string;
}

// Every car, by plate (inactive cars can still be repaired).
export async function fetchCarsForMaintenance(): Promise<MaintenanceCarOption[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("id, plate_number, make, model")
    .order("plate_number", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as MaintenanceCarOption[];
}
