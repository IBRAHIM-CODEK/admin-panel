// ---------------------------------------------------------------------
// Form on the complaint page for the admin working on it: change the
// status and write the resolution note (what was done).
// Only shown to the assignee (with "complaints.resolve") and the super
// admin. "Resolved" needs a resolution note; the database checks this.
// Saving "Resolved" or "Closed" also unassigns the complaint.
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField, TextareaField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { FINISHED_COMPLAINT_STATUSES, updateComplaintWork } from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";
import type { ComplaintStatus } from "@/types/database";
import { COMPLAINT_STATUS_OPTIONS } from "./complaintOptions";

const workSchema = Yup.object({
  status: Yup.string().oneOf(["open", "in_progress", "resolved", "closed"]).required(),
  resolution_note: Yup.string()
    .trim()
    .max(5000, "Use 5000 characters or fewer")
    .when("status", {
      is: "resolved",
      then: (rule) => rule.required("Write what was done before marking it resolved"),
    }),
  reason: changeReasonRule,
});

interface WorkFormValues {
  status: ComplaintStatus;
  resolution_note: string;
  reason: string;
}

interface ComplaintWorkFormProps {
  complaint: ComplaintRow;
  // Called with the saved complaint after a successful save.
  onSaved: (complaint: ComplaintRow) => void;
}

export function ComplaintWorkForm({ complaint, onSaved }: ComplaintWorkFormProps) {
  let resolutionNote = "";
  if (complaint.resolution_note !== null) {
    resolutionNote = complaint.resolution_note;
  }

  const initialValues: WorkFormValues = {
    status: complaint.status,
    resolution_note: resolutionNote,
    reason: "",
  };

  async function handleSubmit(values: WorkFormValues) {
    try {
      const savedComplaint = await updateComplaintWork(complaint.id, values, values.reason);
      toast.success("Complaint updated");
      onSaved(savedComplaint);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={workSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {(formik) => {
        // Warn that finishing it takes it off the assignee's list.
        const isFinishingNow =
          formik.values.status !== complaint.status &&
          FINISHED_COMPLAINT_STATUSES.includes(formik.values.status);

        return (
          <Form noValidate className="flex flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                name="status"
                label="Status"
                help={
                  "Resolved needs a resolution note. Resolved and Closed free the complaint from whoever was assigned."
                }
                options={COMPLAINT_STATUS_OPTIONS}
              />
            </div>
            {isFinishingNow && (
              <p className="text-sm text-muted-foreground">
                Saving this finishes the complaint: it is unassigned and leaves the assignee's list.
                The history keeps who finished it.
              </p>
            )}
            <TextareaField
              name="resolution_note"
              label="Resolution note"
              placeholder="What was done, e.g. 'Refunded one day and had the AC regassed.'"
            />
            <ChangeReasonField />
            <div>
              <Button type="submit" disabled={formik.isSubmitting || !formik.dirty}>
                {formik.isSubmitting ? "Saving..." : "Save"}
              </Button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}
