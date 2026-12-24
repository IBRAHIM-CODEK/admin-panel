// ---------------------------------------------------------------------
// Booking details page: the rental, the money, and the payments.
// Admins with "bookings.write" move the booking along from the buttons
// at the top (confirm, hand over, take back, cancel...).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { BookingActions } from "@/features/bookings/BookingActions";
import { BookingChargesCard } from "@/features/bookings/BookingChargesCard";
import { BookingInspectionsCard } from "@/features/bookings/BookingInspectionsCard";
import { BookingMoneyCard } from "@/features/bookings/BookingMoneyCard";
import { BookingInvoicesCard } from "@/features/bookings/BookingInvoicesCard";
import { BookingPaymentsCard } from "@/features/bookings/BookingPaymentsCard";
import { BookingRentalCard } from "@/features/bookings/BookingRentalCard";
import { DriverProblemNotice } from "@/features/bookings/DriverProblemNotice";
import { UnverifiedCustomerWarning } from "@/features/bookings/UnverifiedCustomerWarning";
import { WebsiteRequestNotice } from "@/features/bookings/WebsiteRequestNotice";
import { addUpPayments } from "@/features/bookings/bookingMoney";
import type { BookingMoney } from "@/features/bookings/bookingMoney";
import { getErrorMessage } from "@/lib/errors";
import { useHasPermission } from "@/store/hooks";
import { fetchBookingById } from "@/services/bookingsService";
import type { BookingRow } from "@/services/bookingsService";
import { fetchCarById } from "@/services/carsService";
import { fetchInvoicesForBooking } from "@/services/invoicesService";
import { fetchPaymentsForBooking } from "@/services/paymentsService";
import { fetchCharges, fetchDriverProblem, fetchInspections } from "@/services/rentalService";
import type { BookingCharge, BookingInspection, Invoice, Payment } from "@/types/database";
import { requirePermission } from "@/lib/routeGuards";

export const Route = createFileRoute("/_main/Bookings/$bookingId")({
  beforeLoad: () => requirePermission("bookings.read"),
  component: BookingDetailsPage,
});

// Everything the page shows.
interface BookingPageData {
  booking: BookingRow;
  payments: Payment[];
  // Tax invoices (empty without "payments.read").
  invoices: Invoice[];
  inspections: BookingInspection[];
  charges: BookingCharge[];
  // Why the customer can't take the car yet (licence, age...), or null.
  driverProblem: string | null;
  // The car's last odometer reading, to fill in the hand-over form.
  carOdometer: number | null;
}

// The car's odometer, or null if it can't be loaded (for example an
// admin without "cars.read"). The hand-over form then starts empty.
async function fetchCarOdometer(carId: string): Promise<number | null> {
  try {
    const car = await fetchCarById(carId);
    return car.odometer_km;
  } catch {
    return null;
  }
}

// An admin without "payments.read" gets an empty list.
async function fetchPaymentsIfAllowed(
  bookingId: string,
  canSeePayments: boolean,
): Promise<Payment[]> {
  if (!canSeePayments) {
    return [];
  }
  return fetchPaymentsForBooking(bookingId);
}

// An admin without "payments.read" gets an empty list.
async function fetchInvoicesIfAllowed(
  bookingId: string,
  canSeePayments: boolean,
): Promise<Invoice[]> {
  if (!canSeePayments) {
    return [];
  }
  return fetchInvoicesForBooking(bookingId);
}

async function loadBookingPage(
  bookingId: string,
  canSeePayments: boolean,
): Promise<BookingPageData> {
  // Start both requests at the same time and wait for both.
  const [booking, payments, invoices, inspections, charges] = await Promise.all([
    fetchBookingById(bookingId),
    fetchPaymentsIfAllowed(bookingId, canSeePayments),
    fetchInvoicesIfAllowed(bookingId, canSeePayments),
    fetchInspections(bookingId),
    fetchCharges(bookingId),
  ]);

  // The odometer and the driver check are only needed before handover.
  let carOdometer: number | null = null;
  let driverProblem: string | null = null;
  if (booking.status === "pending" || booking.status === "confirmed") {
    [carOdometer, driverProblem] = await Promise.all([
      fetchCarOdometer(booking.car_id),
      fetchDriverProblem(booking.id),
    ]);
  }

  return {
    booking: booking,
    payments: payments,
    invoices: invoices,
    inspections: inspections,
    charges: charges,
    driverProblem: driverProblem,
    carOdometer: carOdometer,
  };
}

function BookingDetailsPage() {
  const { bookingId } = Route.useParams();
  const canEdit = useHasPermission("bookings.write");
  const canSeePayments = useHasPermission("payments.read");

  const [pageData, setPageData] = useState<BookingPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Load the booking when the page opens.
  useEffect(() => {
    // Set to true if the user leaves the page before loading finishes.
    let cancelled = false;

    async function loadPage() {
      try {
        const loadedData = await loadBookingPage(bookingId, canSeePayments);
        if (cancelled) {
          return;
        }
        setPageData(loadedData);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setErrorMessage(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    }

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [bookingId, canSeePayments]);

  // After a button changes the booking or its payments, show the new state.
  async function reloadPage() {
    try {
      setPageData(await loadBookingPage(bookingId, canSeePayments));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // --- Loading and error states ---
  if (loading && pageData === null) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (errorMessage !== "" || pageData === null) {
    return <PageHeader title="Booking not found" description={errorMessage} />;
  }

  const { booking, payments, inspections, charges, driverProblem, carOdometer } = pageData;

  const handoverInspection = inspections.find((inspection) => inspection.stage === "handover");
  let fuelOut: number | null = null;
  if (handoverInspection !== undefined) {
    fuelOut = handoverInspection.fuel_percent;
  }

  let customerName = "Unknown customer";
  let customerIsVerified = false;
  if (booking.customer !== null) {
    customerName = booking.customer.full_name;
    customerIsVerified = booking.customer.verification_status === "verified";
  }

  let carPlate = "Unknown car";
  if (booking.car !== null) {
    carPlate = booking.car.plate_number;
  }

  // The licence check matters until the car is handed over.
  const notHandedOverYet = booking.status === "pending" || booking.status === "confirmed";
  const showVerificationWarning = notHandedOverYet && !customerIsVerified;

  // null = this admin can't see payments, so we can't say what was paid.
  let money: BookingMoney | null = null;
  if (canSeePayments) {
    money = addUpPayments(booking, payments, charges);
  }

  // --- The page ---
  let headerDescription = `${customerName} · ${carPlate}`;
  if (booking.source === "website") {
    headerDescription = headerDescription + " · Booked on the website";
  }

  return (
    <>
      <PageHeader
        title={booking.booking_number}
        description={headerDescription}
        actions={
          canEdit && (
            <BookingActions
              booking={booking}
              carOdometer={carOdometer}
              customerIsVerified={customerIsVerified}
              driverProblem={driverProblem}
              customerName={customerName}
              fuelOut={fuelOut}
              onChanged={() => void reloadPage()}
            />
          )
        }
      />

      {booking.source === "website" && booking.status === "pending" && (
        <WebsiteRequestNotice booking={booking} />
      )}

      {showVerificationWarning && (
        <UnverifiedCustomerWarning userId={booking.user_id} customerName={customerName} />
      )}

      {notHandedOverYet && driverProblem !== null && (
        <DriverProblemNotice userId={booking.user_id} problem={driverProblem} />
      )}

      <BookingRentalCard booking={booking} />
      <BookingInspectionsCard booking={booking} inspections={inspections} />
      <BookingMoneyCard booking={booking} money={money} />
      <BookingChargesCard booking={booking} charges={charges} onChanged={() => void reloadPage()} />

      {money !== null && (
        <BookingPaymentsCard
          booking={booking}
          payments={payments}
          money={money}
          onChanged={() => void reloadPage()}
        />
      )}

      {money !== null && (
        <BookingInvoicesCard
          booking={booking}
          invoices={pageData.invoices}
          onChanged={() => void reloadPage()}
        />
      )}
    </>
  );
}
