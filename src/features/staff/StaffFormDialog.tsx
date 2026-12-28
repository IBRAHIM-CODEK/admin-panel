// ---------------------------------------------------------------------
// Pop-up form to add a staff member, or edit one.
// Pass `member={null}` to add. Drivers and valets need a licence;
// contracts need an end date; someone who left needs their last day.
// The database checks the same rules.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { fetchOpenBranches } from "@/services/branchesService";
import { createStaff, updateStaff } from "@/services/staffService";
import type { StaffInput } from "@/services/staffService";
import type { Branch, StaffJob, StaffMember } from "@/types/database";
import type { SelectOption } from "@/types/options";
import {
  EMPLOYMENT_TYPE_OPTIONS,
  jobNeedsLicence,
  STAFF_JOB_HINTS,
  STAFF_JOB_OPTIONS,
  STAFF_STATUS_OPTIONS,
} from "./staffOptions";
import { businessToday } from "@/lib/businessTime";

interface StaffFormValues extends StaffInput {
  reason: string;
}

const phoneRule = Yup.string()
  .trim()
  .matches(/^[+0-9 ()-]{6,30}$/, {
    message: "Use digits, spaces and + ( ) - only",
    excludeEmptyString: true,
  });

const staffSchema = Yup.object({
  full_name: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(120, "Use 120 characters or fewer")
    .required("Enter their name"),
  email: Yup.string().trim().email("Enter a valid email"),
  phone: phoneRule,
  job: Yup.string().required("Pick a job"),
  duties: Yup.string().max(500, "Use 500 characters or fewer"),
  employer: Yup.string().max(120, "Use 120 characters or fewer"),
  start_date: Yup.string().required("Enter the start date"),
  end_date: Yup.string()
    .when("employment_type", {
      is: "contract",
      then: (rule) => rule.required("A contract needs an end date"),
    })
    .when("status", {
      is: "left",
      then: (rule) => rule.required("Enter their last day"),
    })
    .test("after-start", "Can't be before the start date", function check(value) {
      const startDate: string = this.parent.start_date;
      if (value === undefined || value === "" || startDate === "") {
        return true;
      }
      return !dayjs(value).isBefore(dayjs(startDate));
    }),
  licence_number: Yup.string()
    .trim()
    .when("job", {
      is: (job: string) => jobNeedsLicence(job),
      then: (rule) => rule.required("Drivers and valets need a licence number"),
    })
    .test("length", "Use 4 to 30 characters", (value) => {
      return value === undefined || value === "" || (value.length >= 4 && value.length <= 30);
    }),
  licence_expiry: Yup.string().when("job", {
    is: (job: string) => jobNeedsLicence(job),
    then: (rule) => rule.required("Enter when the licence expires"),
  }),
  emergency_contact_name: Yup.string().max(120, "Use 120 characters or fewer"),
  emergency_contact_phone: phoneRule,
  notes: Yup.string().max(1000, "Use 1,000 characters or fewer"),
});

const editStaffSchema = staffSchema.shape({ reason: changeReasonRule });

// Null from the database -> "" for a text box.
function textOrEmpty(value: string | null): string {
  if (value === null) {
    return "";
  }
  return value;
}

function getInitialValues(member: StaffMember | null, defaultBranchId: string): StaffFormValues {
  if (member === null) {
    return {
      full_name: "",
      email: "",
      phone: "",
      branch_id: defaultBranchId,
      job: "counter_agent",
      duties: "",
      employment_type: "permanent_full_time",
      employer: "",
      status: "active",
      start_date: businessToday(),
      end_date: "",
      licence_number: "",
      licence_expiry: "",
      emergency_contact_name: "",
      emergency_contact_phone: "",
      notes: "",
      reason: "",
    };
  }
  return {
    full_name: member.full_name,
    email: textOrEmpty(member.email),
    phone: textOrEmpty(member.phone),
    branch_id: textOrEmpty(member.branch_id),
    job: member.job,
    duties: textOrEmpty(member.duties),
    employment_type: member.employment_type,
    employer: textOrEmpty(member.employer),
    status: member.status,
    start_date: member.start_date,
    end_date: textOrEmpty(member.end_date),
    licence_number: textOrEmpty(member.licence_number),
    licence_expiry: textOrEmpty(member.licence_expiry),
    emergency_contact_name: textOrEmpty(member.emergency_contact_name),
    emergency_contact_phone: textOrEmpty(member.emergency_contact_phone),
    notes: textOrEmpty(member.notes),
    reason: "",
  };
}

// "Not tied to one branch", then the open branches. A branch that was
// closed since keeps showing for the person who still has it.
function buildBranchOptions(branches: Branch[], member: StaffMember | null): SelectOption[] {
  const options: SelectOption[] = [
    { value: "", label: "No single branch (works across branches)" },
  ];
  for (const branch of branches) {
    options.push({ value: branch.id, label: branch.name });
  }
  if (member !== null && member.branch_id !== null) {
    const currentId = member.branch_id;
    if (!options.some((option) => option.value === currentId)) {
      options.push({ value: currentId, label: "Their current branch (closed)" });
    }
  }
  return options;
}

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = add a new staff member
  member: StaffMember | null;
  // Branch picked when adding (e.g. from a branch page). "" = none.
  defaultBranchId?: string;
  onSaved: () => void;
}

export function StaffFormDialog({
  open,
  onOpenChange,
  member,
  defaultBranchId = "",
  onSaved,
}: StaffFormDialogProps) {
  const [branches, setBranches] = useState<Branch[]>([]);

  useEffect(() => {
    fetchOpenBranches()
      .then(setBranches)
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
  }, []);

  async function handleSubmit(values: StaffFormValues) {
    try {
      if (member === null) {
        await createStaff(values);
        toast.success(`${values.full_name.trim()} added to the staff list`);
      } else {
        await updateStaff(member.id, values, values.reason);
        toast.success("Staff member updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let title = "Add a staff member";
  let schema = staffSchema;
  if (member !== null) {
    title = member.full_name;
    schema = editStaffSchema;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            People who work at the branches but don&apos;t use this panel. Admins and support staff
            are managed under All admins.
          </DialogDescription>
        </DialogHeader>
        <Formik
          initialValues={getInitialValues(member, defaultBranchId)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => {
            const needsLicence = jobNeedsLicence(formik.values.job);
            const isContractor =
              formik.values.employment_type === "contract" ||
              formik.values.employment_type === "casual";

            let endDateLabel = "End date (optional)";
            if (formik.values.employment_type === "contract") {
              endDateLabel = "Contract ends";
            } else if (formik.values.status === "left") {
              endDateLabel = "Last day";
            }

            let licenceLabel = "Driver licence number (optional)";
            let licenceExpiryLabel = "Licence expires (optional)";
            if (needsLicence) {
              licenceLabel = "Driver licence number";
              licenceExpiryLabel = "Licence expires";
            }

            return (
              <Form noValidate className="flex flex-col gap-6">
                <FieldGroup className="gap-4">
                  <TextField name="full_name" label="Full name" autoComplete="off" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      name="email"
                      label="Email (optional)"
                      type="email"
                      autoComplete="off"
                    />
                    <TextField
                      name="phone"
                      label="Phone (optional)"
                      type="tel"
                      autoComplete="off"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField
                      name="branch_id"
                      label="Branch"
                      options={buildBranchOptions(branches, member)}
                    />
                    <div className="flex flex-col gap-1">
                      <SelectField name="job" label="Job" options={STAFF_JOB_OPTIONS} />
                      <p className="text-xs text-muted-foreground">
                        {STAFF_JOB_HINTS[formik.values.job as StaffJob]}
                      </p>
                    </div>
                  </div>
                  <TextareaField
                    name="duties"
                    label="Duties (optional)"
                    placeholder="What they do day to day, e.g. early shift at the airport desk"
                    rows={2}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField
                      name="employment_type"
                      label="Employment"
                      help={
                        "A contract needs an end date. You get a reminder in the bell 30 days before anyone's end date."
                      }
                      options={EMPLOYMENT_TYPE_OPTIONS}
                    />
                    <SelectField name="status" label="Status" options={STAFF_STATUS_OPTIONS} />
                  </div>
                  {isContractor && (
                    <TextField
                      name="employer"
                      label="Agency or company (optional)"
                      description="Who they are contracted through, if not us."
                    />
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField name="start_date" label="Started" type="date" />
                    <TextField
                      name="end_date"
                      label={endDateLabel}
                      type="date"
                      description="You get a reminder 30 days before."
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField name="licence_number" label={licenceLabel} autoComplete="off" />
                    <TextField name="licence_expiry" label={licenceExpiryLabel} type="date" />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      name="emergency_contact_name"
                      label="Emergency contact (optional)"
                      autoComplete="off"
                    />
                    <TextField
                      name="emergency_contact_phone"
                      label="Emergency contact phone (optional)"
                      type="tel"
                      autoComplete="off"
                    />
                  </div>
                  <TextareaField name="notes" label="Notes (optional)" rows={2} />
                  {member !== null && <ChangeReasonField />}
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
            );
          }}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
