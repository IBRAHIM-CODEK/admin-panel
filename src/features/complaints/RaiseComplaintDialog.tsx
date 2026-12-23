// ---------------------------------------------------------------------
// Pop-up form to raise a complaint about a car: for a customer who
// called or came to the counter, or by staff (no customer).
// Pass `userId` to start with that customer already picked.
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
import { buildCarChoiceOptions } from "@/features/cars/carOptions";
import { UserPickerField } from "@/features/users/UserPickerField";
import { getErrorMessage } from "@/lib/errors";
import { fetchCarChoices } from "@/services/carsService";
import type { CarChoice } from "@/services/carsService";
import { createComplaint } from "@/services/complaintsService";
import type { ComplaintInput } from "@/services/complaintsService";
import { COMPLAINT_PRIORITY_OPTIONS } from "./complaintOptions";

// Same rules as the database constraints on public.complaints.
const complaintSchema = Yup.object({
  user_id: Yup.string(),
  car_id: Yup.string().required("Pick the car it is about"),
  title: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(150, "Use 150 characters or fewer")
    .required("Enter a short title"),
  description: Yup.string()
    .trim()
    .max(5000, "Use 5000 characters or fewer")
    .required("Describe what happened"),
  priority: Yup.string().oneOf(["low", "medium", "high", "urgent"]).required(),
});

interface RaiseComplaintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Optional: the customer to start with ("" = pick one, or none).
  userId?: string;
  onSaved: () => void;
}

export function RaiseComplaintDialog({
  open,
  onOpenChange,
  userId = "",
  onSaved,
}: RaiseComplaintDialogProps) {
  const [cars, setCars] = useState<CarChoice[]>([]);

  // Load the cars each time the form opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    fetchCarChoices()
      .then(setCars)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, [open]);

  const initialValues: ComplaintInput = {
    user_id: userId,
    car_id: "",
    title: "",
    description: "",
    priority: "medium",
  };

  async function handleSubmit(values: ComplaintInput) {
    try {
      await createComplaint(values);
      toast.success("Complaint raised");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Raise complaint</DialogTitle>
          <DialogDescription>
            For a customer who called or came to the counter. Leave the customer empty for a
            complaint raised by staff.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={complaintSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <UserPickerField name="user_id" label="Customer (optional)" />
                <SelectField
                  name="car_id"
                  label="Car"
                  options={buildCarChoiceOptions(cars, "Choose a car")}
                />
                <TextField name="title" label="Title" placeholder="Air conditioning not working" />
                <TextareaField name="description" label="What happened" rows={4} />
                <SelectField
                  name="priority"
                  label="Priority"
                  options={COMPLAINT_PRIORITY_OPTIONS}
                />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Raise complaint"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
