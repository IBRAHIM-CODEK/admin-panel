// ---------------------------------------------------------------------
// Database calls for running a rental: handover and return (with their
// inspections), extra charges, the driver check, and the rental
// settings (fees and the agreement text).
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import type {
  BookingCharge,
  BookingChargeKind,
  BookingInspection,
  InspectionCleanliness,
  RentalSettings,
} from "@/types/database";

// ----- Inspections -----

// What the admin fills in at handover or return.
export interface InspectionInput {
  odometer_km: number;
  fuel_percent: number;
  cleanliness: InspectionCleanliness;
  exterior_ok: boolean;
  interior_ok: boolean;
  tyres_ok: boolean;
  lights_ok: boolean;
  damage_notes: string;
}

// The handover and return inspections of a booking (0, 1 or 2).
export async function fetchInspections(bookingId: string): Promise<BookingInspection[]> {
  const { data, error } = await supabase
    .from("booking_inspections")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at");
  if (error) {
    throw new Error(error.message);
  }
  return data as BookingInspection[];
}

// Hand the car over. The database checks the customer's licence and
// age, saves the inspection and the signed agreement, and marks the
// booking active (and the car "in use").
export async function handOverCar(
  bookingId: string,
  inspection: InspectionInput,
  signedName: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .rpc("hand_over_car", {
      target_booking_id: bookingId,
      odometer_km: inspection.odometer_km,
      fuel_percent: inspection.fuel_percent,
      cleanliness: inspection.cleanliness,
      exterior_ok: inspection.exterior_ok,
      interior_ok: inspection.interior_ok,
      tyres_ok: inspection.tyres_ok,
      lights_ok: inspection.lights_ok,
      damage_notes: inspection.damage_notes,
      signed_name: signedName,
    })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// Take the car back. The database saves the inspection, completes the
// booking and adds the charges the rules call for (late, fuel, km,
// cleaning) plus damage if damageAmount > 0. Returns how many charges
// were added.
export async function takeBackCar(
  bookingId: string,
  inspection: InspectionInput,
  damageAmount: number | null,
  reason: string,
): Promise<number> {
  const { data, error } = await supabase
    .rpc("take_back_car", {
      target_booking_id: bookingId,
      odometer_km: inspection.odometer_km,
      fuel_percent: inspection.fuel_percent,
      cleanliness: inspection.cleanliness,
      exterior_ok: inspection.exterior_ok,
      interior_ok: inspection.interior_ok,
      tyres_ok: inspection.tyres_ok,
      lights_ok: inspection.lights_ok,
      damage_notes: inspection.damage_notes,
      damage_amount: damageAmount,
    })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
  return data as number;
}

// Why the customer can't take the car yet (missing or expiring
// licence, too young...), or null when they can.
export async function fetchDriverProblem(bookingId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("booking_driver_problem", {
    target_booking_id: bookingId,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data as string | null;
}

// ----- Charges -----

export async function fetchCharges(bookingId: string): Promise<BookingCharge[]> {
  const { data, error } = await supabase
    .from("booking_charges")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at");
  if (error) {
    throw new Error(error.message);
  }
  return data as BookingCharge[];
}

export interface ChargeInput {
  kind: BookingChargeKind;
  description: string;
  amount: number;
}

// Add a charge by hand (damage found later, a toll...).
export async function addCharge(bookingId: string, input: ChargeInput): Promise<void> {
  const { error } = await supabase.from("booking_charges").insert({
    booking_id: bookingId,
    kind: input.kind,
    description: input.description.trim(),
    amount: input.amount,
  });
  if (error) {
    throw new Error(error.message);
  }
}

// Waive a charge: it stays on the booking, but isn't owed any more.
// The reason is saved on the charge and in the logs.
export async function waiveCharge(chargeId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .rpc("waive_booking_charge", { charge_id: chargeId, waive_reason: reason })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// ----- Settings -----

export async function fetchRentalSettings(): Promise<RentalSettings> {
  const { data, error } = await supabase.from("rental_settings").select("*").single();
  if (error) {
    throw new Error(error.message);
  }
  return data as RentalSettings;
}
