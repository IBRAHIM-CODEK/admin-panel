// ---------------------------------------------------------------------
// What is happening at one branch: cars to hand over, cars coming back
// (including late ones), and the cars that live there.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import type { BookingStatus, CarStatus } from "@/types/database";
import { getTodayRange } from "@/lib/businessTime";

// A booking line for the branch page.
export interface BranchBooking {
  id: string;
  booking_number: string;
  status: BookingStatus;
  pickup_at: string;
  return_at: string;
  customer: { full_name: string } | null;
  car: { plate_number: string } | null;
}

const BRANCH_BOOKING_SELECT =
  "id, booking_number, status, pickup_at, return_at, customer:users(full_name), car:cars(plate_number)";

// Pickups at this branch that are due by the end of today and not
// handed over yet (so missed pickups from earlier days show too).
export async function fetchPickupsDue(branchId: string): Promise<BranchBooking[]> {
  const { startOfTomorrow } = getTodayRange();
  const { data, error } = await supabase
    .from("bookings")
    .select(BRANCH_BOOKING_SELECT)
    .eq("pickup_branch_id", branchId)
    .in("status", ["pending", "confirmed"])
    .lt("pickup_at", startOfTomorrow)
    .order("pickup_at");
  if (error) {
    throw new Error(error.message);
  }
  // Supabase types the embedded customer and car as lists; they are single rows.
  return data as unknown as BranchBooking[];
}

// Cars due back at this branch by the end of today (late ones included).
export async function fetchReturnsDue(branchId: string): Promise<BranchBooking[]> {
  const { startOfTomorrow } = getTodayRange();
  const { data, error } = await supabase
    .from("bookings")
    .select(BRANCH_BOOKING_SELECT)
    .eq("return_branch_id", branchId)
    .eq("status", "active")
    .lt("return_at", startOfTomorrow)
    .order("return_at");
  if (error) {
    throw new Error(error.message);
  }
  // Supabase types the embedded customer and car as lists; they are single rows.
  return data as unknown as BranchBooking[];
}

// A car that lives at the branch.
export interface BranchCar {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  status: CarStatus;
}

export async function fetchCarsAtBranch(branchId: string): Promise<BranchCar[]> {
  const { data, error } = await supabase
    .from("cars")
    .select("id, plate_number, make, model, status")
    .eq("branch_id", branchId)
    .is("deleted_at", null)
    .order("plate_number");
  if (error) {
    throw new Error(error.message);
  }
  return data as BranchCar[];
}
