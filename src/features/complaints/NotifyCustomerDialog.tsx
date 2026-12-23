// ---------------------------------------------------------------------
// Pop-up to send the customer who raised a complaint a message in the
// customer app (an in-app notification), e.g. "We've fixed it".
// It is also written in the complaint's history.
// The text starts from a template that matches the complaint's status.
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
import { TextareaField, TextField } from "@/components/form/FormFields";
import { getErrorMessage } from "@/lib/errors";
import { notifyComplaintCustomer } from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";

// Same limits as the notifications table.
const messageSchema = Yup.object({
  title: Yup.string().trim().max(120, "Use 120 characters or fewer").required("Enter a title"),
  body: Yup.string().trim().max(2000, "Use 2000 characters or fewer").required("Write the message"),
});

interface MessageValues {
  title: string;
  body: string;
}

// A starting text that fits the complaint's status.
function getTemplate(complaint: ComplaintRow): MessageValues {
  let firstName = "there";
  if (complaint.user !== null && complaint.user.full_name !== "") {
    firstName = complaint.user.full_name.split(" ")[0];
  }

  if (complaint.status === "resolved" || complaint.status === "closed") {
    let whatWeDid = "";
    if (complaint.resolution_note !== null) {
      whatWeDid = ` ${complaint.resolution_note}`;
    }
    return {
      title: "Your complaint has been resolved",
      body: `Hi ${firstName}, thanks for telling us about "${complaint.title}".${whatWeDid} Sorry for the trouble.`,
    };
  }

  return {
    title: "Update on your complaint",
    body: `Hi ${firstName}, we're looking into "${complaint.title}" and will be in touch soon.`,
  };
}

interface NotifyCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  complaint: ComplaintRow;
  onSent: () => void;
}

export function NotifyCustomerDialog({
  open,
  onOpenChange,
  complaint,
  onSent,
}: NotifyCustomerDialogProps) {
  async function handleSubmit(values: MessageValues) {
    try {
      await notifyComplaintCustomer(complaint.id, values.title, values.body);
      toast.success("Notification sent to the customer");
      onSent();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let customerName = "the customer";
  if (complaint.user !== null) {
    customerName = complaint.user.full_name;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Notify customer</DialogTitle>
          <DialogDescription>
            Sends {customerName} a notification in the customer app and notes it in this complaint's
            activity.
          </DialogDescription>
        </DialogHeader>
        {/* Rebuilt each time it opens, so the template matches the status. */}
        {open && (
          <Formik
            initialValues={getTemplate(complaint)}
            validationSchema={messageSchema}
            onSubmit={handleSubmit}
          >
            {(formik) => (
              <Form noValidate className="flex flex-col gap-6">
                <FieldGroup className="gap-4">
                  <TextField name="title" label="Title" />
                  <TextareaField name="body" label="Message" rows={5} />
                </FieldGroup>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={formik.isSubmitting}>
                    {formik.isSubmitting ? "Sending..." : "Send"}
                  </Button>
                </DialogFooter>
              </Form>
            )}
          </Formik>
        )}
      </DialogContent>
    </Dialog>
  );
}
