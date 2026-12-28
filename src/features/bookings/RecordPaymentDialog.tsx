// ---------------------------------------------------------------------
// Pop-up form to record money taken for a booking (rental, deposit,
// extra charge) or given back (refund).
//   - The amount starts as what is still owed for that kind.
//   - A refund names the payment it gives money back for, and can't be
//     more than what is left of it.
//   - Rental and extra charges can be paid "From the deposit" while some
//     of the deposit is still held.
// The database checks the same rules.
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
import { formatLabel, formatMoney } from "@/lib/format";
import { recordPayment } from "@/services/paymentsService";
import type { PaymentInput } from "@/services/paymentsService";
import type { Booking, Payment } from "@/types/database";
import type { SelectOption } from "@/types/options";
import {
  DEPOSIT_METHOD_OPTION,
  PAYMENT_KIND_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "@/features/payments/paymentOptions";
import { getRefundableAmount } from "./bookingMoney";
import type { BookingMoney } from "./bookingMoney";
import { withCurrency } from "@/lib/region";

// Same limits as the database constraints on payments.
const MAX_PAYMENT_AMOUNT = 100000;
const MAX_REFERENCE_LENGTH = 100;
const MAX_NOTE_LENGTH = 500;

// A payment that can be refunded, and the most that can go back.
interface RefundChoice {
  payment: Payment;
  maxRefund: number;
}

// Paid payments with money left to give back. A payment made from the
// deposit can't be refunded (give the deposit back instead), and only
// the part of the deposit still held can go back.
function getRefundChoices(payments: Payment[], money: BookingMoney): RefundChoice[] {
  const choices: RefundChoice[] = [];
  for (const payment of payments) {
    if (payment.status !== "paid" || payment.kind === "refund" || payment.method === "deposit") {
      continue;
    }
    let maxRefund = getRefundableAmount(payment, payments);
    if (payment.kind === "deposit") {
      maxRefund = Math.min(maxRefund, money.depositHeld);
    }
    if (maxRefund > 0) {
      choices.push({ payment: payment, maxRefund: maxRefund });
    }
  }
  return choices;
}

function buildRefundOptions(choices: RefundChoice[]): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: "Pick the payment to refund" }];
  for (const choice of choices) {
    let receipt = "No receipt";
    if (choice.payment.receipt_number !== null) {
      receipt = choice.payment.receipt_number;
    }
    options.push({
      value: choice.payment.id,
      label: `${receipt} · ${formatLabel(choice.payment.kind)} ${formatMoney(choice.payment.amount)} (up to ${formatMoney(choice.maxRefund)})`,
    });
  }
  return options;
}

// Card, cash and bank transfer; plus "From the deposit" for rental and
// extra charges while some deposit is held.
function buildMethodOptions(kind: string, money: BookingMoney): SelectOption[] {
  const canUseDeposit = (kind === "rental" || kind === "extra_charge") && money.depositHeld > 0;
  if (canUseDeposit) {
    return [...PAYMENT_METHOD_OPTIONS, DEPOSIT_METHOD_OPTION];
  }
  return PAYMENT_METHOD_OPTIONS;
}

// Rounded to cents, as text for the amount box ("" = nothing to suggest).
function toAmountText(amount: number): string {
  if (amount <= 0) {
    return "";
  }
  return String(Math.round(amount * 100) / 100);
}

// The amount to fill in ("" = the admin types it).
function getSuggestedAmount(
  values: PaymentInput,
  booking: Booking,
  money: BookingMoney,
  refundChoices: RefundChoice[],
): string {
  if (values.kind === "rental") {
    return toAmountText(money.stillOwed);
  }
  if (values.kind === "deposit") {
    return toAmountText(booking.deposit_amount - money.depositTaken);
  }
  if (values.kind === "extra_charge") {
    return toAmountText(money.chargesStillOwed);
  }
  const choice = refundChoices.find((item) => item.payment.id === values.refund_of);
  if (choice === undefined) {
    return "";
  }
  return toAmountText(choice.maxRefund);
}

interface FormFollowsChoicesProps {
  booking: Booking;
  money: BookingMoney;
  refundChoices: RefundChoice[];
}

// When the admin picks another kind or another payment to refund, fill
// in the matching amount, and go back to "Card" if "From the deposit"
// can't be used for the new kind. Must be inside the <Formik>.
function FormFollowsChoices({ booking, money, refundChoices }: FormFollowsChoicesProps) {
  const { values, setFieldValue } = useFormikContext<PaymentInput>();
  const choiceKey = `${values.kind}|${values.refund_of}`;
  // The choices before the latest change. The form opens with the right amount.
  const previousKey = useRef(choiceKey);

  useEffect(() => {
    if (choiceKey === previousKey.current) {
      return;
    }
    previousKey.current = choiceKey;
    void setFieldValue("amount", getSuggestedAmount(values, booking, money, refundChoices));
    const methods = buildMethodOptions(values.kind, money);
    if (!methods.some((option) => option.value === values.method)) {
      void setFieldValue("method", "card");
    }
  }, [choiceKey, values, booking, money, refundChoices, setFieldValue]);

  return null;
}

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking;
  // Every payment of the booking (to pick one to refund).
  payments: Payment[];
  // What has been paid so far, for the suggested amount.
  money: BookingMoney;
  // Called after the payment is saved, to reload the page.
  onSaved: () => void;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  booking,
  payments,
  money,
  onSaved,
}: RecordPaymentDialogProps) {
  const refundChoices = getRefundChoices(payments, money);

  const initialValues: PaymentInput = {
    kind: "rental",
    method: "card",
    amount: toAmountText(money.stillOwed),
    status: "paid",
    reference: "",
    note: "",
    refund_of: "",
  };

  // The most this payment can be, from what the admin picked.
  function getMaxAmount(values: PaymentInput): number {
    if (values.kind === "refund") {
      const choice = refundChoices.find((item) => item.payment.id === values.refund_of);
      if (choice !== undefined) {
        return choice.maxRefund;
      }
    }
    if (values.method === "deposit") {
      return money.depositHeld;
    }
    return MAX_PAYMENT_AMOUNT;
  }

  const paymentSchema = Yup.object({
    kind: Yup.string().oneOf(["rental", "deposit", "extra_charge", "refund"]).required(),
    method: Yup.string().oneOf(["card", "cash", "bank_transfer", "deposit"]).required(),
    refund_of: Yup.string().when("kind", {
      is: "refund",
      then: (rule) => rule.required("Pick the payment to refund"),
    }),
    amount: Yup.string()
      .required("Enter the amount")
      .test("amount-range", function check(value) {
        const amount = Number(value);
        const max = getMaxAmount(this.parent as PaymentInput);
        if (!(amount > 0)) {
          return this.createError({ message: "Enter more than 0" });
        }
        if (amount > max) {
          return this.createError({ message: `At most ${formatMoney(max)}` });
        }
        return true;
      }),
    status: Yup.string().oneOf(["paid", "pending"]).required(),
    reference: Yup.string()
      .trim()
      .max(MAX_REFERENCE_LENGTH, `Use ${MAX_REFERENCE_LENGTH} characters or fewer`),
    note: Yup.string().trim().max(MAX_NOTE_LENGTH, `Use ${MAX_NOTE_LENGTH} characters or fewer`),
  });

  async function handleSubmit(values: PaymentInput) {
    try {
      await recordPayment(booking.id, values);
      if (values.kind === "refund") {
        toast.success("Refund recorded");
      } else {
        toast.success("Payment recorded");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            A paid payment can't be changed later. To give money back, record a refund for it.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={initialValues}
          validationSchema={paymentSchema}
          onSubmit={handleSubmit}
        >
          {(formik) => {
            const isRefund = formik.values.kind === "refund";
            let methodLabel = "Paid by";
            if (isRefund) {
              methodLabel = "Given back by";
            }
            let depositNote = null;
            if (formik.values.method === "deposit") {
              depositNote = (
                <p className="text-xs text-muted-foreground">
                  {formatMoney(money.depositHeld)} of the deposit is still held. Using it lowers
                  what is given back at the end.
                </p>
              );
            }

            return (
              <Form noValidate className="flex flex-col gap-6">
                <FormFollowsChoices booking={booking} money={money} refundChoices={refundChoices} />
                <FieldGroup className="gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField name="kind" label="What for" options={PAYMENT_KIND_OPTIONS} />
                    <SelectField
                      name="method"
                      label={methodLabel}
                      help="From the deposit takes the money out of the deposit already paid, so it isn't counted twice in reports."
                      options={buildMethodOptions(formik.values.kind, money)}
                    />
                  </div>
                  {isRefund && refundChoices.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Nothing on this booking can be refunded yet.
                    </p>
                  )}
                  {isRefund && refundChoices.length > 0 && (
                    <SelectField
                      name="refund_of"
                      label="Refund which payment"
                      help={"A refund can't be more than what is left of the payment it refunds."}
                      options={buildRefundOptions(refundChoices)}
                    />
                  )}
                  {depositNote}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField name="amount" label={withCurrency("Amount")} type="number" />
                    <SelectField
                      name="status"
                      label="Status"
                      help={
                        "Only Paid payments count towards the balance and get a receipt. Use Pending for a card or transfer that is still going through."
                      }
                      options={PAYMENT_STATUS_OPTIONS}
                    />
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
            );
          }}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
