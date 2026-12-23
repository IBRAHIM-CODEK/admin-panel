// ---------------------------------------------------------------------
// Pop-up form to save a question a customer asked by phone, email or
// at the counter, as if they had sent it from the app. Answer it
// afterwards from the Queries page like any other.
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
import { createCarQuery } from "@/services/carQueriesService";
import type { CarQueryInput } from "@/services/carQueriesService";
import { fetchCarChoices } from "@/services/carsService";
import type { CarChoice } from "@/services/carsService";

// Same rules as the database constraints on public.car_queries.
const querySchema = Yup.object({
  user_id: Yup.string().required("Find and pick the customer"),
  car_id: Yup.string(),
  subject: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(150, "Use 150 characters or fewer")
    .required("Enter a subject"),
  message: Yup.string()
    .trim()
    .max(5000, "Use 5000 characters or fewer")
    .required("Write the question"),
});

interface AddCarQueryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Optional: the customer to start with ("" = pick one).
  userId?: string;
  onSaved: () => void;
}

export function AddCarQueryDialog({
  open,
  onOpenChange,
  userId = "",
  onSaved,
}: AddCarQueryDialogProps) {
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

  const initialValues: CarQueryInput = { user_id: userId, car_id: "", subject: "", message: "" };

  async function handleSubmit(values: CarQueryInput) {
    try {
      await createCarQuery(values);
      toast.success("Question saved. Answer it from the list.");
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
          <DialogTitle>Add question</DialogTitle>
          <DialogDescription>
            A question a customer asked by phone, email or at the counter.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={querySchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <UserPickerField name="user_id" label="Customer" />
                <SelectField
                  name="car_id"
                  label="Car"
                  options={buildCarChoiceOptions(cars, "No particular car")}
                />
                <TextField name="subject" label="Subject" placeholder="Child seat available?" />
                <TextareaField name="message" label="Question" rows={4} />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save question"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
