// ---------------------------------------------------------------------
// Pop-up to plan moving one of this branch's cars to another branch.
// The car's branch only changes when the transfer is marked "Arrived".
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
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import type { BranchCar } from "@/services/branchDayService";
import { planTransfer } from "@/services/transfersService";
import type { TransferInput } from "@/services/transfersService";
import type { Branch } from "@/types/database";
import type { SelectOption } from "@/types/options";

const transferSchema = Yup.object({
  car_id: Yup.string().required("Pick a car"),
  to_branch_id: Yup.string().required("Pick where it goes"),
  notes: Yup.string().max(500, "Use 500 characters or fewer"),
});

interface PlanTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The branch the car leaves from.
  branch: Branch;
  // Cars at this branch that aren't on a transfer already.
  cars: BranchCar[];
  // Open branches (this one is left out of the list).
  branches: Branch[];
  onSaved: () => void;
}

export function PlanTransferDialog({
  open,
  onOpenChange,
  branch,
  cars,
  branches,
  onSaved,
}: PlanTransferDialogProps) {
  const carOptions: SelectOption[] = [{ value: "", label: "Pick a car" }];
  for (const car of cars) {
    carOptions.push({ value: car.id, label: `${car.plate_number} · ${car.make} ${car.model}` });
  }
  const branchOptions: SelectOption[] = [{ value: "", label: "Pick a branch" }];
  for (const other of branches) {
    if (other.id !== branch.id) {
      branchOptions.push({ value: other.id, label: other.name });
    }
  }

  const initialValues: TransferInput = { car_id: "", to_branch_id: "", planned_for: "", notes: "" };

  async function handleSubmit(values: TransferInput) {
    try {
      await planTransfer(values);
      toast.success("Transfer planned");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Move a car to another branch</DialogTitle>
          <DialogDescription>
            From {branch.name}. Mark it "Left" when it goes and "Arrived" when it gets there; the
            car's branch changes on arrival.
          </DialogDescription>
        </DialogHeader>
        <Formik
          initialValues={initialValues}
          validationSchema={transferSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <SelectField name="car_id" label="Car" options={carOptions} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="to_branch_id" label="To" options={branchOptions} />
                  <TextField name="planned_for" label="Planned for (optional)" type="date" />
                </div>
                <TextareaField name="notes" label="Notes (optional)" rows={2} />
              </FieldGroup>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Plan transfer"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
