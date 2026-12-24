// ---------------------------------------------------------------------
// Dropdown options for payments. Values must match the database checks.
// ---------------------------------------------------------------------
import type { SelectOption } from "@/types/options";

export const PAYMENT_KIND_OPTIONS: SelectOption[] = [
  { value: "rental", label: "Rental" },
  { value: "deposit", label: "Deposit" },
  { value: "extra_charge", label: "Extra charge" },
  { value: "refund", label: "Refund" },
];

export const PAYMENT_KIND_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All kinds" },
  ...PAYMENT_KIND_OPTIONS,
];

export const PAYMENT_METHOD_OPTIONS: SelectOption[] = [
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
];

// Rental and extra charges can also be paid from the deposit held.
export const DEPOSIT_METHOD_OPTION: SelectOption = {
  value: "deposit",
  label: "From the deposit",
};

// When recording a payment: is the money already in?
export const PAYMENT_STATUS_OPTIONS: SelectOption[] = [
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending (still going through)" },
];

export const PAYMENT_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "All statuses" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
];
