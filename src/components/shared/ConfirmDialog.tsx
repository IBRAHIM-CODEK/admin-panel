// ---------------------------------------------------------------------
// A button that opens an "Are you sure?" pop-up asking for a reason.
// onConfirm only runs if the user types a reason and clicks confirm.
// Every use is an update or delete, so it always asks why (the reason
// is kept in the logs).
// ---------------------------------------------------------------------
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ReasonDialog } from "./ReasonDialog";

interface ConfirmDialogProps {
  // Text on the button that opens the dialog.
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel: string;
  // Use true for deletes and other actions that cannot be undone.
  destructive?: boolean;
  onConfirm: (reason: string) => Promise<void>;
}

export function ConfirmDialog({
  triggerLabel,
  title,
  description,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);

  let buttonVariant: "destructive" | "default" = "default";
  if (destructive) {
    buttonVariant = "destructive";
  }

  return (
    <>
      <Button variant={buttonVariant} onClick={() => setOpen(true)}>
        {triggerLabel}
      </Button>

      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        destructive={destructive}
        onConfirm={onConfirm}
      />
    </>
  );
}
