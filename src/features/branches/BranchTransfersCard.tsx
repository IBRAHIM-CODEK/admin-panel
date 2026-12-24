// ---------------------------------------------------------------------
// "Transfers" card on a branch page: cars on their way in or out, and
// the ones finished in the last 30 days. Buttons (cars.write) move a
// transfer along: Left -> Arrived, or Cancel. Each asks for a reason.
// ---------------------------------------------------------------------
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import { setTransferStatus } from "@/services/transfersService";
import type { TransferRow } from "@/services/transfersService";
import { useHasPermission } from "@/store/hooks";
import type { CarTransferStatus } from "@/types/database";

const COLUMN_COUNT = 5;

// What each button does, for the reason pop-up.
const STEP_TEXT: Record<string, { title: string; description: string; confirm: string }> = {
  in_transit: {
    title: "Mark as left?",
    description: "The car is on its way. It still belongs to the old branch until it arrives.",
    confirm: "Mark left",
  },
  arrived: {
    title: "Mark as arrived?",
    description: "The car now belongs to the new branch.",
    confirm: "Mark arrived",
  },
  cancelled: {
    title: "Cancel this transfer?",
    description: "The car stays where it is. The transfer is kept, marked cancelled.",
    confirm: "Cancel transfer",
  },
};

// When the transfer happened, or is planned for.
function describeWhen(transfer: TransferRow): string {
  if (transfer.arrived_at !== null) {
    return `Arrived ${formatDateTime(transfer.arrived_at)}`;
  }
  if (transfer.departed_at !== null) {
    return `Left ${formatDateTime(transfer.departed_at)}`;
  }
  if (transfer.planned_for !== null) {
    return `Planned for ${formatDate(transfer.planned_for)}`;
  }
  return "No date yet";
}

interface BranchTransfersCardProps {
  branchId: string;
  transfers: TransferRow[];
  // Opens the "plan transfer" pop-up; null hides the button.
  onPlan: (() => void) | null;
  onChanged: () => void;
}

export function BranchTransfersCard({
  branchId,
  transfers,
  onPlan,
  onChanged,
}: BranchTransfersCardProps) {
  const canEdit = useHasPermission("cars.write");
  const [step, setStep] = useState<{ transfer: TransferRow; status: CarTransferStatus } | null>(
    null,
  );

  async function confirmStep(reason: string) {
    if (step === null) {
      return;
    }
    try {
      await setTransferStatus(step.transfer.id, step.status, reason);
      toast.success("Transfer updated");
      setStep(null);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let planButton = null;
  if (canEdit && onPlan !== null) {
    planButton = (
      <Button
        size="sm"
        variant="outline"
        onClick={onPlan}
        title="Move one of this branch's cars to another branch"
      >
        <PlusIcon data-icon="inline-start" />
        Move a car
      </Button>
    );
  }

  let stepText = STEP_TEXT.cancelled;
  if (step !== null) {
    stepText = STEP_TEXT[step.status];
  }

  return (
    <InfoCard title="Transfers" actions={planButton}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Car</TableHead>
            <TableHead>Route</TableHead>
            <TableHead>When</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transfers.length === 0 && (
            <TableMessageRow columns={COLUMN_COUNT} message="No transfers in or out right now." />
          )}
          {transfers.map((transfer) => {
            let plate = "Unknown car";
            if (transfer.car !== null) {
              plate = transfer.car.plate_number;
            }
            let fromName = "No branch";
            if (transfer.from_branch !== null) {
              fromName = transfer.from_branch.name;
            }
            let toName = "Unknown";
            if (transfer.to_branch !== null) {
              toName = transfer.to_branch.name;
            }
            let direction = "Out";
            if (transfer.to_branch_id === branchId) {
              direction = "In";
            }

            let buttons = null;
            if (canEdit && transfer.status === "planned") {
              buttons = (
                <div className="flex justify-end gap-2">
                  <Button
                    size="xs"
                    onClick={() => setStep({ transfer: transfer, status: "in_transit" })}
                  >
                    Left
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setStep({ transfer: transfer, status: "cancelled" })}
                  >
                    Cancel
                  </Button>
                </div>
              );
            } else if (canEdit && transfer.status === "in_transit") {
              buttons = (
                <div className="flex justify-end gap-2">
                  <Button
                    size="xs"
                    onClick={() => setStep({ transfer: transfer, status: "arrived" })}
                  >
                    Arrived
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setStep({ transfer: transfer, status: "cancelled" })}
                  >
                    Cancel
                  </Button>
                </div>
              );
            }

            return (
              <TableRow key={transfer.id}>
                <TableCell>
                  <Link
                    to="/Cars/$carId"
                    params={{ carId: transfer.car_id }}
                    className="font-medium hover:underline"
                  >
                    {plate}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <div>
                    {fromName} → {toName}
                  </div>
                  <div className="text-xs text-muted-foreground">{direction}</div>
                </TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">
                  {describeWhen(transfer)}
                </TableCell>
                <TableCell>
                  <StatusBadge value={transfer.status} />
                </TableCell>
                <TableCell>{buttons}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <ReasonDialog
        open={step !== null}
        onOpenChange={(open) => {
          if (!open) {
            setStep(null);
          }
        }}
        title={stepText.title}
        description={stepText.description}
        confirmLabel={stepText.confirm}
        destructive={step !== null && step.status === "cancelled"}
        onConfirm={confirmStep}
      />
    </InfoCard>
  );
}
