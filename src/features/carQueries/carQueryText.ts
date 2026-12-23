// ---------------------------------------------------------------------
// Text helpers for showing a car query.
// ---------------------------------------------------------------------
import type { CarQueryRow } from "@/services/carQueriesService";

// The car plate, or "—" for general questions not about one car.
export function getCarPlate(carQuery: CarQueryRow): string {
  if (carQuery.car !== null) {
    return carQuery.car.plate_number;
  }
  return "—";
}

// The name of the user who asked, or "—" when the user is gone.
export function getAskedByName(carQuery: CarQueryRow): string {
  if (carQuery.user !== null) {
    return carQuery.user.full_name;
  }
  return "—";
}
