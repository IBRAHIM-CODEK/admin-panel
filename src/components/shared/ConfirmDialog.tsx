// ---------------------------------------------------------------------
// "Are you sure?" pop-up. Shows a button; clicking it opens the dialog,
// and onConfirm only runs if the user clicks the confirm button.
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

interface ConfirmDialogProps {
  // Text on the button that opens the dialog.
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel: string;
  // Use true for deletes and other actions that cannot be undone.
  destructive?: boolean;
  onConfirm: () => Promise<void>;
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
  const [working, setWorking] = useState(false);

  async function handleConfirm() {
    setWorking(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setWorking(false);
    }
  }

  let buttonVariant: "destructive" | "default" = "default";
  if (destructive) {
    buttonVariant = "destructive";
  }

  return (
    <>
      <Button variant={buttonVariant} onClick={() => setOpen(true)}>
        {triggerLabel}
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
            <Button variant={buttonVariant} disabled={working} onClick={handleConfirm}>
              {working ? "Working..." : confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
