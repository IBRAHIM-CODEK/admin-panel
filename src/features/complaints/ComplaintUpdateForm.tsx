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
import type { SelectOption } from "@/components/shared/FilterSelect";
import { getErrorMessage } from "@/lib/errors";
import { fetchActiveAdmins, updateComplaint } from "@/services/complaintsService";
import type { ComplaintRow, ComplaintUpdateInput } from "@/services/complaintsService";
import { COMPLAINT_PRIORITY_OPTIONS, COMPLAINT_STATUS_OPTIONS } from "./complaintOptions";

// Same rules as the database constraints.
const updateSchema = Yup.object({
  status: Yup.string().oneOf(["open", "in_progress", "resolved", "closed"]).required(),
  priority: Yup.string().oneOf(["low", "medium", "high", "urgent"]).required(),
  assigned_admin_id: Yup.string(),
  resolution_note: Yup.string().trim().max(5000, "Use 5000 characters or fewer"),
});

// Work out the starting values of the form from the complaint.
function getInitialValues(complaint: ComplaintRow): ComplaintUpdateInput {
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
  };
}

interface ComplaintUpdateFormProps {
  complaint: ComplaintRow;
  // Called with the saved complaint after a successful save.
  onSaved: (complaint: ComplaintRow) => void;
}

export function ComplaintUpdateForm({ complaint, onSaved }: ComplaintUpdateFormProps) {
  // Choices for the "Assigned to" dropdown.
  const [adminOptions, setAdminOptions] = useState<SelectOption[]>([
    { value: "", label: "Nobody" },
  ]);

  // Load the list of active admins once, when the form appears.
  useEffect(() => {
    let cancelled = false;

    async function loadAdmins() {
      try {
        const admins = await fetchActiveAdmins();
        if (cancelled) {
          return;
        }
        const options: SelectOption[] = [{ value: "", label: "Nobody" }];
        for (const admin of admins) {
          let label = admin.email;
          if (admin.full_name !== "") {
            label = admin.full_name;
          }
          options.push({ value: admin.id, label: label });
        }
        setAdminOptions(options);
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

  // If the complaint is assigned to someone not in the list (for example a
  // suspended admin), add them so the dropdown still shows the right name.
  let options = adminOptions;
  const assignedId = complaint.assigned_admin_id;
  if (assignedId !== null && complaint.assigned_admin !== null) {
    let isInList = false;
    for (const option of adminOptions) {
      if (option.value === assignedId) {
        isInList = true;
      }
    }
    if (!isInList) {
      let label = complaint.assigned_admin.email;
      if (complaint.assigned_admin.full_name !== "") {
        label = complaint.assigned_admin.full_name;
      }
      options = [...adminOptions, { value: assignedId, label: label }];
    }
  }

  async function handleSubmit(values: ComplaintUpdateInput) {
    try {
      const savedComplaint = await updateComplaint(complaint.id, values);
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
            <SelectField name="assigned_admin_id" label="Assigned to" options={options} />
          </div>
          <TextareaField
            name="resolution_note"
            label="Resolution note"
            placeholder="What was done to fix this?"
          />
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
