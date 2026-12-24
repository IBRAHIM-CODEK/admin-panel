// ---------------------------------------------------------------------
// "Money" card on the booking page: the agreed price, then what has
// been paid so far (only payments with status "paid" count).
// ---------------------------------------------------------------------
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { formatMoney } from "@/lib/format";
import type { Booking } from "@/types/database";
import type { BookingMoney } from "./bookingMoney";

interface PaidSoFarProps {
  money: BookingMoney;
}

function PaidSoFar({ money }: PaidSoFarProps) {
  // More than 0: the customer still owes. Less than 0: they paid too much.
  let owedLabel = "Still owed";
  let owedAmount = money.stillOwed;
  let owedClassName = "";
  if (money.stillOwed > 0) {
    owedClassName = "font-medium text-amber-700 dark:text-amber-300";
  } else if (money.stillOwed < 0) {
    owedLabel = "Paid more than the price by";
    owedAmount = -money.stillOwed;
  }

  let chargesClassName = "";
  if (money.chargesStillOwed > 0) {
    chargesClassName = "font-medium text-amber-700 dark:text-amber-300";
  }

  return (
    <DetailGrid>
      <DetailItem label="Rental paid">{formatMoney(money.rentalPaid)}</DetailItem>
      <DetailItem label={owedLabel}>
        <span className={owedClassName}>{formatMoney(owedAmount)}</span>
      </DetailItem>
      <DetailItem label="Deposit taken">{formatMoney(money.depositTaken)}</DetailItem>
      <DetailItem label="Deposit still held">{formatMoney(money.depositHeld)}</DetailItem>
      <DetailItem label="Extra charges due">{formatMoney(money.chargesDue)}</DetailItem>
      <DetailItem label="Extra charges paid">{formatMoney(money.extraCharges)}</DetailItem>
      <DetailItem label="Charges still owed">
        <span className={chargesClassName}>{formatMoney(Math.max(0, money.chargesStillOwed))}</span>
      </DetailItem>
      <DetailItem label="Refunded">{formatMoney(money.refunded)}</DetailItem>
    </DetailGrid>
  );
}

interface BookingMoneyCardProps {
  booking: Booking;
  // What has been paid, or null if this admin can't see payments.
  money: BookingMoney | null;
}

export function BookingMoneyCard({ booking, money }: BookingMoneyCardProps) {
  let dayWord = "days";
  if (booking.rental_days === 1) {
    dayWord = "day";
  }

  return (
    <InfoCard title="Money">
      <DetailGrid>
        <DetailItem label="Price per day">
          {formatMoney(booking.daily_rate)}
          {booking.pricing_note !== null && (
            <div className="text-xs text-muted-foreground">{booking.pricing_note}</div>
          )}
        </DetailItem>
        <DetailItem label="Days">
          {booking.rental_days} {dayWord}
        </DetailItem>
        <DetailItem label="Discount">{formatMoney(booking.discount_amount)}</DetailItem>
        <DetailItem label="Rental price">
          <span className="font-medium">{formatMoney(booking.total_amount)}</span>
        </DetailItem>
        <DetailItem label="Deposit agreed">{formatMoney(booking.deposit_amount)}</DetailItem>
      </DetailGrid>

      <h3 className="pt-2 text-xs font-medium text-muted-foreground">Paid so far</h3>
      {money !== null && <PaidSoFar money={money} />}
      {money === null && (
        <p className="text-sm text-muted-foreground">You don't have access to payments.</p>
      )}
    </InfoCard>
  );
}
