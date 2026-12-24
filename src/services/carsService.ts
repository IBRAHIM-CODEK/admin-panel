// ---------------------------------------------------------------------
// All database calls for the "cars" table and the data shown on the
// car details page. Every function throws an Error if Supabase fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { archiveRecord } from "@/services/archiveService";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import { cleanSearchText } from "@/lib/format";
import { PAGE_SIZE } from "@/types/lists";
import type {
  Car,
  CarCategory,
  CarFuelType,
  CarInsuranceCover,
  CarLatestLocation,
  CarQuery,
  CarStatus,
  CarRegistrationState,
  CarTransmission,
  Complaint,
} from "@/types/database";
import { getExpiryWarningDay, getServiceWarningDay } from "@/features/cars/carExpiry";
import type { PagedResult } from "@/types/lists";

// How many complaints and queries the car details page shows.
const RECENT_ITEMS_LIMIT = 10;

// The two ways the All cars page shows cars: a paged table, or a board
// with a column per status that cars can be dragged between.
export type CarsView = "table" | "board";

// The board shows every matching car at once, up to this many.
export const BOARD_CAR_LIMIT = 300;

// The filters the All cars page can apply.
export interface CarFilters {
  view: CarsView;
  search: string;
  // "all" or one of the car statuses. The board ignores it: its
  // columns are the statuses.
  status: string;
  // "all" or one of the car categories
  category: string;
  // "all", or "attention" for cars whose registration, insurance or
  // service is due soon (see carExpiry.ts)
  attention: string;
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
  category: CarCategory;
  transmission: CarTransmission;
  fuel_type: CarFuelType;
  daily_rate: string;
  odometer_km: string;
  // "" = no home branch
  branch_id: string;
  // "" = not entered
  registration_expiry: string;
  insurance_expiry: string;
  insurance_provider: string;
  insurance_policy_number: string;
  // "" = not entered
  insurance_cover: CarInsuranceCover | "";
  insurance_excess: string;
  registration_state: CarRegistrationState | "";
  next_service_due_date: string;
  next_service_due_km: string;
  image_url: string;
}

// A car with the name of its home branch (for the board cards).
export interface CarRow extends Car {
  branch: { name: string } | null;
}

// Load the cars that match the filters: one page, newest first, for
// the table; or all of them (up to BOARD_CAR_LIMIT) by plate, for the board.
export async function fetchCars(filters: CarFilters): Promise<PagedResult<CarRow>> {
  let query = supabase
    .from("cars")
    .select("*, branch:branches(name)", { count: "exact" })
    .is("deleted_at", null);

  // Search by plate, make or model.
  const search = cleanSearchText(filters.search);
  if (search !== "") {
    query = query.or(
      `plate_number.ilike.%${search}%,make.ilike.%${search}%,model.ilike.%${search}%`,
    );
  }

  if (filters.status !== "all" && filters.view === "table") {
    query = query.eq("status", filters.status);
  }

  if (filters.category !== "all") {
    query = query.eq("category", filters.category);
  }

  if (filters.attention === "attention") {
    const warningDay = getExpiryWarningDay();
    // service_due_by_km is worked out by the database (odometer
    // within 1000 km of the next service).
    query = query.or(
      `registration_expiry.lte.${warningDay},insurance_expiry.lte.${warningDay},next_service_due_date.lte.${getServiceWarningDay()},service_due_by_km.is.true`,
    );
  }

  if (filters.view === "board") {
    query = query.order("plate_number").range(0, BOARD_CAR_LIMIT - 1);
  } else {
    // Only ask for the rows on this page.
    const firstRow = (filters.page - 1) * PAGE_SIZE;
    const lastRow = firstRow + PAGE_SIZE - 1;
    query = query
      .order("created_at", { ascending: false })
      // Rows with the same created_at are sorted by id, so a row never
      // shows on two pages (or on none).
      .order("id")
      .range(firstRow, lastRow);
  }

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message);
  }

  let total = 0;
  if (count !== null) {
    total = count;
  }

  return { rows: data as unknown as CarRow[], total: total };
}

// Load a single car by id.
export async function fetchCarById(carId: string): Promise<Car> {
  const { data, error } = await supabase.from("cars").select("*").eq("id", carId).single();
  if (error) {
    throw new Error(error.message);
  }
  return data as Car;
}

// An empty text box is saved as null.
function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  return trimmed;
}

// An empty number box is saved as null. (Formik gives a number box's
// value as a number once something is typed, so turn it into text first.)
function emptyToNullNumber(value: string | number): number | null {
  if (String(value).trim() === "") {
    return null;
  }
  return Number(value);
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
    category: input.category,
    transmission: input.transmission,
    fuel_type: input.fuel_type,
    daily_rate: Number(input.daily_rate),
    odometer_km: Number(input.odometer_km),
    branch_id: emptyToNull(input.branch_id),
    registration_expiry: emptyToNull(input.registration_expiry),
    insurance_expiry: emptyToNull(input.insurance_expiry),
    insurance_provider: emptyToNull(input.insurance_provider),
    insurance_policy_number: emptyToNull(input.insurance_policy_number),
    insurance_cover: emptyToNull(input.insurance_cover),
    insurance_excess: emptyToNullNumber(input.insurance_excess),
    registration_state: emptyToNull(input.registration_state),
    next_service_due_date: emptyToNull(input.next_service_due_date),
    next_service_due_km: emptyToNullNumber(input.next_service_due_km),
    image_url: emptyToNull(input.image_url),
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

export async function updateCar(carId: string, input: CarInput, reason: string): Promise<Car> {
  const { data, error } = await supabase
    .from("cars")
    .update(toDatabaseRow(input))
    .eq("id", carId)
    .select()
    .single()
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as Car;
}

// Change only the status (the quick status menu on the Cars pages).
export async function updateCarStatus(
  carId: string,
  status: CarStatus,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("cars")
    .update({ status: status })
    .eq("id", carId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteCar(carId: string, reason: string): Promise<void> {
  await archiveRecord("cars", carId, reason);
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

// Complaints about this car, newest first (only the latest few).
export async function fetchComplaintsForCar(carId: string): Promise<Complaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .is("deleted_at", null)
    .eq("car_id", carId)
    .order("created_at", { ascending: false })
    .limit(RECENT_ITEMS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as Complaint[];
}

// Questions users asked about this car, newest first (only the latest few).
export async function fetchQueriesForCar(carId: string): Promise<CarQuery[]> {
  const { data, error } = await supabase
    .from("car_queries")
    .select("*")
    .is("deleted_at", null)
    .eq("car_id", carId)
    .order("created_at", { ascending: false })
    .limit(RECENT_ITEMS_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data as CarQuery[];
}

// A car in a "pick a car" list, with the branch it lives at.
export interface CarChoice extends Car {
  branch: { name: string } | null;
}

// Every car, by plate, for "pick a car" lists. The fleet is small, so
// they all fit in one list.
export async function fetchCarChoices(): Promise<CarChoice[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("*, branch:branches(name)")
    .is("deleted_at", null)
    .order("plate_number");
  if (error) {
    throw new Error(error.message);
  }
  return data as CarChoice[];
}
