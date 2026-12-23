// ---------------------------------------------------------------------
// Pop-up form to add a verification request for a customer, for when
// they can't send it from the app (it shows in the list like any other).
// It always starts as pending: approve or reject it afterwards.
// Pass `userId` to start with that customer already picked.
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
import { UserPickerField } from "@/features/users/UserPickerField";
import { getErrorMessage } from "@/lib/errors";
import { createVerificationRequest } from "@/services/verificationService";
import type { VerificationRequestInput } from "@/services/verificationService";
import { DOCUMENT_TYPE_OPTIONS } from "./verificationOptions";

// Same rules as the database constraints on public.verification_requests.
const requestSchema = Yup.object({
  user_id: Yup.string().required("Find and pick the customer"),
  document_type: Yup.string()
    .oneOf(["national_id", "passport", "driving_license"])
    .required("Pick a document"),
  document_number: Yup.string()
    .trim()
    .min(3, "Use at least 3 characters")
    .max(40, "Use 40 characters or fewer")
    .required("Enter the number on the document"),
  document_url: Yup.string()
    .trim()
    .matches(/^https:\/\//, "Use a link that starts with https://"),
});

interface AddVerificationRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Optional: the customer to start with ("" = pick one).
  userId?: string;
  onSaved: () => void;
}

export function AddVerificationRequestDialog({
  open,
  onOpenChange,
  userId = "",
  onSaved,
}: AddVerificationRequestDialogProps) {
  const initialValues: VerificationRequestInput = {
    user_id: userId,
    document_type: "driving_license",
    document_number: "",
    document_url: "",
  };

  async function handleSubmit(values: VerificationRequestInput) {
    try {
      await createVerificationRequest(values);
      toast.success("Request added. Review it to approve or reject it.");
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
          <DialogTitle>Add verification request</DialogTitle>
          <DialogDescription>
            For a customer who can't send their document from the app. It starts as pending, like
            one sent from the app.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={requestSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <UserPickerField name="user_id" label="Customer" />
                <SelectField
                  name="document_type"
                  label="Document"
                  options={DOCUMENT_TYPE_OPTIONS}
                />
                <TextField name="document_number" label="Document number" placeholder="NSW123456" />
                <TextField
                  name="document_url"
                  label="Photo link (optional)"
                  type="url"
                  placeholder="https://..."
                  description="A link to the photo of the document, if the customer sent one."
                />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Add request"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
