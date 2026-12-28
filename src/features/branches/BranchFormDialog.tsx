// ---------------------------------------------------------------------
// Pop-up form to add a branch or edit one.
// Pass `branch={null}` to add, or a branch to edit.
// Admins who can also edit cars pick the branch's cars here too.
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
import { CheckboxField, SelectField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { fetchAdminChoices } from "@/services/adminsService";
import type { AdminChoice } from "@/services/adminsService";
import { createBranch, setBranchCars, updateBranch } from "@/services/branchesService";
import type { BranchInput } from "@/services/branchesService";
import { fetchCarChoices } from "@/services/carsService";
import type { CarChoice } from "@/services/carsService";
import { useHasPermission } from "@/store/hooks";
import type { Branch } from "@/types/database";
import { BranchCarsField } from "./BranchCarsField";
import { BRANCH_STATUS_OPTIONS } from "./branchOptions";
import { withCurrency } from "@/lib/region";

// Same rules as the database constraints, so errors show before saving.
const branchSchema = Yup.object({
  name: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(80, "Use 80 characters or fewer")
    .required("Enter a name"),
  address: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(200, "Use 200 characters or fewer")
    .required("Enter an address"),
  city: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(80, "Use 80 characters or fewer")
    .required("Enter a city"),
  phone: Yup.string()
    .trim()
    .matches(
      /^\+?[0-9 ()-]{6,20}$/,
      "Use digits, spaces, brackets or dashes, e.g. +44 20 7946 0123",
    ),
  opening_hours: Yup.string().trim().max(200, "Use 200 characters or fewer"),
  status: Yup.string().oneOf(["open", "closed"]).required(),
  email: Yup.string().trim().email("Enter a valid email"),
  parking_spaces: Yup.number()
    .typeError("Enter a number")
    .integer("Whole spaces only")
    .min(0, "Can't be negative")
    .max(5000, "At most 5,000"),
  one_way_fee: Yup.number()
    .typeError("Enter an amount")
    .min(0, "Can't be negative")
    .max(1_000_000_000, "At most 1,000,000,000"),
});

interface BranchFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = add a new branch
  branch: Branch | null;
  onSaved: () => void;
}

// The form's values: the branch fields, the cars that live there, and
// the reason for the change.
interface BranchFormValues extends BranchInput {
  car_ids: string[];
  reason: string;
}

// A new branch needs a reason only when cars are moved to it (moving a
// car changes the car, and every change to a car is kept in the logs).
const newBranchSchema = branchSchema.shape({
  reason: Yup.string().when("car_ids", {
    is: (carIds: string[]) => carIds.length > 0,
    then: () => changeReasonRule,
  }),
});

// Editing always needs a reason.
const editBranchSchema = branchSchema.shape({ reason: changeReasonRule });

// The ids of the cars that live at this branch now.
function getCarIdsAtBranch(cars: CarChoice[], branch: Branch | null): string[] {
  if (branch === null) {
    return [];
  }
  return cars.filter((car) => car.branch_id === branch.id).map((car) => car.id);
}

// Did the admin tick or untick any car?
function haveCarsChanged(before: string[], after: string[]): boolean {
  if (before.length !== after.length) {
    return true;
  }
  return before.some((carId) => !after.includes(carId));
}

function getInitialValues(branch: Branch | null, carIds: string[]): BranchFormValues {
  if (branch === null) {
    return {
      car_ids: carIds,
      name: "",
      address: "",
      city: "",
      phone: "",
      opening_hours: "",
      status: "open",
      email: "",
      parking_spaces: "",
      after_hours_return: false,
      one_way_fee: "0",
      manager_id: "",
      reason: "",
    };
  }

  let phone = "";
  if (branch.phone !== null) {
    phone = branch.phone;
  }
  let openingHours = "";
  if (branch.opening_hours !== null) {
    openingHours = branch.opening_hours;
  }
  let status = "closed";
  if (branch.is_active) {
    status = "open";
  }
  let email = "";
  if (branch.email !== null) {
    email = branch.email;
  }
  let parkingSpaces = "";
  if (branch.parking_spaces !== null) {
    parkingSpaces = String(branch.parking_spaces);
  }
  let managerId = "";
  if (branch.manager_id !== null) {
    managerId = branch.manager_id;
  }

  return {
    car_ids: carIds,
    name: branch.name,
    address: branch.address,
    city: branch.city,
    phone: phone,
    opening_hours: openingHours,
    status: status,
    email: email,
    parking_spaces: parkingSpaces,
    after_hours_return: branch.after_hours_return,
    one_way_fee: String(branch.one_way_fee),
    manager_id: managerId,
    reason: "",
  };
}

// "No manager", then the admins this admin can see.
function buildManagerOptions(admins: AdminChoice[]) {
  const options = [{ value: "", label: "No manager" }];
  for (const admin of admins) {
    options.push({ value: admin.id, label: admin.full_name });
  }
  return options;
}

export function BranchFormDialog({ open, onOpenChange, branch, onSaved }: BranchFormDialogProps) {
  let title = "Add branch";
  let description = "A place where customers pick up and return cars.";
  if (branch !== null) {
    title = "Edit branch";
    description = "Closed branches can't be picked for new bookings.";
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {/* The form is only on screen while the pop-up is open, so it
            loads fresh cars every time it opens. */}
        <BranchForm branch={branch} onOpenChange={onOpenChange} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}

interface BranchFormProps {
  branch: Branch | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

function BranchForm({ branch, onOpenChange, onSaved }: BranchFormProps) {
  // Picking cars changes the cars, so it needs both permissions.
  const canReadCars = useHasPermission("cars.read");
  const canEditCars = useHasPermission("cars.write");
  const canPickCars = canReadCars && canEditCars;

  const [cars, setCars] = useState<CarChoice[]>([]);
  const [carsLoading, setCarsLoading] = useState(canPickCars);

  // Picking a manager needs to see the admins.
  const canPickManager = useHasPermission("admins.read");
  const [admins, setAdmins] = useState<AdminChoice[]>([]);

  useEffect(() => {
    if (!canPickManager) {
      return;
    }
    fetchAdminChoices()
      .then(setAdmins)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, [canPickManager]);

  useEffect(() => {
    if (!canPickCars) {
      return;
    }
    fetchCarChoices()
      .then(setCars)
      .catch((error: unknown) => toast.error(getErrorMessage(error)))
      .finally(() => setCarsLoading(false));
  }, [canPickCars]);

  // The cars at the branch before any change, to see what changed.
  const carIdsBefore = getCarIdsAtBranch(cars, branch);

  async function handleSubmit(values: BranchFormValues) {
    const carsChanged = canPickCars && haveCarsChanged(carIdsBefore, values.car_ids);

    // --- Adding a branch ---
    if (branch === null) {
      let newBranchId: string;
      try {
        newBranchId = await createBranch(values);
      } catch (error) {
        toast.error(getErrorMessage(error));
        return;
      }

      // The branch is saved now; a problem with the cars shouldn't
      // leave the form open (saving again would add a second branch).
      if (carsChanged) {
        try {
          await setBranchCars(newBranchId, values.car_ids, values.reason);
        } catch (error) {
          toast.error(`Branch added, but its cars weren't moved: ${getErrorMessage(error)}`);
          onSaved();
          onOpenChange(false);
          return;
        }
      }
      toast.success("Branch added");
      onSaved();
      onOpenChange(false);
      return;
    }

    // --- Editing a branch ---
    try {
      await updateBranch(branch.id, values, values.reason);
      if (carsChanged) {
        await setBranchCars(branch.id, values.car_ids, values.reason);
      }
      toast.success("Branch updated");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (carsLoading) {
    return <p className="text-sm text-muted-foreground">Loading cars...</p>;
  }

  let schema = newBranchSchema;
  if (branch !== null) {
    schema = editBranchSchema;
  }

  return (
    <Formik
      initialValues={getInitialValues(branch, carIdsBefore)}
      validationSchema={schema}
      onSubmit={handleSubmit}
    >
      {(formik) => {
        // A new branch asks for a reason only once cars are picked.
        const showReason = branch !== null || formik.values.car_ids.length > 0;

        return (
          <Form noValidate className="flex flex-col gap-6">
            <FieldGroup className="gap-4">
              <TextField name="name" label="Name" placeholder="City Airport" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name="address" label="Address" placeholder="Domestic Terminal 2" />
                <TextField name="city" label="City" placeholder="London" />
              </div>
              <TextField name="phone" label="Phone (optional)" type="tel" />
              <TextField
                name="opening_hours"
                label="Opening hours (optional)"
                placeholder="Mon-Fri 7am-7pm, Sat-Sun 8am-5pm"
              />
              <TextField name="email" label="Email (optional)" type="email" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  name="parking_spaces"
                  label="Parking spaces (optional)"
                  type="number"
                  description="How many cars fit."
                />
                <TextField
                  name="one_way_fee"
                  label={withCurrency("One-way fee")}
                  type="number"
                  description="Added when a car from another branch is returned here."
                />
              </div>
              <CheckboxField
                name="after_hours_return"
                label="Cars can be returned after hours"
                description="There is a key drop box, so late returns don't get an opening-hours warning."
              />
              {canPickManager && (
                <SelectField
                  name="manager_id"
                  label="Branch manager"
                  help={"The admin in charge of this branch. Shown on the branch page."}
                  options={buildManagerOptions(admins)}
                />
              )}
              <SelectField name="status" label="Status" options={BRANCH_STATUS_OPTIONS} />
              {canPickCars && (
                <BranchCarsField
                  name="car_ids"
                  cars={cars}
                  branchId={branch === null ? null : branch.id}
                />
              )}
              {showReason && <ChangeReasonField />}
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
        );
      }}
    </Formik>
  );
}
