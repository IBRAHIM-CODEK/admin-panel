// ---------------------------------------------------------------------
// Form on the complaint page to set the priority and choose who
// handles the complaint.
//   - Priority:     only shown with "complaints.write"
//   - Assigned to:  only shown with "complaints.assign". Only admins who
//                   can resolve complaints are listed; the database
//                   tells them it was assigned to them (the bell).
// ---------------------------------------------------------------------
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { getAdminDisplayName } from "@/features/admins/adminText";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { updateComplaintTriage } from "@/services/complaintsService";
import type { ComplaintRow, ComplaintTriageInput } from "@/services/complaintsService";
import { useAppSelector } from "@/store/hooks";
import type { ComplaintPriority, ComplaintStaff } from "@/types/database";
import type { SelectOption } from "@/types/options";
import { COMPLAINT_PRIORITY_OPTIONS } from "./complaintOptions";

// The empty choice in the "Assigned to" dropdown.
const NOBODY_OPTION: SelectOption = { value: "", label: "Nobody" };

const triageSchema = Yup.object({
  priority: Yup.string().oneOf(["low", "medium", "high", "urgent"]).required(),
  assigned_admin_id: Yup.string(),
  reason: changeReasonRule,
});

interface TriageFormValues {
  priority: ComplaintPriority;
  // "" = nobody
  assigned_admin_id: string;
  reason: string;
}

// Choices for "Assigned to": Nobody, then every active admin who can
// resolve complaints. The signed-in admin is marked "(you)".
function buildAssigneeOptions(
  staff: ComplaintStaff[],
  complaint: ComplaintRow,
  myAdminId: string,
): SelectOption[] {
  const options: SelectOption[] = [NOBODY_OPTION];

  for (const member of staff) {
    const isCurrentAssignee = member.id === complaint.assigned_admin_id;
    const canBePicked = member.is_active && member.can_resolve;
    // Keep the current assignee in the list even if they can't be picked
    // any more (suspended, or lost the permission), so the name shows.
    if (!canBePicked && !isCurrentAssignee) {
      continue;
    }

    let label = getAdminDisplayName(member);
    if (member.id === myAdminId) {
      label = `${label} (you)`;
    }
    if (!canBePicked) {
      label = `${label} (can't resolve complaints now)`;
    }
    options.push({ value: member.id, label: label });
  }

  return options;
}

interface ComplaintTriageFormProps {
  complaint: ComplaintRow;
  staff: ComplaintStaff[];
  canEditDetails: boolean;
  canAssign: boolean;
  // Called with the saved complaint after a successful save.
  onSaved: (complaint: ComplaintRow) => void;
}

export function ComplaintTriageForm({
  complaint,
  staff,
  canEditDetails,
  canAssign,
  onSaved,
}: ComplaintTriageFormProps) {
  const admin = useAppSelector((state) => state.auth.admin);
  let myAdminId = "";
  if (admin !== null) {
    myAdminId = admin.id;
  }

  // Can the signed-in admin take this complaint themselves?
  const me = staff.find((member) => member.id === myAdminId);
  let canTakeIt = false;
  if (canAssign && me !== undefined && me.can_resolve) {
    canTakeIt = true;
  }

  let initialAssignee = "";
  if (complaint.assigned_admin_id !== null) {
    initialAssignee = complaint.assigned_admin_id;
  }

  const initialValues: TriageFormValues = {
    priority: complaint.priority,
    assigned_admin_id: initialAssignee,
    reason: "",
  };

  async function handleSubmit(values: TriageFormValues) {
    // Only send what this admin may change.
    const input: ComplaintTriageInput = {};
    if (canEditDetails) {
      input.priority = values.priority;
    }
    if (canAssign) {
      if (values.assigned_admin_id === "") {
        input.assigned_admin_id = null;
      } else {
        input.assigned_admin_id = values.assigned_admin_id;
      }
    }

    try {
      const savedComplaint = await updateComplaintTriage(complaint.id, input, values.reason);
      toast.success("Complaint updated");
      onSaved(savedComplaint);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={triageSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {(formik) => (
        <Form noValidate className="flex flex-col gap-6">
          <div className="grid items-end gap-4 sm:grid-cols-2">
            {canEditDetails && (
              <SelectField name="priority" label="Priority" options={COMPLAINT_PRIORITY_OPTIONS} />
            )}
            {canAssign && (
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <SelectField
                    name="assigned_admin_id"
                    label="Assigned to"
                    help={
                      "They get a message in the bell and see it under Assigned to me. It is unassigned by itself when resolved or closed."
                    }
                    options={buildAssigneeOptions(staff, complaint, myAdminId)}
                  />
                </div>
                {canTakeIt && formik.values.assigned_admin_id !== myAdminId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void formik.setFieldValue("assigned_admin_id", myAdminId)}
                  >
                    Assign to me
                  </Button>
                )}
              </div>
            )}
          </div>
          {canAssign && (
            <p className="-mt-3 text-xs text-muted-foreground">
              Only admins who can resolve complaints are listed. They get a message in the bell at
              the top of the page.
            </p>
          )}
          <ChangeReasonField />
          <div>
            <Button type="submit" disabled={formik.isSubmitting || !formik.dirty}>
              {formik.isSubmitting ? "Saving..." : "Save"}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  );
}
