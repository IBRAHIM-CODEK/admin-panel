// ---------------------------------------------------------------------
// Live price shown in the booking form under the dates:
//   days x price per day - discount
// The database works out the real price when the booking is saved;
// this uses the same rule so the admin can tell the customer up front.
// Must be placed inside the booking form's <Formik>.
// ---------------------------------------------------------------------
import { useFormikContext } from "formik";
import { formatMoney } from "@/lib/format";
import type { BookingInput, BookingRow, CarOption } from "@/services/bookingsService";
import { countRentalDays } from "./bookingDates";

// A money box can hold text or a number (number inputs give Formik a
// number). Empty or invalid counts as 0.
export function readMoneyBox(value: string | number): number {
  const text = String(value).trim();
  if (text === "") {
    return 0;
  }
  const amount = Number(text);
  if (Number.isNaN(amount)) {
    return 0;
  }
  return amount;
}

// The price per day this booking will be charged, or null if no car is
// picked yet. An existing booking keeps the price it was made with,
// unless the car is changed (then the new car's price is used).
function getPricePerDay(
  carId: string,
  cars: CarOption[],
  booking: BookingRow | null,
): number | null {
  if (booking !== null && carId === booking.car_id) {
    return booking.daily_rate;
  }
  for (const car of cars) {
    if (car.id === carId) {
      return car.daily_rate;
    }
  }
  return null;
}

interface BookingPriceEstimateProps {
  cars: CarOption[];
  // The booking being edited, or null when making a new one.
  booking: BookingRow | null;
}

export function BookingPriceEstimate({ cars, booking }: BookingPriceEstimateProps) {
  const { values } = useFormikContext<BookingInput>();

  const days = countRentalDays(values.pickup_at, values.return_at);
  const pricePerDay = getPricePerDay(values.car_id, cars, booking);

  if (days === null || pricePerDay === null) {
    return (
      <p className="text-sm text-muted-foreground">Pick a car and the dates to see the price.</p>
    );
  }

  const discount = readMoneyBox(values.discount_amount);
  const total = pricePerDay * days - discount;

  let dayWord = "days";
  if (days === 1) {
    dayWord = "day";
  }

  let discountText = "";
  if (discount > 0) {
    discountText = ` − ${formatMoney(discount)} discount`;
  }

  if (total < 0) {
    return (
      <p className="text-sm text-destructive">
        The discount is more than the rental price ({formatMoney(pricePerDay * days)}).
      </p>
    );
  }

  return (
    <p className="text-sm text-muted-foreground">
      {days} {dayWord} × {formatMoney(pricePerDay)}
      {discountText} = <span className="font-medium text-foreground">{formatMoney(total)}</span>
    </p>
  );
}
