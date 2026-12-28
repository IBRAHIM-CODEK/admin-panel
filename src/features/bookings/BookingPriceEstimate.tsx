// ---------------------------------------------------------------------
// Live price shown in the booking form under the dates:
//   days x price per day - discount
// The price per day comes from the database (quote_booking), which
// applies the pricing rules (seasons, weekends, long rentals) the same
// way it will when the booking is saved.
// Must be placed inside the booking form's <Formik>.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { useFormikContext } from "formik";
import { formatMoney } from "@/lib/format";
import { getErrorMessage } from "@/lib/errors";
import type { BookingInput, BookingRow } from "@/services/bookingsService";
import { quoteBooking } from "@/services/pricingService";
import { countRentalDays } from "./bookingDates";
import { fromDateTimeInputValue, toDateTimeInputValue } from "@/lib/businessTime";

// Wait this long after the last change before asking the database, so
// typing a date doesn't send a request per key.
const QUOTE_DELAY_MS = 400;

// The note the database saves when an admin set the price per day.
const SET_BY_HAND_NOTE = "Price per day set by hand";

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

// The price per day and the rules behind it.
interface DayPrice {
  rate: number;
  note: string | null;
}

// Does the booking being edited keep the price it already has?
// Yes when nothing that changes the price was changed, or when an admin
// set the price by hand and the car is the same.
function keepsSavedPrice(values: BookingInput, booking: BookingRow | null): boolean {
  if (booking === null) {
    return false;
  }
  const sameCar = values.car_id === booking.car_id;
  if (sameCar && booking.pricing_note === SET_BY_HAND_NOTE) {
    return true;
  }
  return (
    sameCar &&
    values.pickup_branch_id === booking.pickup_branch_id &&
    values.pickup_at === toDateTimeInputValue(booking.pickup_at) &&
    values.return_at === toDateTimeInputValue(booking.return_at)
  );
}

interface BookingPriceEstimateProps {
  // The booking being edited, or null when making a new one.
  booking: BookingRow | null;
}

export function BookingPriceEstimate({ booking }: BookingPriceEstimateProps) {
  const { values } = useFormikContext<BookingInput>();
  const days = countRentalDays(values.pickup_at, values.return_at);
  const keepPrice = keepsSavedPrice(values, booking);
  const canQuote = days !== null && values.car_id !== "" && values.pickup_branch_id !== "";

  const [quoted, setQuoted] = useState<DayPrice | null>(null);
  const [quoteError, setQuoteError] = useState("");

  // Ask the database for the price whenever the car, branch or dates change.
  useEffect(() => {
    if (keepPrice || !canQuote) {
      return;
    }
    // Ignore an answer that arrives after the values changed again.
    let stillWanted = true;
    const timer = setTimeout(() => {
      quoteBooking(
        values.car_id,
        values.pickup_branch_id,
        fromDateTimeInputValue(values.pickup_at),
        fromDateTimeInputValue(values.return_at),
      )
        .then((quote) => {
          if (stillWanted) {
            setQuoted({ rate: quote.daily_rate, note: quote.pricing_note });
            setQuoteError("");
          }
        })
        .catch((error: unknown) => {
          if (stillWanted) {
            setQuoted(null);
            setQuoteError(getErrorMessage(error));
          }
        });
    }, QUOTE_DELAY_MS);
    return () => {
      stillWanted = false;
      clearTimeout(timer);
    };
  }, [
    keepPrice,
    canQuote,
    values.car_id,
    values.pickup_branch_id,
    values.pickup_at,
    values.return_at,
  ]);

  if (!canQuote || days === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Pick a car, the pickup branch and the dates to see the price.
      </p>
    );
  }

  let price: DayPrice | null = quoted;
  if (keepPrice && booking !== null) {
    price = { rate: booking.daily_rate, note: booking.pricing_note };
  }

  if (price === null) {
    if (quoteError !== "") {
      return <p className="text-sm text-destructive">{quoteError}</p>;
    }
    return <p className="text-sm text-muted-foreground">Working out the price...</p>;
  }

  const discount = readMoneyBox(values.discount_amount);
  const rentalPrice = price.rate * days;
  const total = rentalPrice - discount;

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
        The discount is more than the rental price ({formatMoney(rentalPrice)}).
      </p>
    );
  }

  return (
    <div className="text-sm text-muted-foreground">
      <p>
        {days} {dayWord} × {formatMoney(price.rate)}
        {discountText} = <span className="font-medium text-foreground">{formatMoney(total)}</span>
      </p>
      {price.note !== null && <p className="text-xs">Pricing: {price.note}</p>}
    </div>
  );
}
