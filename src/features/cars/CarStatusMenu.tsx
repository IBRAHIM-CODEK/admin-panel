// ---------------------------------------------------------------------
// A car's status as a small button: click it, pick the new status, say
// why, done. Used on the Cars list and the car's page, so changing the
// status doesn't need the full edit form.
//
// "In use" is not in the list: it is set by handing a car over on a
// booking, and cleared by taking it back.
// Admins without cars.write just see the status.
// ---------------------------------------------------------------------
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Hint } from "@/components/shared/Hint";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel } from "@/lib/format";
import { updateCarStatus } from "@/services/carsService";
import { useHasPermission } from "@/store/hooks";
import type { CarStatus } from "@/types/database";

// The statuses an admin can pick by hand, with what each one means.
const STATUS_CHOICES: { status: CarStatus; label: string; meaning: string }[] = [
  {
    status: "available",
    label: "Available",
    meaning: "It can be booked and handed over again.",
  },
  {
    status: "maintenance",
    label: "Maintenance",
    meaning: "It can't be rented until you make it available again.",
  },
  {
    status: "inactive",
    label: "Inactive",
    meaning: "It is taken out of the fleet and can't be picked for new bookings.",
  },
];

interface CarStatusMenuProps {
  carId: string;
  plateNumber: string;
  status: CarStatus;
  // Called after the new status is saved.
  onChanged: (newStatus: CarStatus) => void;
}

export function CarStatusMenu({ carId, plateNumber, status, onChanged }: CarStatusMenuProps) {
  const canEdit = useHasPermission("cars.write");
  // The status picked in the menu, waiting for a reason. null = no pop-up.
  const [pickedStatus, setPickedStatus] = useState<CarStatus | null>(null);

  if (!canEdit) {
    return <StatusBadge value={status} />;
  }

  async function handleConfirm(reason: string) {
    if (pickedStatus === null) {
      return;
    }
    try {
      await updateCarStatus(carId, pickedStatus, reason);
      toast.success(`${plateNumber} is now ${formatLabel(pickedStatus)}`);
      onChanged(pickedStatus);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Text for the "Are you sure?" pop-up.
  let dialogTitle = "";
  let dialogDescription = "";
  for (const choice of STATUS_CHOICES) {
    if (choice.status === pickedStatus) {
      dialogTitle = `Mark ${plateNumber} as ${choice.label}?`;
      dialogDescription = choice.meaning;
    }
  }
  if (status === "in_use") {
    dialogDescription +=
      " This car is rented out right now: changing its status doesn't end the booking.";
  }

  return (
    <>
      <DropdownMenu>
        <Hint text="Change the status: available, maintenance or inactive. You are asked why.">
          <DropdownMenuTrigger
            className="inline-flex cursor-pointer items-center gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label={`Change the status of ${plateNumber}`}
          >
            <StatusBadge value={status} />
            <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
        </Hint>
        <DropdownMenuContent className="w-auto">
          {/* Base UI wants the label inside a group */}
          <DropdownMenuGroup>
            <DropdownMenuLabel>Change status</DropdownMenuLabel>
            {STATUS_CHOICES.map((choice) => (
              <DropdownMenuItem
                key={choice.status}
                disabled={choice.status === status}
                onClick={() => setPickedStatus(choice.status)}
              >
                {choice.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <ReasonDialog
        open={pickedStatus !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPickedStatus(null);
          }
        }}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel="Change status"
        onConfirm={handleConfirm}
      />
    </>
  );
}
