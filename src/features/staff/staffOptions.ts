// ---------------------------------------------------------------------
// Choices and words for staff: jobs, employment types and statuses.
// Keep the values in step with the checks in
// supabase/migrations/20261225000600_staff_and_admin_details.sql.
// ---------------------------------------------------------------------
import type { EmploymentType, StaffJob, StaffStatus } from "@/types/database";
import type { SelectOption } from "@/types/options";

export const STAFF_JOB_OPTIONS: SelectOption[] = [
  { value: "counter_agent", label: "Counter agent" },
  { value: "driver", label: "Driver" },
  { value: "valet", label: "Valet" },
  { value: "mechanic", label: "Mechanic" },
  { value: "cleaner", label: "Cleaner / detailer" },
  { value: "fleet_coordinator", label: "Fleet coordinator" },
  { value: "branch_manager", label: "Branch manager" },
  { value: "security", label: "Security" },
  { value: "other", label: "Other" },
];

// What each job usually does, shown under the Job box as a hint.
export const STAFF_JOB_HINTS: Record<StaffJob, string> = {
  counter_agent: "Hands cars over and takes them back at the desk.",
  driver: "Moves cars between branches, workshops and customers. Needs a driver licence.",
  valet: "Brings cars to the door and parks returns. Needs a driver licence.",
  mechanic: "Repairs, tyres and safety checks.",
  cleaner: "Cleans, refuels and charges cars between rentals.",
  fleet_coordinator: "Plans transfers, services and which cars go where.",
  branch_manager: "Runs the branch: rosters, cash-up and escalations.",
  security: "Looks after the car park and keys.",
  other: "Describe what they do under Duties.",
};

export const EMPLOYMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: "permanent_full_time", label: "Permanent, full time" },
  { value: "permanent_part_time", label: "Permanent, part time" },
  { value: "contract", label: "Contract" },
  { value: "casual", label: "Casual" },
];

export const STAFF_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Working" },
  { value: "on_leave", label: "On leave" },
  { value: "left", label: "Left" },
];

// Filters on the Staff page ("" = any).
export const STAFF_JOB_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "All jobs" },
  ...STAFF_JOB_OPTIONS,
];
export const EMPLOYMENT_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: "", label: "All employment types" },
  ...EMPLOYMENT_TYPE_OPTIONS,
];
export const STAFF_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "current", label: "Working or on leave" },
  { value: "all", label: "Everyone" },
  ...STAFF_STATUS_OPTIONS,
];

// Jobs that drive customers' cars, so they need a licence on file.
export function jobNeedsLicence(job: string): boolean {
  return job === "driver" || job === "valet";
}

function findLabel(options: SelectOption[], value: string): string {
  for (const option of options) {
    if (option.value === value) {
      return option.label;
    }
  }
  return value;
}

export function getStaffJobLabel(job: StaffJob): string {
  return findLabel(STAFF_JOB_OPTIONS, job);
}

export function getEmploymentTypeLabel(type: EmploymentType): string {
  return findLabel(EMPLOYMENT_TYPE_OPTIONS, type);
}

export function getStaffStatusLabel(status: StaffStatus): string {
  return findLabel(STAFF_STATUS_OPTIONS, status);
}
