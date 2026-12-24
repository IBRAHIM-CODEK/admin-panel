// ---------------------------------------------------------------------
// Pop-up form to add a pricing rule or edit one.
// Pass `rule={null}` to add.
//
// A rule changes the price per day by a percentage. Seasons and weekend
// rules add up (Summer +15% and Weekend +10% both count); for long
// rentals only the biggest matching tier counts.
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { createPricingRule, updatePricingRule } from "@/services/pricingService";
import type { PricingRuleInput } from "@/services/pricingService";
import { CAR_CATEGORY_OPTIONS } from "@/features/cars/carOptions";
import type { Branch, CarCategory, PricingRule, PricingRuleKind } from "@/types/database";
import type { SelectOption } from "@/types/options";
import { PRICING_RULE_KIND_OPTIONS } from "./pricingOptions";

// The select value meaning "no limit".
const ANY = "any";

interface RuleFormValues {
  name: string;
  kind: PricingRuleKind;
  // Text boxes give strings (or numbers once typed).
  percent_change: string | number;
  starts_on: string;
  ends_on: string;
  min_days: string | number;
  category: string;
  branch_id: string;
  reason: string;
}

// Same limits as the database.
const ruleSchema = Yup.object({
  name: Yup.string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(80, "Use 80 characters or fewer")
    .required("Enter a name"),
  kind: Yup.string().oneOf(["season", "weekend", "long_rental"]).required(),
  percent_change: Yup.number()
    .typeError("Enter a number, e.g. 15 or -10")
    .min(-90, "At most 90% cheaper")
    .max(200, "At most 200% dearer")
    .notOneOf([0], "0% wouldn't change anything")
    .required("Enter the change in %"),
  starts_on: Yup.string().when("kind", {
    is: "season",
    then: (rule) => rule.required("Pick the first day"),
  }),
  ends_on: Yup.string().when("kind", {
    is: "season",
    then: (rule) =>
      rule
        .required("Pick the last day")
        .test("after-start", "The last day can't be before the first", function check(value) {
          const startsOn: string = this.parent.starts_on;
          return startsOn === undefined || startsOn === "" || value >= startsOn;
        }),
  }),
  min_days: Yup.number().when("kind", {
    is: "long_rental",
    then: (rule) =>
      rule
        .typeError("Enter a number of days")
        .integer("Whole days only")
        .min(2, "At least 2 days")
        .max(365, "At most 365 days")
        .required("Enter the fewest days"),
    otherwise: (rule) => rule.notRequired(),
  }),
});

const newRuleSchema = ruleSchema;
const editRuleSchema = ruleSchema.shape({ reason: changeReasonRule });

function getInitialValues(rule: PricingRule | null): RuleFormValues {
  if (rule === null) {
    return {
      name: "",
      kind: "season",
      percent_change: "",
      starts_on: "",
      ends_on: "",
      min_days: "",
      category: ANY,
      branch_id: ANY,
      reason: "",
    };
  }
  let category: string = ANY;
  if (rule.category !== null) {
    category = rule.category;
  }
  let branchId = ANY;
  if (rule.branch_id !== null) {
    branchId = rule.branch_id;
  }
  let minDays = "";
  if (rule.min_days !== null) {
    minDays = String(rule.min_days);
  }
  let startsOn = "";
  if (rule.starts_on !== null) {
    startsOn = rule.starts_on;
  }
  let endsOn = "";
  if (rule.ends_on !== null) {
    endsOn = rule.ends_on;
  }
  return {
    name: rule.name,
    kind: rule.kind,
    percent_change: String(rule.percent_change),
    starts_on: startsOn,
    ends_on: endsOn,
    min_days: minDays,
    category: category,
    branch_id: branchId,
    reason: "",
  };
}

// Only the fields that belong to the kind are sent; the rest are null.
function toRuleInput(values: RuleFormValues): PricingRuleInput {
  let startsOn: string | null = null;
  let endsOn: string | null = null;
  if (values.kind === "season") {
    startsOn = values.starts_on;
    endsOn = values.ends_on;
  }
  let minDays: number | null = null;
  if (values.kind === "long_rental") {
    minDays = Number(values.min_days);
  }
  let category: CarCategory | null = null;
  if (values.category !== ANY) {
    category = values.category as CarCategory;
  }
  let branchId: string | null = null;
  if (values.branch_id !== ANY) {
    branchId = values.branch_id;
  }
  return {
    name: values.name.trim(),
    kind: values.kind,
    percent_change: Number(values.percent_change),
    starts_on: startsOn,
    ends_on: endsOn,
    min_days: minDays,
    category: category,
    branch_id: branchId,
  };
}

interface PricingRuleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = add a new rule
  rule: PricingRule | null;
  branches: Branch[];
  onSaved: () => void;
}

export function PricingRuleFormDialog({
  open,
  onOpenChange,
  rule,
  branches,
  onSaved,
}: PricingRuleFormDialogProps) {
  let title = "Add pricing rule";
  let schema = newRuleSchema;
  if (rule !== null) {
    title = "Edit pricing rule";
    schema = editRuleSchema;
  }

  const categoryOptions: SelectOption[] = [
    { value: ANY, label: "Every category" },
    ...CAR_CATEGORY_OPTIONS,
  ];
  const branchOptions: SelectOption[] = [{ value: ANY, label: "Every branch" }];
  for (const branch of branches) {
    branchOptions.push({ value: branch.id, label: branch.name });
  }

  async function handleSubmit(values: RuleFormValues) {
    try {
      if (rule === null) {
        await createPricingRule(toRuleInput(values));
        toast.success("Pricing rule added");
      } else {
        await updatePricingRule(rule.id, toRuleInput(values), values.reason);
        toast.success("Pricing rule updated");
      }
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
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Changes the price per day of new bookings by a percentage. Bookings that are already
            made keep their price.
          </DialogDescription>
        </DialogHeader>
        <Formik
          initialValues={getInitialValues(rule)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="name" label="Name" placeholder="Summer holidays" />
                <SelectField
                  name="kind"
                  label="When it applies"
                  help={
                    "Seasons and weekend rules change the price on the days they cover. Length rules give a discount for longer rentals."
                  }
                  options={PRICING_RULE_KIND_OPTIONS}
                />
                {formik.values.kind === "season" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField name="starts_on" label="First pickup day" type="date" />
                    <TextField name="ends_on" label="Last pickup day" type="date" />
                  </div>
                )}
                {formik.values.kind === "long_rental" && (
                  <TextField
                    name="min_days"
                    label="Fewest rental days"
                    type="number"
                    description="Only the biggest matching tier counts, so 7+ and 28+ day discounts can both exist."
                  />
                )}
                <TextField
                  name="percent_change"
                  label="Change to the price per day (%)"
                  type="number"
                  placeholder="15"
                  description="15 makes it 15% dearer; -10 makes it 10% cheaper."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="category" label="Car category" options={categoryOptions} />
                  <SelectField name="branch_id" label="Pickup branch" options={branchOptions} />
                </div>
                {rule !== null && <ChangeReasonField />}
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
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
