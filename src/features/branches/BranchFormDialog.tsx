// ---------------------------------------------------------------------
// Pop-up form to add a branch or edit one.
// Pass `branch={null}` to add, or a branch to edit.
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { createBranch, updateBranch } from "@/services/branchesService";
import type { BranchInput } from "@/services/branchesService";
import type { Branch } from "@/types/database";
import { BRANCH_STATUS_OPTIONS } from "./branchOptions";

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
      "Use digits, spaces, brackets or dashes, e.g. +61 2 9000 1000",
    ),
  opening_hours: Yup.string().trim().max(200, "Use 200 characters or fewer"),
  status: Yup.string().oneOf(["open", "closed"]).required(),
});

interface BranchFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = add a new branch
  branch: Branch | null;
  onSaved: () => void;
}

// The form's values: the branch fields plus the reason for an edit.
interface BranchFormValues extends BranchInput {
  reason: string;
}

// Editing also needs a reason (it is kept in the logs).
const editBranchSchema = branchSchema.shape({ reason: changeReasonRule });

function getInitialValues(branch: Branch | null): BranchFormValues {
  if (branch === null) {
    return {
      name: "",
      address: "",
      city: "",
      phone: "",
      opening_hours: "",
      status: "open",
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

  return {
    name: branch.name,
    address: branch.address,
    city: branch.city,
    phone: phone,
    opening_hours: openingHours,
    status: status,
    reason: "",
  };
}

export function BranchFormDialog({ open, onOpenChange, branch, onSaved }: BranchFormDialogProps) {
  async function handleSubmit(values: BranchFormValues) {
    try {
      if (branch === null) {
        await createBranch(values);
        toast.success("Branch added");
      } else {
        await updateBranch(branch.id, values, values.reason);
        toast.success("Branch updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let title = "Add branch";
  let description = "A place where customers pick up and return cars.";
  let schema = branchSchema;
  if (branch !== null) {
    title = "Edit branch";
    description = "Closed branches can't be picked for new bookings.";
    schema = editBranchSchema;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(branch)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="name" label="Name" placeholder="Sydney Airport" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="address" label="Address" placeholder="Domestic Terminal 2" />
                  <TextField name="city" label="City" placeholder="Sydney" />
                </div>
                <TextField name="phone" label="Phone (optional)" type="tel" />
                <TextField
                  name="opening_hours"
                  label="Opening hours (optional)"
                  placeholder="Mon-Fri 7am-7pm, Sat-Sun 8am-5pm"
                />
                <SelectField name="status" label="Status" options={BRANCH_STATUS_OPTIONS} />
                {branch !== null && <ChangeReasonField />}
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
