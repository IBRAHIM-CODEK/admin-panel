// ---------------------------------------------------------------------
// Pop-up form to add a verification request for a customer, for when
// they can't send it from the app (it shows in the list like any other),
// with up to 5 photos or scans of the document.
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
import { MAX_DOCUMENTS_PER_REQUEST } from "@/lib/verificationDocuments";
import {
  createVerificationRequest,
  uploadVerificationDocuments,
} from "@/services/verificationService";
import type { VerificationRequestInput } from "@/services/verificationService";
import { DocumentFilesField } from "./DocumentFilesField";
import { DOCUMENT_TYPE_OPTIONS } from "./verificationOptions";

// The form's values: the request plus the files to upload.
interface AddRequestFormValues extends VerificationRequestInput {
  files: File[];
}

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
  files: Yup.array().min(1, "Add at least one photo or scan of the document"),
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
  const initialValues: AddRequestFormValues = {
    user_id: userId,
    document_type: "driving_license",
    document_number: "",
    files: [],
  };

  async function handleSubmit(values: AddRequestFormValues) {
    // 1. Add the request.
    let request;
    try {
      request = await createVerificationRequest(values);
    } catch (error) {
      toast.error(getErrorMessage(error));
      return;
    }

    // 2. Upload its files. The request is saved now, so the form closes
    //    either way; files that failed can be added again from the review.
    const problems = await uploadVerificationDocuments(request, values.files);
    if (problems.length === 0) {
      toast.success("Request added. Review it to approve or reject it.");
    } else {
      toast.error(
        `Request added, but some files didn't upload. Open the request to add them again. ${problems.join(" ")}`,
      );
    }
    onSaved();
    onOpenChange(false);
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
                <DocumentFilesField
                  name="files"
                  label="Photos or scans of the document"
                  maxFiles={MAX_DOCUMENTS_PER_REQUEST}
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
