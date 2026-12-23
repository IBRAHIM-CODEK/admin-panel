// ---------------------------------------------------------------------
// Pop-up form to create a new car or edit an existing one.
// Pass `car={null}` to create, or a car to edit.
// ---------------------------------------------------------------------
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
import { getErrorMessage } from "@/lib/errors";
import { createCar, updateCar } from "@/services/carsService";
import type { CarInput } from "@/services/carsService";
import type { Car } from "@/types/database";
import { CAR_STATUS_OPTIONS } from "./carOptions";

// Allowed values. Keep in step with the database constraints on cars.
const MIN_CAR_YEAR = 1980;
const MAX_CAR_YEAR = 2100;
const MIN_SEATS = 1;
const MAX_SEATS = 20;
// Seats filled in for a new car.
const DEFAULT_SEATS = 5;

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
});

interface CarFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new car
  car: Car | null;
  // Called with the saved car after a successful save.
  onSaved: (car: Car) => void;
}

// Work out the starting values of the form.
function getInitialValues(car: Car | null): CarInput {
  if (car === null) {
    return {
      plate_number: "",
      make: "",
      model: "",
      year: String(new Date().getFullYear()),
      color: "",
      seats: String(DEFAULT_SEATS),
      vin: "",
      status: "available",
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
  };
}

export function CarFormDialog({ open, onOpenChange, car, onSaved }: CarFormDialogProps) {
  async function handleSubmit(values: CarInput) {
    try {
      let savedCar: Car;
      if (car === null) {
        savedCar = await createCar(values);
        toast.success("Car created");
      } else {
        savedCar = await updateCar(car.id, values);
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
  if (car !== null) {
    title = "Edit car";
    description = "Change this car's details.";
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(car)}
          validationSchema={carSchema}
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
                <SelectField name="status" label="Status" options={CAR_STATUS_OPTIONS} />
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
