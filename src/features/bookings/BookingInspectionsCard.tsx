// ---------------------------------------------------------------------
// "Inspections" card on the booking page: the car as it left (handover)
// and as it came back (return), side by side, plus the signed
// agreement. Inspections are saved by "Hand over car" and "Take back
// car" and never change.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { InfoCard } from "@/components/shared/InfoCard";
import { formatDateTime } from "@/lib/format";
import type { Booking, BookingInspection } from "@/types/database";
import { getCleanlinessLabel } from "./inspectionOptions";
import { formatDistance } from "@/lib/region";

// One checklist line, with a tick or a warning sign.
function CheckLine({ ok, label }: { ok: boolean; label: string }) {
  if (ok) {
    return (
      <li className="flex items-center gap-2">
        <CheckIcon className="size-4 text-emerald-400" aria-hidden="true" />
        {label}: fine
      </li>
    );
  }
  return (
    <li className="flex items-center gap-2 font-medium text-amber-300">
      <TriangleAlertIcon className="size-4" aria-hidden="true" />
      {label}: problem
    </li>
  );
}

interface InspectionColumnProps {
  title: string;
  inspection: BookingInspection | undefined;
  emptyText: string;
}

function InspectionColumn({ title, inspection, emptyText }: InspectionColumnProps) {
  if (inspection === undefined) {
    return (
      <section className="flex flex-col gap-2">
        <h3 className="font-medium">{title}</h3>
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </section>
    );
  }

  let notes = "None";
  if (inspection.damage_notes !== null) {
    notes = inspection.damage_notes;
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-medium">
        {title}{" "}
        <span className="font-normal text-muted-foreground">
          · {formatDateTime(inspection.created_at)}
        </span>
      </h3>
      <DetailGrid>
        <DetailItem label="Odometer">{formatDistance(inspection.odometer_km)}</DetailItem>
        <DetailItem label="Fuel / battery">{inspection.fuel_percent}%</DetailItem>
        <DetailItem label="Cleanliness">{getCleanlinessLabel(inspection.cleanliness)}</DetailItem>
      </DetailGrid>
      <ul className="flex flex-col gap-1 text-sm">
        <CheckLine ok={inspection.exterior_ok} label="Body and windows" />
        <CheckLine ok={inspection.interior_ok} label="Interior" />
        <CheckLine ok={inspection.tyres_ok} label="Tyres" />
        <CheckLine ok={inspection.lights_ok} label="Lights" />
      </ul>
      <p className="text-sm">
        <span className="text-muted-foreground">Notes: </span>
        {notes}
      </p>
    </section>
  );
}

interface BookingInspectionsCardProps {
  booking: Booking;
  inspections: BookingInspection[];
}

export function BookingInspectionsCard({ booking, inspections }: BookingInspectionsCardProps) {
  const handover = inspections.find((inspection) => inspection.stage === "handover");
  const carReturn = inspections.find((inspection) => inspection.stage === "return");

  let agreementText = "Not signed yet. The customer signs it when the car is handed over.";
  if (booking.agreement_signed_at !== null) {
    agreementText = `Signed by ${booking.agreement_signed_name} on ${formatDateTime(booking.agreement_signed_at)} (version ${booking.agreement_version}).`;
  }

  return (
    <InfoCard title="Handover, return and agreement">
      <div className="grid gap-6 md:grid-cols-2">
        <InspectionColumn
          title="Handover"
          inspection={handover}
          emptyText="Recorded when the car is handed over."
        />
        <InspectionColumn
          title="Return"
          inspection={carReturn}
          emptyText="Recorded when the car comes back."
        />
      </div>
      <p className="border-t pt-4 text-sm">
        <span className="font-medium">Rental agreement: </span>
        {agreementText}{" "}
        <Link
          to="/Bookings/$bookingId/agreement"
          params={{ bookingId: booking.id }}
          className="underline underline-offset-4"
        >
          View or print
        </Link>
      </p>
    </InfoCard>
  );
}
