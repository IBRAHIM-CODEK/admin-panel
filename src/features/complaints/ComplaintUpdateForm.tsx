// ---------------------------------------------------------------------
// Form on the complaint details page to change the status, priority,
// assigned admin and resolution note. Only shown with "complaints.write".
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField, TextareaField } from "@/components/form/FormFields";
import { getAdminDisplayName } from "@/features/admins/adminText";
import { getErrorMessage } from "@/lib/errors";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { fetchActiveAdmins, updateComplaint } from "@/services/complaintsService";
import type { ComplaintRow, ComplaintUpdateInput } from "@/services/complaintsService";
import type { Admin } from "@/types/database";
import type { SelectOption } from "@/types/options";
import { COMPLAINT_PRIORITY_OPTIONS, COMPLAINT_STATUS_OPTIONS } from "./complaintOptions";

// The empty choice in the "Assigned to" dropdown.
const NOBODY_OPTION: SelectOption = { value: "", label: "Nobody" };

// Same rules as the database constraints.
const updateSchema = Yup.object({
  status: Yup.string().oneOf(["open", "in_progress", "resolved", "closed"]).required(),
  priority: Yup.string().oneOf(["low", "medium", "high", "urgent"]).required(),
  assigned_admin_id: Yup.string(),
  resolution_note: Yup.string().trim().max(5000, "Use 5000 characters or fewer"),
  reason: changeReasonRule,
});

// The form's values: the complaint fields plus the reason for the change
// (kept in the logs).
interface ComplaintFormValues extends ComplaintUpdateInput {
  reason: string;
}

// Work out the starting values of the form from the complaint.
function getInitialValues(complaint: ComplaintRow): ComplaintFormValues {
  let assignedAdminId = "";
  if (complaint.assigned_admin_id !== null) {
    assignedAdminId = complaint.assigned_admin_id;
  }

  let resolutionNote = "";
  if (complaint.resolution_note !== null) {
    resolutionNote = complaint.resolution_note;
  }

  return {
    status: complaint.status,
    priority: complaint.priority,
    assigned_admin_id: assignedAdminId,
    resolution_note: resolutionNote,
    reason: "",
  };
}

// Choices for the "Assigned to" dropdown: "Nobody", then every active admin.
function buildAssigneeOptions(activeAdmins: Admin[], complaint: ComplaintRow): SelectOption[] {
  const options: SelectOption[] = [NOBODY_OPTION];
  let assignedAdminIsInList = false;

  for (const admin of activeAdmins) {
    options.push({ value: admin.id, label: getAdminDisplayName(admin) });
    if (admin.id === complaint.assigned_admin_id) {
      assignedAdminIsInList = true;
    }
  }

  // The complaint may be assigned to someone who is not active any more
  // (for example a suspended admin). Add them so the dropdown still shows
  // the right name.
  if (
    !assignedAdminIsInList &&
    complaint.assigned_admin_id !== null &&
    complaint.assigned_admin !== null
  ) {
    options.push({
      value: complaint.assigned_admin_id,
      label: getAdminDisplayName(complaint.assigned_admin),
    });
  }

  return options;
}

interface ComplaintUpdateFormProps {
  complaint: ComplaintRow;
  // Called with the saved complaint after a successful save.
  onSaved: (complaint: ComplaintRow) => void;
}

export function ComplaintUpdateForm({ complaint, onSaved }: ComplaintUpdateFormProps) {
  const [activeAdmins, setActiveAdmins] = useState<Admin[]>([]);

  // Load the list of active admins once, when the form appears.
  useEffect(() => {
    let cancelled = false;

    async function loadAdmins() {
      try {
        const loadedAdmins = await fetchActiveAdmins();
        if (cancelled) {
          return;
        }
        setActiveAdmins(loadedAdmins);
      } catch (error) {
        if (cancelled) {
          return;
        }
        toast.error(getErrorMessage(error));
      }
    }

    void loadAdmins();

    return () => {
      cancelled = true;
    };
  }, []);

  const assigneeOptions = buildAssigneeOptions(activeAdmins, complaint);

  async function handleSubmit(values: ComplaintFormValues) {
    try {
      const savedComplaint = await updateComplaint(complaint.id, values, values.reason);
      toast.success("Complaint updated");
      onSaved(savedComplaint);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Formik
      initialValues={getInitialValues(complaint)}
      validationSchema={updateSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {(formik) => (
        <Form noValidate className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField name="status" label="Status" options={COMPLAINT_STATUS_OPTIONS} />
            <SelectField name="priority" label="Priority" options={COMPLAINT_PRIORITY_OPTIONS} />
            <SelectField name="assigned_admin_id" label="Assigned to" options={assigneeOptions} />
          </div>
          <TextareaField
            name="resolution_note"
            label="Resolution note"
            placeholder="What was done to fix this?"
          />
          <ChangeReasonField />
          <div className="flex justify-end">
            <Button type="submit" disabled={formik.isSubmitting}>
              {formik.isSubmitting ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  );
}
