// ---------------------------------------------------------------------
// "Rental" card on the booking page: who, which car, where and when.
// Times like "picked up" only show once they have happened.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDateTime, showValue } from "@/lib/format";
import type { BookingRow } from "@/services/bookingsService";
import { formatDistance } from "@/lib/region";

// 12345 -> "12,345 km", null -> "—"
function formatOdometer(distance: number | null): string {
  if (distance === null) {
    return "—";
  }
  return formatDistance(distance);
}

interface BookingRentalCardProps {
  booking: BookingRow;
}

export function BookingRentalCard({ booking }: BookingRentalCardProps) {
  let customerName = "Unknown customer";
  if (booking.customer !== null) {
    customerName = booking.customer.full_name;
  }

  let carName = "Unknown car";
  if (booking.car !== null) {
    carName = `${booking.car.plate_number} · ${booking.car.make} ${booking.car.model}`;
  }

  let pickupBranchName = "—";
  if (booking.pickup_branch !== null) {
    pickupBranchName = booking.pickup_branch.name;
  }

  let returnBranchName = "—";
  if (booking.return_branch !== null) {
    returnBranchName = booking.return_branch.name;
  }

  return (
    <InfoCard title="Rental">
      <DetailGrid>
        <DetailItem label="Status">
          <StatusBadge value={booking.status} />
        </DetailItem>
        <DetailItem label="Customer">
          <Link
            to="/Users/$userId"
            params={{ userId: booking.user_id }}
            className="font-medium hover:underline"
          >
            {customerName}
          </Link>
        </DetailItem>
        <DetailItem label="Car">
          <Link
            to="/Cars/$carId"
            params={{ carId: booking.car_id }}
            className="font-medium hover:underline"
          >
            {carName}
          </Link>
        </DetailItem>

        <DetailItem label="Pickup">
          {formatDateTime(booking.pickup_at)}
          <span className="block text-muted-foreground">{pickupBranchName}</span>
        </DetailItem>
        <DetailItem label="Return">
          {formatDateTime(booking.return_at)}
          <span className="block text-muted-foreground">{returnBranchName}</span>
        </DetailItem>
        <DetailItem label="Booked">{formatDateTime(booking.created_at)}</DetailItem>

        {booking.picked_up_at !== null && (
          <DetailItem label="Picked up">{formatDateTime(booking.picked_up_at)}</DetailItem>
        )}
        {booking.returned_at !== null && (
          <DetailItem label="Returned">{formatDateTime(booking.returned_at)}</DetailItem>
        )}
        {booking.cancelled_at !== null && (
          <DetailItem label="Cancelled">{formatDateTime(booking.cancelled_at)}</DetailItem>
        )}

        <DetailItem label="Odometer out">{formatOdometer(booking.odometer_out)}</DetailItem>
        <DetailItem label="Odometer in">{formatOdometer(booking.odometer_in)}</DetailItem>
        <DetailItem label="Notes">{showValue(booking.notes)}</DetailItem>
        {booking.cancel_reason !== null && (
          <DetailItem label="Cancel reason">{booking.cancel_reason}</DetailItem>
        )}
      </DetailGrid>
    </InfoCard>
  );
}
