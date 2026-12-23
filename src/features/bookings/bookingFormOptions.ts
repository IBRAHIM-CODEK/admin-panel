// ---------------------------------------------------------------------
// Dropdown options for the booking form (customers, cars, branches).
// Every list starts with a "Choose..." option whose value is "", so the
// form's "required" rule catches a dropdown nobody picked.
// ---------------------------------------------------------------------
import { formatMoney } from "@/lib/format";
import type { CarOption, CustomerOption } from "@/services/bookingsService";
import type { Branch } from "@/types/database";
import type { SelectOption } from "@/types/options";

// "Ava Smith (ava@example.com)"
export function buildCustomerOptions(customers: CustomerOption[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "Choose a customer" }];
  for (const customer of customers) {
    options.push({ value: customer.id, label: `${customer.full_name} (${customer.email})` });
  }
  return options;
}

// "FLX-101 · Toyota Camry · $89.00/day"
export function buildCarOptions(cars: CarOption[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "Choose a car" }];
  for (const car of cars) {
    const label = `${car.plate_number} · ${car.make} ${car.model} · ${formatMoney(car.daily_rate)}/day`;
    options.push({ value: car.id, label: label });
  }
  return options;
}

export function buildBranchOptions(branches: Branch[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "Choose a branch" }];
  for (const branch of branches) {
    options.push({ value: branch.id, label: branch.name });
  }
  return options;
}

// When editing, the booking's car or branch may no longer be in the
// list (the car became inactive, the branch closed). Add it, so the
// dropdown still shows what the booking has instead of a wrong choice.
export function addMissingOption(
  options: SelectOption[],
  value: string,
  label: string,
): SelectOption[] {
  for (const option of options) {
    if (option.value === value) {
      return options;
    }
  }
  return [...options, { value: value, label: label }];
}
