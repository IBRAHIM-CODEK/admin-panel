// ---------------------------------------------------------------------
// Pop-up that asks why before an update or delete, e.g. "Delete car?".
// The confirm button only works once a reason is typed; onConfirm gets
// the reason to pass on to the service function.
//
//   <ReasonDialog
//     open={open}
//     onOpenChange={setOpen}
//     title="Mark as paid?"
//     description="The payment can't be changed after this."
//     confirmLabel="Mark as paid"
//     onConfirm={(reason) => markPaid(payment.id, reason)}
//   />
// ---------------------------------------------------------------------
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { isReasonValid, MAX_REASON_LENGTH, MIN_REASON_LENGTH } from "@/lib/changeReason";

interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  // Use true for deletes and other actions that cannot be undone.
  destructive?: boolean;
  onConfirm: (reason: string) => Promise<void>;
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    // Clear the box when the dialog closes, so it starts empty next time.
    if (!nextOpen) {
      setReason("");
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirm() {
    setWorking(true);
    try {
      await onConfirm(reason.trim());
      handleOpenChange(false);
    } finally {
      setWorking(false);
    }
  }

  let buttonVariant: "destructive" | "default" = "default";
  if (destructive) {
    buttonVariant = "destructive";
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <Field>
          <FieldLabel htmlFor="change-reason">Reason or note</FieldLabel>
          <Textarea
            id="change-reason"
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            placeholder="Why are you doing this? It is kept in the logs."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <FieldDescription>At least {MIN_REASON_LENGTH} characters.</FieldDescription>
        </Field>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
          <Button
            variant={buttonVariant}
            disabled={working || !isReasonValid(reason)}
            onClick={handleConfirm}
          >
            {working ? "Working..." : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
