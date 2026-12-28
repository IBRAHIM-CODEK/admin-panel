// ---------------------------------------------------------------------
// Pop-up to set a branch's opening hours, one line per weekday.
// The booking form warns when a pickup or return falls outside them.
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
import { CheckboxField, TextField } from "@/components/form/FormFields";
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { setBranchHours } from "@/services/branchesService";
import type { DayHoursInput } from "@/services/branchesService";
import type { BranchHours } from "@/types/database";
import { shortTime, WEEKDAY_NAMES } from "./branchHoursText";

interface DayValues {
  weekday: number;
  closed: boolean;
  // "08:00" from <input type="time">
  opens_at: string;
  closes_at: string;
}

interface HoursFormValues {
  days: DayValues[];
  reason: string;
}

// When the branch has no hours yet, the form starts with these.
const DEFAULT_OPENS = "08:00";
const DEFAULT_CLOSES = "18:00";

const hoursSchema = Yup.object({
  days: Yup.array().of(
    Yup.object({
      closed: Yup.boolean(),
      opens_at: Yup.string().when("closed", {
        is: false,
        then: (rule) => rule.required("Enter the opening time"),
      }),
      closes_at: Yup.string().when("closed", {
        is: false,
        then: (rule) =>
          rule
            .required("Enter the closing time")
            .test("after-opening", "Closes after it opens", function check(value) {
              const opensAt: string = this.parent.opens_at;
              return opensAt === undefined || opensAt === "" || value > opensAt;
            }),
      }),
    }),
  ),
  reason: changeReasonRule,
});

function getInitialValues(hours: BranchHours[]): HoursFormValues {
  const days: DayValues[] = [];
  for (let weekday = 1; weekday <= 7; weekday++) {
    const day = hours.find((item) => item.weekday === weekday);
    if (hours.length === 0) {
      days.push({
        weekday: weekday,
        closed: false,
        opens_at: DEFAULT_OPENS,
        closes_at: DEFAULT_CLOSES,
      });
    } else if (day === undefined || day.opens_at === null || day.closes_at === null) {
      days.push({ weekday: weekday, closed: true, opens_at: "", closes_at: "" });
    } else {
      days.push({
        weekday: weekday,
        closed: false,
        opens_at: shortTime(day.opens_at),
        closes_at: shortTime(day.closes_at),
      });
    }
  }
  return { days: days, reason: "" };
}

function toHoursInput(days: DayValues[]): DayHoursInput[] {
  return days.map((day) => {
    if (day.closed) {
      return { weekday: day.weekday, opens_at: null, closes_at: null };
    }
    return { weekday: day.weekday, opens_at: day.opens_at, closes_at: day.closes_at };
  });
}

interface BranchHoursDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string;
  hours: BranchHours[];
  onSaved: () => void;
}

export function BranchHoursDialog({
  open,
  onOpenChange,
  branchId,
  hours,
  onSaved,
}: BranchHoursDialogProps) {
  async function handleSubmit(values: HoursFormValues) {
    try {
      await setBranchHours(branchId, toHoursInput(values.days), values.reason);
      toast.success("Opening hours saved");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Opening hours</DialogTitle>
          <DialogDescription>
            In the business&apos;s time zone. The booking form warns when a pickup or return falls
            outside these hours.
          </DialogDescription>
        </DialogHeader>
        <Formik
          initialValues={getInitialValues(hours)}
          validationSchema={hoursSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-3">
                {/* Column headings on wide screens; phones show a label per box. */}
                <div className="hidden text-xs text-muted-foreground sm:grid sm:grid-cols-[7rem_6rem_1fr_1fr] sm:gap-3">
                  <span>Day</span>
                  <span />
                  <span>Opens</span>
                  <span>Closes</span>
                </div>
                {formik.values.days.map((day, index) => (
                  <div
                    key={day.weekday}
                    className="grid items-start gap-3 sm:grid-cols-[7rem_6rem_1fr_1fr]"
                  >
                    <p className="pt-2 text-sm font-medium">{WEEKDAY_NAMES[day.weekday]}</p>
                    <div className="pt-2">
                      <CheckboxField name={`days.${index}.closed`} label="Closed" />
                    </div>
                    {!day.closed && (
                      <>
                        <TextField
                          name={`days.${index}.opens_at`}
                          label={`${WEEKDAY_NAMES[day.weekday]} opens`}
                          labelClassName="sm:sr-only"
                          type="time"
                        />
                        <TextField
                          name={`days.${index}.closes_at`}
                          label={`${WEEKDAY_NAMES[day.weekday]} closes`}
                          labelClassName="sm:sr-only"
                          type="time"
                        />
                      </>
                    )}
                  </div>
                ))}
                <ChangeReasonField />
              </FieldGroup>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save hours"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
