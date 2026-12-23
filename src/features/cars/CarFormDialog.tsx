// ---------------------------------------------------------------------
// Pop-up form to create a new car or edit an existing one.
// Pass `car={null}` to create, or a car to edit.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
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
import { SelectField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { createCar, updateCar } from "@/services/carsService";
import type { CarInput } from "@/services/carsService";
import { fetchBranches } from "@/services/branchesService";
import type { Branch, Car } from "@/types/database";
import type { SelectOption } from "@/types/options";
import {
  CAR_CATEGORY_OPTIONS,
  CAR_FUEL_TYPE_OPTIONS,
  CAR_STATUS_OPTIONS,
  CAR_TRANSMISSION_OPTIONS,
} from "./carOptions";

// Allowed values. Keep in step with the database constraints on cars.
const MIN_CAR_YEAR = 1980;
const MAX_CAR_YEAR = 2100;
const MIN_SEATS = 1;
const MAX_SEATS = 20;
// Seats filled in for a new car.
const DEFAULT_SEATS = 5;
const MAX_DAILY_RATE = 10000;
const MAX_ODOMETER_KM = 2000000;

const YEAR_RANGE_MESSAGE = `Year must be between ${MIN_CAR_YEAR} and ${MAX_CAR_YEAR}`;
const SEATS_RANGE_MESSAGE = `Seats must be a whole number from ${MIN_SEATS} to ${MAX_SEATS}`;

// Checks used by the schema below. Number inputs can give a number or
// text, so we turn the value into a number first.
function isYearInRange(value: string | undefined): boolean {
  const year = Number(value);
  return year >= MIN_CAR_YEAR && year <= MAX_CAR_YEAR;
}

function isSeatCountInRange(value: string | undefined): boolean {
  const seats = Number(value);
  return Number.isInteger(seats) && seats >= MIN_SEATS && seats <= MAX_SEATS;
}

function isDailyRateInRange(value: string | undefined): boolean {
  const rate = Number(value);
  return rate >= 0 && rate <= MAX_DAILY_RATE;
}

function isOdometerInRange(value: string | undefined): boolean {
  const kilometres = Number(value);
  return Number.isInteger(kilometres) && kilometres >= 0 && kilometres <= MAX_ODOMETER_KM;
}

// Same rules as the database constraints, so errors show before saving.
const carSchema = Yup.object({
  plate_number: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(15, "Use 15 characters or fewer")
    .required("Enter a plate number"),
  make: Yup.string().trim().max(60, "Use 60 characters or fewer").required("Enter a make"),
  model: Yup.string().trim().max(60, "Use 60 characters or fewer").required("Enter a model"),
  year: Yup.string().required("Enter a year").test("year-range", YEAR_RANGE_MESSAGE, isYearInRange),
  color: Yup.string().trim().max(30, "Use 30 characters or fewer"),
  seats: Yup.string()
    .required("Enter the number of seats")
    .test("seat-range", SEATS_RANGE_MESSAGE, isSeatCountInRange),
  vin: Yup.string()
    .trim()
    .matches(/^[A-HJ-NPR-Z0-9]{17}$/i, "A VIN is 17 letters and numbers (no I, O or Q)"),
  status: Yup.string().oneOf(["available", "in_use", "maintenance", "inactive"]).required(),
  category: Yup.string().required(),
  transmission: Yup.string().required(),
  fuel_type: Yup.string().required(),
  daily_rate: Yup.string()
    .required("Enter the price per day")
    .test("rate-range", `Price must be between 0 and ${MAX_DAILY_RATE}`, isDailyRateInRange),
  odometer_km: Yup.string()
    .required("Enter the odometer reading")
    .test("odometer-range", "Odometer must be a whole number of kilometres", isOdometerInRange),
  image_url: Yup.string()
    .trim()
    .matches(/^https:\/\//, "The photo link must start with https://"),
});

// A car can have no home branch.
const NO_BRANCH_OPTION: SelectOption = { value: "", label: "No home branch" };

// Dropdown options for the home branch. Closed branches are listed
// too (marked "closed"), so a car whose branch closed still shows it.
function buildBranchOptions(branches: Branch[]): SelectOption[] {
  const options: SelectOption[] = [NO_BRANCH_OPTION];
  for (const branch of branches) {
    let label = branch.name;
    if (!branch.is_active) {
      label = branch.name + " (closed)";
    }
    options.push({ value: branch.id, label: label });
  }
  return options;
}

// The form's text boxes need "" instead of null.
function nullToEmpty(value: string | null): string {
  if (value === null) {
    return "";
  }
  return value;
}

interface CarFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new car
  car: Car | null;
  // Called with the saved car after a successful save.
  onSaved: (car: Car) => void;
}

// The form's values: the car fields plus the reason for an edit.
interface CarFormValues extends CarInput {
  reason: string;
}

// Editing also needs a reason (it is kept in the logs).
const editCarSchema = carSchema.shape({ reason: changeReasonRule });

// Work out the starting values of the form.
function getInitialValues(car: Car | null): CarFormValues {
  if (car === null) {
    return {
      plate_number: "",
      make: "",
      model: "",
      year: String(dayjs().year()),
      color: "",
      seats: String(DEFAULT_SEATS),
      vin: "",
      status: "available",
      category: "economy",
      transmission: "automatic",
      fuel_type: "petrol",
      daily_rate: "",
      odometer_km: "0",
      branch_id: "",
      registration_expiry: "",
      insurance_expiry: "",
      image_url: "",
      reason: "",
    };
  }

  let color = "";
  if (car.color !== null) {
    color = car.color;
  }
  let vin = "";
  if (car.vin !== null) {
    vin = car.vin;
  }

  return {
    plate_number: car.plate_number,
    make: car.make,
    model: car.model,
    year: String(car.year),
    color: color,
    seats: String(car.seats),
    vin: vin,
    status: car.status,
    category: car.category,
    transmission: car.transmission,
    fuel_type: car.fuel_type,
    daily_rate: String(car.daily_rate),
    odometer_km: String(car.odometer_km),
    branch_id: nullToEmpty(car.branch_id),
    registration_expiry: nullToEmpty(car.registration_expiry),
    insurance_expiry: nullToEmpty(car.insurance_expiry),
    image_url: nullToEmpty(car.image_url),
    reason: "",
  };
}

export function CarFormDialog({ open, onOpenChange, car, onSaved }: CarFormDialogProps) {
  const [branchOptions, setBranchOptions] = useState<SelectOption[]>([NO_BRANCH_OPTION]);

  // Load the branches once, for the "Home branch" dropdown.
  useEffect(() => {
    fetchBranches()
      .then((branches) => setBranchOptions(buildBranchOptions(branches)))
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  async function handleSubmit(values: CarFormValues) {
    try {
      let savedCar: Car;
      if (car === null) {
        savedCar = await createCar(values);
        toast.success("Car created");
      } else {
        savedCar = await updateCar(car.id, values, values.reason);
        toast.success("Car updated");
      }
      onSaved(savedCar);
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Title and description depend on whether we create or edit.
  let title = "Add car";
  let description = "Add a new vehicle to the fleet.";
  let schema = carSchema;
  if (car !== null) {
    schema = editCarSchema;
    title = "Edit car";
    description = "Change this car's details.";
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(car)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="plate_number" label="Plate number" placeholder="FLX-101" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="make" label="Make" placeholder="Toyota" />
                  <TextField name="model" label="Model" placeholder="Camry" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField name="year" label="Year" type="number" />
                  <TextField name="seats" label="Seats" type="number" />
                  <TextField name="color" label="Colour (optional)" />
                </div>
                <TextField name="vin" label="VIN (optional)" />

                <div className="grid gap-4 sm:grid-cols-3">
                  <SelectField name="category" label="Category" options={CAR_CATEGORY_OPTIONS} />
                  <SelectField
                    name="transmission"
                    label="Gearbox"
                    options={CAR_TRANSMISSION_OPTIONS}
                  />
                  <SelectField name="fuel_type" label="Fuel" options={CAR_FUEL_TYPE_OPTIONS} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="daily_rate" label="Price per day ($)" type="number" />
                  <TextField name="odometer_km" label="Odometer (km)" type="number" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="branch_id" label="Home branch" options={branchOptions} />
                  <SelectField name="status" label="Status" options={CAR_STATUS_OPTIONS} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="registration_expiry"
                    label="Registration expires (optional)"
                    type="date"
                  />
                  <TextField
                    name="insurance_expiry"
                    label="Insurance expires (optional)"
                    type="date"
                  />
                </div>
                <TextField
                  name="image_url"
                  label="Photo link (optional)"
                  type="url"
                  placeholder="https://..."
                  description="Shown on the customer website."
                />
                {car !== null && <ChangeReasonField />}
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
