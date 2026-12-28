// ---------------------------------------------------------------------
// Pop-up form to plan or record work on a car (service, repair...).
// Pass `record={null}` to add, or a record to edit.
// Pass `carId` to add work for one car (the car picker is then hidden).
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import {
  createMaintenance,
  fetchCarsForMaintenance,
  updateMaintenance,
} from "@/services/maintenanceService";
import type { MaintenanceInput, MaintenanceRow } from "@/services/maintenanceService";
import type { SelectOption } from "@/types/options";
import { MAINTENANCE_KIND_OPTIONS, MAINTENANCE_STATUS_OPTIONS } from "./maintenanceOptions";
import { businessToday } from "@/lib/businessTime";
import { withCurrency } from "@/lib/region";

const MAX_COST = 1000000;
const MAX_ODOMETER_KM = 2000000;

const NO_CAR_OPTION: SelectOption = { value: "", label: "Choose a car" };

// Same rules as the database constraints, so errors show before saving.
const maintenanceSchema = Yup.object({
  car_id: Yup.string().required("Choose a car"),
  kind: Yup.string().required(),
  description: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(1000, "Use 1000 characters or fewer")
    .required("Say what needs doing"),
  status: Yup.string().required(),
  scheduled_for: Yup.string().required("Pick a date"),
  cost: Yup.number()
    .typeError("Enter a number")
    .min(0, "Cost can't be negative")
    .max(MAX_COST, "That cost is too high"),
  odometer_km: Yup.number()
    .typeError("Enter a number")
    .integer("Use whole kilometres")
    .min(0, "Odometer can't be negative")
    .max(MAX_ODOMETER_KM, "That reading is too high"),
});

interface MaintenanceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = add new work
  record: MaintenanceRow | null;
  // Set when adding work from a car's page.
  carId: string | null;
  onSaved: () => void;
}

// Today as "2026-12-23", the default date for new work.
function getTodayText(): string {
  return businessToday();
}

// The form's values: the record fields plus the reason for an edit.
interface MaintenanceFormValues extends MaintenanceInput {
  reason: string;
}

// Editing also needs a reason (it is kept in the logs).
const editMaintenanceSchema = maintenanceSchema.shape({ reason: changeReasonRule });

function getInitialValues(
  record: MaintenanceRow | null,
  carId: string | null,
): MaintenanceFormValues {
  if (record === null) {
    let startingCarId = "";
    if (carId !== null) {
      startingCarId = carId;
    }
    return {
      car_id: startingCarId,
      kind: "service",
      description: "",
      status: "scheduled",
      scheduled_for: getTodayText(),
      cost: "",
      odometer_km: "",
      reason: "",
    };
  }

  let cost = "";
  if (record.cost !== null) {
    cost = String(record.cost);
  }
  let odometer = "";
  if (record.odometer_km !== null) {
    odometer = String(record.odometer_km);
  }

  return {
    car_id: record.car_id,
    kind: record.kind,
    description: record.description,
    status: record.status,
    scheduled_for: record.scheduled_for,
    cost: cost,
    odometer_km: odometer,
    reason: "",
  };
}

export function MaintenanceFormDialog({
  open,
  onOpenChange,
  record,
  carId,
  onSaved,
}: MaintenanceFormDialogProps) {
  const [carOptions, setCarOptions] = useState<SelectOption[]>([NO_CAR_OPTION]);

  // The car picker is only shown when adding work from the Maintenance page.
  const showCarPicker = record === null && carId === null;

  useEffect(() => {
    if (!showCarPicker) {
      return;
    }
    fetchCarsForMaintenance()
      .then((cars) => {
        const options: SelectOption[] = [NO_CAR_OPTION];
        for (const car of cars) {
          options.push({ value: car.id, label: `${car.plate_number} · ${car.make} ${car.model}` });
        }
        setCarOptions(options);
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, [showCarPicker]);

  async function handleSubmit(values: MaintenanceFormValues) {
    try {
      if (record === null) {
        await createMaintenance(values);
        toast.success("Work added");
      } else {
        await updateMaintenance(record.id, values, values.reason);
        toast.success("Work updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let title = "Add work";
  let description =
    "Plan a service or record a repair. Starting the work takes the car off the road.";
  let schema = maintenanceSchema;
  if (record !== null) {
    schema = editMaintenanceSchema;
    title = "Edit work";
    description = "Set it to Completed when the car is ready to rent again.";
    if (record.car !== null) {
      title = `Edit work on ${record.car.plate_number}`;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(record, carId)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                {showCarPicker && <SelectField name="car_id" label="Car" options={carOptions} />}
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    name="kind"
                    label="Type of work"
                    options={MAINTENANCE_KIND_OPTIONS}
                  />
                  <SelectField
                    name="status"
                    label="Status"
                    help={
                      "In progress puts the car in Maintenance so it can't be rented. Completed makes it available again."
                    }
                    options={MAINTENANCE_STATUS_OPTIONS}
                  />
                </div>
                <TextareaField
                  name="description"
                  label="What needs doing"
                  placeholder="Yearly service"
                  rows={3}
                />
                <TextField name="scheduled_for" label="Date" type="date" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="cost" label={withCurrency("Cost", "optional")} type="number" />
                  <TextField name="odometer_km" label="Odometer (km, optional)" type="number" />
                </div>
                {record !== null && <ChangeReasonField />}
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
