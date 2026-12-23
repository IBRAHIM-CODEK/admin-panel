// ---------------------------------------------------------------------
// Pop-up form to record money taken for a booking (rental, deposit,
// extra charge) or given back (refund).
// The amount starts as what is still owed for the rental, or as the
// agreed deposit when "Deposit" is picked.
// ---------------------------------------------------------------------
import { useEffect, useRef } from "react";
import { Form, Formik, useFormikContext } from "formik";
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
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import { recordPayment } from "@/services/paymentsService";
import type { PaymentInput } from "@/services/paymentsService";
import type { Booking } from "@/types/database";
import {
  PAYMENT_KIND_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/features/payments/paymentOptions";
import type { BookingMoney } from "./bookingMoney";

// Same limits as the database constraints on payments.
const MAX_PAYMENT_AMOUNT = 100000;
const MAX_REFERENCE_LENGTH = 100;
const MAX_NOTE_LENGTH = 500;

function isAmountInRange(value: string | undefined): boolean {
  const amount = Number(value);
  return amount > 0 && amount <= MAX_PAYMENT_AMOUNT;
}

const paymentSchema = Yup.object({
  kind: Yup.string().oneOf(["rental", "deposit", "extra_charge", "refund"]).required(),
  method: Yup.string().oneOf(["card", "cash", "bank_transfer"]).required(),
  amount: Yup.string()
    .required("Enter the amount")
    .test("amount-range", `Enter more than 0 and at most ${MAX_PAYMENT_AMOUNT}`, isAmountInRange),
  status: Yup.string().oneOf(["paid", "pending"]).required(),
  reference: Yup.string()
    .trim()
    .max(MAX_REFERENCE_LENGTH, `Use ${MAX_REFERENCE_LENGTH} characters or fewer`),
  note: Yup.string().trim().max(MAX_NOTE_LENGTH, `Use ${MAX_NOTE_LENGTH} characters or fewer`),
});

// The amount to fill in for a kind of payment ("" = the admin types it).
function getSuggestedAmount(kind: string, booking: Booking, money: BookingMoney): string {
  if (kind === "rental" && money.stillOwed > 0) {
    return String(money.stillOwed);
  }
  if (kind === "deposit" && booking.deposit_amount > 0) {
    return String(booking.deposit_amount);
  }
  return "";
}

interface AmountFollowsKindProps {
  booking: Booking;
  money: BookingMoney;
}

// When the admin picks another kind, fill in that kind's amount.
// Must be placed inside the <Formik>. Shows nothing.
function AmountFollowsKind({ booking, money }: AmountFollowsKindProps) {
  const { values, setFieldValue } = useFormikContext<PaymentInput>();
  const kind = values.kind;
  // The kind before the latest change. The form opens with the right amount.
  const previousKind = useRef(kind);

  useEffect(() => {
    if (kind === previousKind.current) {
      return;
    }
    previousKind.current = kind;
    void setFieldValue("amount", getSuggestedAmount(kind, booking, money));
  }, [kind, booking, money, setFieldValue]);

  return null;
}

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking;
  // What has been paid so far, for the suggested amount.
  money: BookingMoney;
  // Called after the payment is saved, to reload the page.
  onSaved: () => void;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  booking,
  money,
  onSaved,
}: RecordPaymentDialogProps) {
  const initialValues: PaymentInput = {
    kind: "rental",
    method: "card",
    amount: getSuggestedAmount("rental", booking, money),
    status: "paid",
    reference: "",
    note: "",
  };

  async function handleSubmit(values: PaymentInput) {
    try {
      await recordPayment(booking.id, values);
      toast.success("Payment recorded");
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            A paid payment can't be changed later. To give money back, record a refund.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={paymentSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <AmountFollowsKind booking={booking} money={money} />
              <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="kind" label="What for" options={PAYMENT_KIND_OPTIONS} />
                  <SelectField name="method" label="Paid by" options={PAYMENT_METHOD_OPTIONS} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="amount" label="Amount ($)" type="number" />
                  <SelectField name="status" label="Status" options={PAYMENT_STATUS_OPTIONS} />
                </div>
                <TextField
                  name="reference"
                  label="Reference (optional)"
                  placeholder="Card terminal or bank reference"
                />
                <TextareaField name="note" label="Note (optional)" rows={2} />
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Record payment"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
