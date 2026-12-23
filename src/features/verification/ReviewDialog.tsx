// ---------------------------------------------------------------------
// Pop-up to review one verification request: see the document, then
// approve it (with a note for the logs), or reject it with a reason the
// user will see (the same reason is kept in the logs).
// ---------------------------------------------------------------------
import { useState } from "react";
import { Link } from "@tanstack/react-router";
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
import { TextareaField } from "@/components/form/FormFields";
import { DetailGrid, DetailItem } from "@/components/shared/DetailItem";
import { ReasonDialog } from "@/components/shared/ReasonDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel, showValue } from "@/lib/format";
import { approveVerification, rejectVerification } from "@/services/verificationService";
import type { VerificationRow } from "@/services/verificationService";

const rejectSchema = Yup.object({
  reason: Yup.string()
    .trim()
    .min(5, "Write a short reason the user can act on")
    .max(500, "Use 500 characters or fewer")
    .required("A reason is required to reject"),
});

interface ReviewDialogProps {
  // The request to review, or null when the dialog is closed.
  request: VerificationRow | null;
  canReview: boolean;
  onClose: () => void;
  // Called after a request was approved or rejected, to reload the table.
  onSaved: () => void;
}

export function ReviewDialog({ request, canReview, onClose, onSaved }: ReviewDialogProps) {
  // When true, show the "reason for rejecting" form.
  const [rejecting, setRejecting] = useState(false);
  // When true, show the pop-up that asks for a note before approving.
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);

  function handleOpenChange(open: boolean) {
    if (!open) {
      setRejecting(false);
      onClose();
    }
  }

  async function handleApprove(note: string) {
    if (request === null) {
      return;
    }
    try {
      await approveVerification(request.id, note);
      toast.success("Request approved. The user is now verified.");
      onSaved();
      handleOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleReject(values: { reason: string }) {
    if (request === null) {
      return;
    }
    try {
      await rejectVerification(request.id, values.reason);
      toast.success("Request rejected");
      onSaved();
      handleOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (request === null) {
    return null;
  }

  let userName = "Unknown user";
  if (request.user !== null) {
    userName = request.user.full_name;
  }

  const isPending = request.status === "pending";
  // Approve / reject buttons first; the reason form after clicking Reject.
  const showDecisionButtons = canReview && isPending && !rejecting;
  const showRejectForm = canReview && isPending && rejecting;

  let fileLink = <span>No file uploaded</span>;
  if (request.document_url !== null) {
    fileLink = (
      <a
        href={request.document_url}
        target="_blank"
        rel="noreferrer"
        className="text-primary hover:underline"
      >
        Open document
      </a>
    );
  }

  return (
    <Dialog open={true} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Verification request</DialogTitle>
          <DialogDescription>
            Check that the document matches the user before approving.
          </DialogDescription>
        </DialogHeader>

        <DetailGrid>
          <DetailItem label="User">
            <Link
              to="/Users/$userId"
              params={{ userId: request.user_id }}
              className="font-medium hover:underline"
            >
              {userName}
            </Link>
          </DetailItem>
          <DetailItem label="Status">
            <StatusBadge value={request.status} />
          </DetailItem>
          <DetailItem label="Document">{formatLabel(request.document_type)}</DetailItem>
          <DetailItem label="Number">{request.document_number}</DetailItem>
          <DetailItem label="Sent">{formatDateTime(request.created_at)}</DetailItem>
          <DetailItem label="Reviewed">{formatDateTime(request.reviewed_at)}</DetailItem>
          <DetailItem label="File">{fileLink}</DetailItem>
          {request.status === "rejected" && (
            <DetailItem label="Rejection reason">{showValue(request.rejection_reason)}</DetailItem>
          )}
        </DetailGrid>

        {showDecisionButtons && (
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button onClick={() => setApproveDialogOpen(true)}>Approve</Button>
          </DialogFooter>
        )}

        {showRejectForm && (
          <Formik
            initialValues={{ reason: "" }}
            validationSchema={rejectSchema}
            onSubmit={handleReject}
          >
            {(formik) => (
              <Form noValidate className="flex flex-col gap-4">
                <TextareaField
                  name="reason"
                  label="Reason for rejecting"
                  placeholder="e.g. The photo is blurry. Please upload a clearer picture."
                  rows={3}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setRejecting(false)}>
                    Back
                  </Button>
                  <Button type="submit" variant="destructive" disabled={formik.isSubmitting}>
                    {formik.isSubmitting ? "Rejecting..." : "Reject request"}
                  </Button>
                </DialogFooter>
              </Form>
            )}
          </Formik>
        )}

        {/* Inside the review pop-up, so it opens on top of it. */}
        <ReasonDialog
          open={approveDialogOpen}
          onOpenChange={setApproveDialogOpen}
          title={`Approve ${userName}'s request?`}
          description="The user will be marked as verified."
          confirmLabel="Approve"
          onConfirm={(note) => handleApprove(note)}
        />
      </DialogContent>
    </Dialog>
  );
}
