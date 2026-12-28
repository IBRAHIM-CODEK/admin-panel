// ---------------------------------------------------------------------
// Where the business is: its country, currency, time zone, distance
// unit and tax. They are part of the rental settings (Pricing page), so
// the same panel works in any country.
//
// The signed-in layout (routes/_main.tsx) loads them once, before any
// page opens. After that every page can use them straight away:
//   formatMoney(89)         -> "$89.00" or "€89.00" (lib/format.ts)
//   withCurrency("Amount")  -> "Amount (AUD)"
//   distanceUnit()          -> "km" or "mi"
//   taxName()               -> "GST", "VAT"...
//
// Call these inside components and functions, never at the top of a
// file: files are read before the settings have loaded.
// ---------------------------------------------------------------------
import type { DistanceUnit, RentalSettings } from "@/types/database";

export type Region = Pick<
  RentalSettings,
  | "country_code"
  | "currency_code"
  | "time_zone"
  | "distance_unit"
  | "financial_year_start_month"
  | "tax_name"
  | "tax_number_label"
>;

let currentRegion: Region | null = null;

export function isRegionLoaded(): boolean {
  return currentRegion !== null;
}

// Called when the settings load, and again after they are changed.
export function setRegion(region: Region): void {
  currentRegion = region;
}

// There is no fallback on purpose: a guessed currency or time zone
// would show wrong prices and times without anyone noticing.
export function getRegion(): Region {
  if (currentRegion === null) {
    throw new Error("The business settings haven't loaded yet.");
  }
  return currentRegion;
}

// "en-GB": English, with numbers and money written the country's way.
export function numberLocale(): string {
  return `en-${getRegion().country_code}`;
}

// 12345 -> "12,345"
export function formatNumber(value: number): string {
  return value.toLocaleString(numberLocale());
}

// For the label of a money box: "Amount" -> "Amount (EUR)",
// "Discount", "optional" -> "Discount (EUR, optional)".
export function withCurrency(label: string, note?: string): string {
  if (note === undefined) {
    return `${label} (${getRegion().currency_code})`;
  }
  return `${label} (${getRegion().currency_code}, ${note})`;
}

export function distanceUnit(): DistanceUnit {
  return getRegion().distance_unit;
}

// 12345 -> "12,345 km" or "12,345 mi". The number is already in the
// business's unit, so it isn't converted.
export function formatDistance(distance: number): string {
  return `${formatNumber(distance)} ${distanceUnit()}`;
}

export function taxName(): string {
  return getRegion().tax_name;
}
