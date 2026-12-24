// ---------------------------------------------------------------------
// The All cars page as a board: one column per status. Drag a car to
// another column to change its status (you are asked why, like the
// status menu). Each card also has the status menu, for keyboards and
// touch screens, where dragging isn't possible.
//
// "In use" can't be dropped on: a car goes in use when it is handed
// over on a booking, and comes back when it is taken back.
// ---------------------------------------------------------------------
import { useState } from "react";
import type { DragEvent } from "react";
import { Link } from "@tanstack/react-router";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { getErrorMessage } from "@/lib/errors";
import { formatLabel, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { updateCarStatus } from "@/services/carsService";
import type { CarRow } from "@/services/carsService";
import type { CarStatus } from "@/types/database";
import { getExpiryWarningDay, isServiceDueSoon } from "./carExpiry";
import { CarStatusMenu } from "./CarStatusMenu";
import { getCategoryLabel } from "./carOptions";

interface BoardColumn {
  status: CarStatus;
  title: string;
  // Shown under the title.
  hint: string;
  // Can cars be dropped here?
  acceptsDrops: boolean;
  // What a move into this column means, for the "why?" pop-up.
  meaning: string;
}

const BOARD_COLUMNS: BoardColumn[] = [
  {
    status: "available",
    title: "Available",
    hint: "Ready to book",
    acceptsDrops: true,
    meaning: "It can be booked and handed over again.",
  },
  {
    status: "in_use",
    title: "In use",
    hint: "Out with a customer. Set by handing over a booking.",
    acceptsDrops: false,
    meaning: "",
  },
  {
    status: "maintenance",
    title: "Maintenance",
    hint: "Being serviced or repaired",
    acceptsDrops: true,
    meaning: "It can't be rented until you make it available again.",
  },
  {
    status: "inactive",
    title: "Inactive",
    hint: "Taken out of the fleet",
    acceptsDrops: true,
    meaning: "It is taken out of the fleet and can't be picked for new bookings.",
  },
];

// The id we put on a dragged card, so a drop knows which car it was.
const DRAG_DATA_TYPE = "application/x-flux-car";

// A car waiting for the "why?" pop-up after being dropped.
interface PendingMove {
  car: CarRow;
  column: BoardColumn;
}

// Short warnings on a card: registration, insurance or service due.
function getCarWarnings(car: CarRow): string[] {
  const warningDay = getExpiryWarningDay();
  const warnings: string[] = [];
  if (car.registration_expiry !== null && car.registration_expiry <= warningDay) {
    warnings.push("Rego due");
  }
  if (car.insurance_expiry !== null && car.insurance_expiry <= warningDay) {
    warnings.push("Insurance due");
  }
  if (isServiceDueSoon(car)) {
    warnings.push("Service due");
  }
  return warnings;
}

// "1 car", "5 cars".
function countCars(count: number): string {
  if (count === 1) {
    return "1 car";
  }
  return `${count} cars`;
}

interface CarBoardProps {
  cars: CarRow[];
  canEdit: boolean;
  // Called after a car's status changed, to load the board again.
  onChanged: () => void;
}

export function CarBoard({ cars, canEdit, onChanged }: CarBoardProps) {
  // The car being dragged, and the column it is over (to highlight it).
  const [draggedCar, setDraggedCar] = useState<CarRow | null>(null);
  const [overStatus, setOverStatus] = useState<CarStatus | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  // Can the dragged car be dropped on this column?
  function canDropOn(column: BoardColumn): boolean {
    return draggedCar !== null && column.acceptsDrops && draggedCar.status !== column.status;
  }

  function handleDragStart(event: DragEvent<HTMLElement>, car: CarRow) {
    event.dataTransfer.setData(DRAG_DATA_TYPE, car.id);
    event.dataTransfer.effectAllowed = "move";
    setDraggedCar(car);
  }

  function handleDragEnd() {
    setDraggedCar(null);
    setOverStatus(null);
  }

  // The browser only allows a drop where dragover calls preventDefault.
  function handleDragOver(event: DragEvent<HTMLElement>, column: BoardColumn) {
    if (!canDropOn(column)) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setOverStatus(column.status);
  }

  function handleDrop(event: DragEvent<HTMLElement>, column: BoardColumn) {
    event.preventDefault();
    const carId = event.dataTransfer.getData(DRAG_DATA_TYPE);
    const car = cars.find((item) => item.id === carId);
    setDraggedCar(null);
    setOverStatus(null);
    if (car !== undefined && car.status !== column.status) {
      setPendingMove({ car: car, column: column });
    }
  }

  async function handleConfirmMove(reason: string) {
    if (pendingMove === null) {
      return;
    }
    try {
      await updateCarStatus(pendingMove.car.id, pendingMove.column.status, reason);
      toast.success(
        `${pendingMove.car.plate_number} is now ${formatLabel(pendingMove.column.status)}`,
      );
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Text for the "why?" pop-up.
  let dialogTitle = "";
  let dialogDescription = "";
  if (pendingMove !== null) {
    dialogTitle = `Move ${pendingMove.car.plate_number} to ${pendingMove.column.title}?`;
    dialogDescription = pendingMove.column.meaning;
    if (pendingMove.car.status === "in_use") {
      dialogDescription += " This car is rented out right now: moving it doesn't end the booking.";
    }
  }

  return (
    <>
      {canEdit && (
        <p className="text-xs text-muted-foreground">
          Drag a car by its handle to another column to change its status, or use the status button
          on the card.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARD_COLUMNS.map((column) => {
          const columnCars = cars.filter((car) => car.status === column.status);
          const isDropTarget = canDropOn(column);
          const isOver = overStatus === column.status;
          // While dragging, a column that can't take the car fades out.
          const isBlocked =
            draggedCar !== null && !isDropTarget && draggedCar.status !== column.status;

          return (
            <section
              key={column.status}
              aria-label={`${column.title}: ${countCars(columnCars.length)}`}
              onDragOver={(event) => handleDragOver(event, column)}
              onDragLeave={() => setOverStatus(null)}
              onDrop={(event) => handleDrop(event, column)}
              className={cn(
                "flex min-h-48 flex-col gap-3 rounded-3xl border bg-card p-4 transition-colors",
                isDropTarget && "border-dashed border-primary/60",
                isOver && "bg-primary/10",
                isBlocked && "opacity-50",
              )}
            >
              <header className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-medium">{column.title}</h2>
                  <Badge variant="outline" className="tabular-nums">
                    {columnCars.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{column.hint}</p>
              </header>

              {columnCars.length === 0 && (
                <p className="rounded-2xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No cars here
                </p>
              )}

              <ul className="flex flex-col gap-2">
                {columnCars.map((car) => (
                  <BoardCard
                    key={car.id}
                    car={car}
                    canDrag={canEdit}
                    isDragging={draggedCar !== null && draggedCar.id === car.id}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onChanged={onChanged}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <ReasonDialog
        open={pendingMove !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingMove(null);
          }
        }}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel="Change status"
        onConfirm={handleConfirmMove}
      />
    </>
  );
}

interface BoardCardProps {
  car: CarRow;
  canDrag: boolean;
  isDragging: boolean;
  onDragStart: (event: DragEvent<HTMLElement>, car: CarRow) => void;
  onDragEnd: () => void;
  onChanged: () => void;
}

function BoardCard({
  car,
  canDrag,
  isDragging,
  onDragStart,
  onDragEnd,
  onChanged,
}: BoardCardProps) {
  const warnings = getCarWarnings(car);

  return (
    <li
      draggable={canDrag}
      onDragStart={(event) => onDragStart(event, car)}
      onDragEnd={onDragEnd}
      className={cn(
        "flex gap-2 rounded-2xl border bg-background/60 p-3",
        canDrag && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      {canDrag && (
        <GripVertical aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <Link
            to="/Cars/$carId"
            params={{ carId: car.id }}
            className="font-medium underline-offset-4 hover:underline"
            // Dragging the link would drag a URL, not the card.
            draggable={false}
          >
            {car.plate_number}
          </Link>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatMoney(car.daily_rate)}/day
          </span>
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {car.year} {car.make} {car.model} · {getCategoryLabel(car.category)}
        </div>
        {car.branch !== null && (
          <div className="truncate text-xs text-muted-foreground">{car.branch.name}</div>
        )}
        {warnings.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {warnings.map((warning) => (
              <Badge
                key={warning}
                variant="outline"
                className="border-amber-500/50 text-amber-600 dark:text-amber-400"
              >
                {warning}
              </Badge>
            ))}
          </div>
        )}
        <div>
          <CarStatusMenu
            carId={car.id}
            plateNumber={car.plate_number}
            status={car.status}
            onChanged={onChanged}
          />
        </div>
      </div>
    </li>
  );
}
