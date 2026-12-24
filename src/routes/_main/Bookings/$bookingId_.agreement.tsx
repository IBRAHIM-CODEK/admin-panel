// ---------------------------------------------------------------------
// The rental agreement for one booking, ready to show the customer and
// to print (the sidebar and top bar are hidden when printing).
// Address: /Bookings/<id>/agreement. The "_" in the file name keeps it
// a page of its own instead of a part of the booking page.
//
// The terms and fees come from the rental settings (Pricing page). Once
// the customer has signed (at handover), the page shows who signed,
// when, and which version of the terms.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatDay, formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import { fetchBookingById } from "@/services/bookingsService";
import type { BookingRow } from "@/services/bookingsService";
import { fetchCarById } from "@/services/carsService";
import { fetchRentalSettings } from "@/services/rentalService";
import { fetchUserById } from "@/services/usersService";
import type { AppUser, Car, RentalSettings } from "@/types/database";

export const Route = createFileRoute("/_main/Bookings/$bookingId_/agreement")({
  beforeLoad: () => requirePermission("bookings.read"),
  component: AgreementPage,
});

interface AgreementData {
  booking: BookingRow;
  settings: RentalSettings;
  // null when this admin can't open customers or cars; the page then
  // shows what the booking itself knows.
  customer: AppUser | null;
  car: Car | null;
}

async function fetchOrNull<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

async function loadAgreement(bookingId: string): Promise<AgreementData> {
  const [booking, settings] = await Promise.all([
    fetchBookingById(bookingId),
    fetchRentalSettings(),
  ]);
  const [customer, car] = await Promise.all([
    fetchOrNull(() => fetchUserById(booking.user_id)),
    fetchOrNull(() => fetchCarById(booking.car_id)),
  ]);
  return { booking: booking, settings: settings, customer: customer, car: car };
}

// One "label: value" line of the agreement.
function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 py-1">
      <dt className="w-44 shrink-0 text-muted-foreground print:text-gray-600">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1 break-inside-avoid">
      <h2 className="border-b pb-1 font-semibold">{title}</h2>
      <dl className="text-sm">{children}</dl>
    </section>
  );
}

function orNotRecorded(value: string | null): string {
  if (value === null) {
    return "Not recorded";
  }
  return value;
}

function AgreementPage() {
  const { bookingId } = Route.useParams();
  const [data, setData] = useState<AgreementData | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadAgreement(bookingId)
      .then((loaded) => {
        if (!cancelled) {
          setData(loaded);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(getErrorMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  if (errorMessage !== "") {
    return <PageHeader title="Agreement not found" description={errorMessage} />;
  }
  if (data === null) {
    return <Skeleton className="h-96 w-full max-w-3xl" />;
  }

  const { booking, settings, customer, car } = data;

  // --- Customer ---
  let customerName = "Unknown customer";
  let customerEmail = "Not recorded";
  if (booking.customer !== null) {
    customerName = booking.customer.full_name;
    customerEmail = booking.customer.email;
  }
  let phone: string | null = null;
  let licence = "Not recorded";
  let licenceExpiry = "Not recorded";
  let dateOfBirth = "Not recorded";
  if (customer !== null) {
    phone = customer.phone;
    if (customer.licence_number !== null) {
      licence = customer.licence_number;
      if (customer.licence_state !== null) {
        licence = `${customer.licence_number} (${customer.licence_state})`;
      }
    }
    if (customer.licence_expiry !== null) {
      licenceExpiry = formatDay(customer.licence_expiry, "long");
    }
    if (customer.date_of_birth !== null) {
      dateOfBirth = formatDay(customer.date_of_birth, "long");
    }
  }

  // --- Vehicle ---
  let vehicle = "Unknown car";
  let plate = "Unknown";
  if (booking.car !== null) {
    vehicle = `${booking.car.make} ${booking.car.model}`;
    plate = booking.car.plate_number;
  }
  let vehicleDetails: string | null = null;
  if (car !== null) {
    vehicleDetails = String(car.year);
    if (car.color !== null) {
      vehicleDetails = `${car.year}, ${car.color}`;
    }
  }
  let excess = "See the insurance terms";
  if (car !== null && car.insurance_excess !== null) {
    excess = formatMoney(car.insurance_excess);
  }

  // --- Branches ---
  let pickupBranch = "Unknown branch";
  if (booking.pickup_branch !== null) {
    pickupBranch = booking.pickup_branch.name;
  }
  let returnBranch = "Unknown branch";
  if (booking.return_branch !== null) {
    returnBranch = booking.return_branch.name;
  }

  // --- Fees ---
  let kmAllowance = "Unlimited kilometres";
  if (settings.daily_km_allowance > 0) {
    kmAllowance = `${settings.daily_km_allowance} km per day, then ${formatMoney(settings.extra_km_fee)} per km`;
  }

  // --- Signature ---
  let signature = (
    <div className="grid gap-8 pt-6 sm:grid-cols-2">
      <div className="border-t pt-2 text-sm">Customer signature</div>
      <div className="border-t pt-2 text-sm">Date</div>
    </div>
  );
  if (booking.agreement_signed_at !== null) {
    signature = (
      <p className="rounded-2xl border p-4 text-sm">
        Accepted by <span className="font-semibold">{booking.agreement_signed_name}</span> on{" "}
        {formatDateTime(booking.agreement_signed_at)}, terms version {booking.agreement_version}.
      </p>
    );
  }

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 print:max-w-none print:text-black">
      <PageHeader
        title={`Rental agreement · ${booking.booking_number}`}
        description={`Flux car rental · terms version ${settings.agreement_version}`}
        actions={
          <Button onClick={() => window.print()} data-print-hide>
            <PrinterIcon data-icon="inline-start" />
            Print
          </Button>
        }
      />

      <Section title="Customer">
        <Line label="Name" value={customerName} />
        <Line label="Email" value={customerEmail} />
        <Line label="Phone" value={orNotRecorded(phone)} />
        <Line label="Driver licence" value={licence} />
        <Line label="Licence expires" value={licenceExpiry} />
        <Line label="Date of birth" value={dateOfBirth} />
      </Section>

      <Section title="Vehicle">
        <Line label="Car" value={vehicle} />
        <Line label="Plate" value={plate} />
        <Line label="Year and colour" value={orNotRecorded(vehicleDetails)} />
        <Line label="Damage excess" value={excess} />
      </Section>

      <Section title="Rental">
        <Line label="Pickup" value={`${formatDateTime(booking.pickup_at)}, ${pickupBranch}`} />
        <Line label="Return by" value={`${formatDateTime(booking.return_at)}, ${returnBranch}`} />
        <Line
          label="Price"
          value={`${formatMoney(booking.daily_rate)} x ${booking.rental_days} days, less ${formatMoney(booking.discount_amount)} = ${formatMoney(booking.total_amount)}`}
        />
        <Line label="Deposit" value={formatMoney(booking.deposit_amount)} />
      </Section>

      <Section title="Fees that may apply">
        <Line
          label="Late return"
          value={`${formatMoney(booking.daily_rate)} per day or part day, after ${settings.late_grace_minutes} minutes' grace`}
        />
        <Line
          label="Fuel or charge"
          value={`${formatMoney(settings.refuel_fee_per_percent)} per percent missing`}
        />
        <Line label="Kilometres" value={kmAllowance} />
        <Line label="Cleaning" value={formatMoney(settings.cleaning_fee)} />
        <Line
          label="Traffic fines"
          value={`The fine plus an admin fee of ${formatMoney(settings.fine_admin_fee)}`}
        />
        <Line label="Minimum driver age" value={`${settings.minimum_driver_age} years`} />
      </Section>

      <section className="flex flex-col gap-2 break-inside-avoid">
        <h2 className="border-b pb-1 font-semibold">Terms</h2>
        <p className="text-sm whitespace-pre-line">{settings.agreement_text}</p>
      </section>

      {signature}
    </article>
  );
}
