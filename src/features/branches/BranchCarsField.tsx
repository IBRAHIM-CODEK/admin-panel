// ---------------------------------------------------------------------
// Formik field to pick which cars live at a branch, as checkboxes.
// Each car says where it is now, so the admin sees which ones move.
// The picked car ids are saved in the field as a list.
//
//   <BranchCarsField name="car_ids" cars={cars} branchId={branch.id} />
// ---------------------------------------------------------------------
import { useState } from "react";
import { useField } from "formik";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { CarChoice } from "@/services/carsService";

interface BranchCarsFieldProps {
  name: string;
  // Every car in the fleet.
  cars: CarChoice[];
  // The branch being edited, or null for a new branch.
  branchId: string | null;
}

// Where the car is now, e.g. "Here now", "Now at Sydney Airport".
function describeWhereCarIs(car: CarChoice, branchId: string | null): string {
  if (branchId !== null && car.branch_id === branchId) {
    return "Here now";
  }
  if (car.branch !== null) {
    return `Now at ${car.branch.name}`;
  }
  return "No branch yet";
}

// Does the car match what is typed in the filter box?
function matchesFilter(car: CarChoice, filterText: string): boolean {
  const text = filterText.trim().toLowerCase();
  if (text === "") {
    return true;
  }
  const carText = `${car.plate_number} ${car.make} ${car.model}`.toLowerCase();
  return carText.includes(text);
}

export function BranchCarsField({ name, cars, branchId }: BranchCarsFieldProps) {
  const [field, , helpers] = useField<string[]>(name);
  const pickedIds = field.value;
  const [filterText, setFilterText] = useState("");

  function handleChange(carId: string, checked: boolean) {
    if (checked) {
      void helpers.setValue([...pickedIds, carId]);
    } else {
      void helpers.setValue(pickedIds.filter((pickedId) => pickedId !== carId));
    }
  }

  // Count what saving will do, for the line under the list.
  let movingHere = 0;
  let takenOff = 0;
  for (const car of cars) {
    const isHereNow = branchId !== null && car.branch_id === branchId;
    const isPicked = pickedIds.includes(car.id);
    if (isPicked && !isHereNow) {
      movingHere += 1;
    }
    if (!isPicked && isHereNow) {
      takenOff += 1;
    }
  }

  let summary = `${pickedIds.length} cars picked.`;
  if (pickedIds.length === 1) {
    summary = "1 car picked.";
  }
  if (movingHere > 0) {
    summary += ` ${movingHere} will move here.`;
  }
  if (takenOff > 0) {
    summary += ` ${takenOff} will be taken off this branch (no branch until you give them one).`;
  }

  // The cars that match the filter, with this branch's own cars first.
  const shownCars = cars.filter((car) => matchesFilter(car, filterText));
  shownCars.sort((first, second) => {
    const firstIsHere = branchId !== null && first.branch_id === branchId;
    const secondIsHere = branchId !== null && second.branch_id === branchId;
    if (firstIsHere === secondIsHere) {
      return first.plate_number.localeCompare(second.plate_number);
    }
    if (firstIsHere) {
      return -1;
    }
    return 1;
  });

  let list;
  if (cars.length === 0) {
    list = <p className="text-sm text-muted-foreground">There are no cars yet.</p>;
  } else if (shownCars.length === 0) {
    list = <p className="text-sm text-muted-foreground">No car matches "{filterText}".</p>;
  } else {
    list = (
      <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
        {shownCars.map((car) => {
          const checkboxId = `${name}-${car.id}`;
          return (
            <label
              key={car.id}
              htmlFor={checkboxId}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border p-3"
            >
              <Checkbox
                id={checkboxId}
                checked={pickedIds.includes(car.id)}
                onCheckedChange={(checked) => handleChange(car.id, checked)}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm">
                  <span className="font-mono">{car.plate_number}</span> · {car.make} {car.model}
                </span>
                <span className="text-xs text-muted-foreground">
                  {describeWhereCarIs(car, branchId)}
                </span>
              </span>
              <StatusBadge value={car.status} />
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <Field>
      <FieldLabel>Cars at this branch</FieldLabel>
      <Input
        value={filterText}
        placeholder="Filter by plate, make or model"
        aria-label="Filter cars"
        onChange={(event) => setFilterText(event.target.value)}
      />
      {list}
      <FieldDescription>{summary}</FieldDescription>
    </Field>
  );
}
