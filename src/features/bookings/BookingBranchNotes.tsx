// ---------------------------------------------------------------------
// Notes under the booking form's branches and dates:
//   - a warning when the pickup or return is outside the branch's
//     opening hours (the booking can still be saved: an admin may
//     have arranged it), from check_booking_branch_hours
//   - the one-way fee, when the car goes back to a different branch
// Must be placed inside the booking form's <Formik>.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { useFormikContext } from "formik";
import dayjs from "dayjs";
import { TriangleAlertIcon } from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { BookingInput } from "@/services/bookingsService";
import { checkBookingBranchHours } from "@/services/branchesService";
import type { Branch } from "@/types/database";
import { fromDateTimeInputValue } from "@/lib/businessTime";

// Wait this long after the last change before asking the database.
const CHECK_DELAY_MS = 400;

interface BookingBranchNotesProps {
  // The open branches the form offers.
  branches: Branch[];
}

export function BookingBranchNotes({ branches }: BookingBranchNotesProps) {
  const { values } = useFormikContext<BookingInput>();
  const [problems, setProblems] = useState<string[]>([]);

  const canCheck =
    values.pickup_branch_id !== "" &&
    values.return_branch_id !== "" &&
    dayjs(values.pickup_at).isValid() &&
    dayjs(values.return_at).isValid();

  useEffect(() => {
    if (!canCheck) {
      return;
    }
    // Ignore an answer that arrives after the values changed again.
    let stillWanted = true;
    const timer = setTimeout(() => {
      checkBookingBranchHours(
        values.pickup_branch_id,
        fromDateTimeInputValue(values.pickup_at),
        values.return_branch_id,
        fromDateTimeInputValue(values.return_at),
      )
        .then((found) => {
          if (stillWanted) {
            setProblems(found);
          }
        })
        .catch(() => {
          // Only a warning: if the check fails, show nothing.
          if (stillWanted) {
            setProblems([]);
          }
        });
    }, CHECK_DELAY_MS);
    return () => {
      stillWanted = false;
      clearTimeout(timer);
    };
  }, [
    canCheck,
    values.pickup_branch_id,
    values.return_branch_id,
    values.pickup_at,
    values.return_at,
  ]);

  // One-way: returned somewhere else, and that branch charges a fee.
  let oneWayNote = "";
  if (
    values.return_branch_id !== "" &&
    values.pickup_branch_id !== "" &&
    values.return_branch_id !== values.pickup_branch_id
  ) {
    const returnBranch = branches.find((branch) => branch.id === values.return_branch_id);
    if (returnBranch !== undefined && returnBranch.one_way_fee > 0) {
      oneWayNote =
        `One-way rental: ${returnBranch.name} charges ${formatMoney(returnBranch.one_way_fee)}, ` +
        "added to the booking when the car is handed over.";
    }
  }

  // Old warnings don't count once a branch or date is cleared.
  let shownProblems: string[] = [];
  if (canCheck) {
    shownProblems = problems;
  }

  if (shownProblems.length === 0 && oneWayNote === "") {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      {shownProblems.length > 0 && (
        <div className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Outside opening hours</p>
            {shownProblems.map((problem) => (
              <p key={problem}>{problem}</p>
            ))}
            <p className="text-xs opacity-80">You can still save it if staff will be there.</p>
          </div>
        </div>
      )}
      {oneWayNote !== "" && <p className="text-muted-foreground">{oneWayNote}</p>}
    </div>
  );
}
