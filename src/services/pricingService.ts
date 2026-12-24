// ---------------------------------------------------------------------
// Database calls for pricing: the pricing rules, the price quote for
// the booking form, and saving the rental fees and agreement.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import type { CarCategory, PricingRule, PricingRuleKind, RentalSettings } from "@/types/database";

// ----- Rules -----

// Every rule, active ones first, then by name.
export async function fetchPricingRules(): Promise<PricingRule[]> {
  const { data, error } = await supabase
    .from("pricing_rules")
    .select("*")
    .order("is_active", { ascending: false })
    .order("kind")
    .order("name");
  if (error) {
    throw new Error(error.message);
  }
  return data as PricingRule[];
}

// What the rule form sends. Fields that don't belong to the kind are
// sent as null (the database insists).
export interface PricingRuleInput {
  name: string;
  kind: PricingRuleKind;
  percent_change: number;
  starts_on: string | null;
  ends_on: string | null;
  min_days: number | null;
  category: CarCategory | null;
  branch_id: string | null;
}

export async function createPricingRule(input: PricingRuleInput): Promise<void> {
  const { error } = await supabase.from("pricing_rules").insert(input);
  if (error) {
    throw new Error(error.message);
  }
}

export async function updatePricingRule(
  ruleId: string,
  input: PricingRuleInput,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("pricing_rules")
    .update(input)
    .eq("id", ruleId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// Rules are never deleted: they are turned off (old bookings name them).
export async function setPricingRuleActive(
  ruleId: string,
  isActive: boolean,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("pricing_rules")
    .update({ is_active: isActive })
    .eq("id", ruleId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}

// ----- Quote -----

export interface BookingQuote {
  daily_rate: number;
  base_daily_rate: number;
  rental_days: number;
  // e.g. "Summer holidays +15%, Weekly -10%", or null
  pricing_note: string | null;
}

// The price per day the rules give for this car, branch and dates:
// the same as the database will charge when the booking is saved.
export async function quoteBooking(
  carId: string,
  pickupBranchId: string,
  pickupAt: string,
  returnAt: string,
): Promise<BookingQuote> {
  const { data, error } = await supabase.rpc("quote_booking", {
    target_car_id: carId,
    target_branch_id: pickupBranchId,
    pickup: pickupAt,
    return_by: returnAt,
  });
  if (error) {
    throw new Error(error.message);
  }
  const rows = data as BookingQuote[];
  return rows[0];
}

// ----- Rental settings (fees and agreement) -----

// The fields the Pricing page can change.
export type RentalSettingsInput = Omit<RentalSettings, "id" | "updated_by" | "updated_at">;

export async function updateRentalSettings(
  input: RentalSettingsInput,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("rental_settings")
    .update(input)
    .eq("id", true)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}
