// ---------------------------------------------------------------------
// Pop-up form to create a new driver or edit an existing one.
// Pass `driver={null}` to create, or a driver to edit.
//
// The "Assigned car" list only offers cars nobody else is driving
// (plus the driver's own current car), because a car can have only
// one driver.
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
import { SelectField, TextField } from "@/components/form/FormFields";
import type { SelectOption } from "@/components/shared/FilterSelect";
import { getErrorMessage } from "@/lib/errors";
import { fetchAllCarsForPicker } from "@/services/carsService";
import { createDriver, fetchAssignedCarIds, updateDriver } from "@/services/driversService";
import type { DriverInput, DriverWithCar } from "@/services/driversService";
import type { Car, Driver } from "@/types/database";
import { DRIVER_STATUS_OPTIONS } from "./driverOptions";

// Rating is optional, but if given it must be 0 to 5.
function isRatingValid(value: string | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  const text = String(value).trim();
  if (text === "") {
    return true;
  }
  const rating = Number(text);
  return rating >= 0 && rating <= 5;
}

// Same rules as the database constraints, so errors show before saving.
const driverSchema = Yup.object({
  full_name: Yup.string().trim().max(120, "Use 120 characters or fewer").required("Enter a name"),
  email: Yup.string().trim().email("Enter a valid email").required("Enter an email"),
  phone: Yup.string()
    .trim()
    .matches(/^\+?[0-9 ()-]{6,20}$/, "Enter a valid phone number")
    .required("Enter a phone number"),
  license_number: Yup.string()
    .trim()
    .min(4, "Use at least 4 characters")
    .max(30, "Use 30 characters or fewer")
    .required("Enter a licence number"),
  license_expiry: Yup.string().required("Enter the licence expiry date"),
  status: Yup.string().oneOf(["pending", "active", "inactive", "suspended"]).required(),
  rating: Yup.string().test("rating-range", "Rating must be between 0 and 5", isRatingValid),
  car_id: Yup.string(),
});

interface DriverFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new driver
  driver: Driver | null;
  // Called with the saved driver after a successful save.
  onSaved: (driver: DriverWithCar) => void;
}

// Work out the starting values of the form.
function getInitialValues(driver: Driver | null): DriverInput {
  if (driver === null) {
    return {
      full_name: "",
      email: "",
      phone: "",
      license_number: "",
      license_expiry: "",
      status: "pending",
      rating: "",
      car_id: "",
    };
  }

  let rating = "";
  if (driver.rating !== null) {
    rating = String(driver.rating);
  }
  let carId = "";
  if (driver.car_id !== null) {
    carId = driver.car_id;
  }

  return {
    full_name: driver.full_name,
    email: driver.email,
    phone: driver.phone,
    license_number: driver.license_number,
    license_expiry: driver.license_expiry,
    status: driver.status,
    rating: rating,
    car_id: carId,
  };
}

// Build the "Assigned car" choices: "No car" plus every free car.
function buildCarOptions(cars: Car[], takenCarIds: string[], currentCarId: string): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "No car" }];

  for (const car of cars) {
    const isTaken = takenCarIds.includes(car.id);
    const isCurrentCar = car.id === currentCarId;
    if (isTaken && !isCurrentCar) {
      continue;
    }
    options.push({
      value: car.id,
      label: `${car.plate_number} — ${car.make} ${car.model}`,
    });
  }

  return options;
}

export function DriverFormDialog({ open, onOpenChange, driver, onSaved }: DriverFormDialogProps) {
  const isEditing = driver !== null;
  const [cars, setCars] = useState<Car[]>([]);
  const [takenCarIds, setTakenCarIds] = useState<string[]>([]);

  // Load the cars and which ones are taken each time the dialog opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;

    async function loadCars() {
      try {
        // Start the requests together instead of one after another.
        const [loadedCars, loadedTakenIds] = await Promise.all([
          fetchAllCarsForPicker(),
          fetchAssignedCarIds(),
        ]);
        if (cancelled) {
          return;
        }
        setCars(loadedCars);
        setTakenCarIds(loadedTakenIds);
      } catch (error) {
        if (cancelled) {
          return;
        }
        toast.error(getErrorMessage(error));
      }
    }

    void loadCars();

    return () => {
      cancelled = true;
    };
  }, [open]);

  let currentCarId = "";
  if (driver !== null && driver.car_id !== null) {
    currentCarId = driver.car_id;
  }
  const carOptions = buildCarOptions(cars, takenCarIds, currentCarId);

  async function handleSubmit(values: DriverInput) {
    try {
      let savedDriver: DriverWithCar;
      if (driver === null) {
        savedDriver = await createDriver(values);
        toast.success("Driver created");
      } else {
        savedDriver = await updateDriver(driver.id, values);
        toast.success("Driver updated");
      }
      onSaved(savedDriver);
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit driver" : "Add driver"}</DialogTitle>
          <DialogDescription>
            {isEditing ? "Change this driver's details." : "Add a new driver."}
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(driver)}
          validationSchema={driverSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="full_name" label="Full name" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="email" label="Email" type="email" />
                  <TextField name="phone" label="Phone" type="tel" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="license_number" label="Licence number" />
                  <TextField name="license_expiry" label="Licence expiry" type="date" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="status" label="Status" options={DRIVER_STATUS_OPTIONS} />
                  <TextField
                    name="rating"
                    label="Rating (optional)"
                    type="number"
                    placeholder="0 to 5"
                  />
                </div>
                <SelectField name="car_id" label="Assigned car" options={carOptions} />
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
