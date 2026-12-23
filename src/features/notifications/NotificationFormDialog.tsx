// ---------------------------------------------------------------------
// Pop-up form to create a notification draft or edit an existing draft.
// Pass `notification={null}` to create.
// When the audience is "One user", a second dropdown
// appears to pick that person.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import type { SelectOption } from "@/types/options";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import {
  createNotification,
  fetchUserOptions,
  updateNotification,
} from "@/services/notificationsService";
import type { NotificationInput, RecipientOption } from "@/services/notificationsService";
import type { AppNotification } from "@/types/database";
import { AUDIENCE_OPTIONS } from "./notificationOptions";

// Same rules as the database constraints on public.notifications.
const notificationSchema = Yup.object({
  title: Yup.string().trim().max(120, "Use 120 characters or fewer").required("Enter a title"),
  body: Yup.string().trim().max(2000, "Use 2000 characters or fewer").required("Enter a message"),
  audience: Yup.string().oneOf(["all_users", "admins", "single_user"]).required(),
  user_id: Yup.string().when("audience", {
    is: "single_user",
    then: (schema) => schema.required("Pick a user"),
  }),
});

// Editing a draft also needs a reason (it is kept in the logs).
const editNotificationSchema = notificationSchema.shape({ reason: changeReasonRule });

// The form's values: the notification fields plus the reason for an edit.
interface NotificationFormValues extends NotificationInput {
  reason: string;
}

interface NotificationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new draft
  notification: AppNotification | null;
  onSaved: () => void;
}

// Work out the starting values of the form.
function getInitialValues(notification: AppNotification | null): NotificationFormValues {
  if (notification === null) {
    return { title: "", body: "", audience: "all_users", user_id: "", reason: "" };
  }

  let userId = "";
  if (notification.user_id !== null) {
    userId = notification.user_id;
  }

  return {
    title: notification.title,
    body: notification.body,
    audience: notification.audience,
    user_id: userId,
    reason: "",
  };
}

// Build a dropdown list of people, with an empty "Choose..." first.
function buildRecipientOptions(people: RecipientOption[], placeholder: string): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: placeholder }];
  for (const person of people) {
    options.push({ value: person.id, label: `${person.full_name} (${person.email})` });
  }
  return options;
}

export function NotificationFormDialog({
  open,
  onOpenChange,
  notification,
  onSaved,
}: NotificationFormDialogProps) {
  const [users, setUsers] = useState<RecipientOption[]>([]);

  // Load the list of users when the dialog opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;

    async function loadRecipients() {
      try {
        const loadedUsers = await fetchUserOptions();
        if (cancelled) {
          return;
        }
        setUsers(loadedUsers);
      } catch (error) {
        toast.error(getErrorMessage(error));
      }
    }

    void loadRecipients();
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function handleSubmit(values: NotificationFormValues) {
    try {
      if (notification === null) {
        await createNotification(values);
        toast.success("Draft saved");
      } else {
        await updateNotification(notification.id, values, values.reason);
        toast.success("Draft updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Title depend on whether we create or edit.
  let title = "New notification";
  let schema = notificationSchema;
  if (notification !== null) {
    title = "Edit draft";
    schema = editNotificationSchema;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Notifications are saved as drafts. Use Send on the list when it is ready.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(notification)}
          validationSchema={schema}
          onSubmit={handleSubmit}
        >
          {(formik) => (
            <Form noValidate className="flex flex-col gap-6">
              <FieldGroup className="gap-4">
                <TextField name="title" label="Title" />
                <TextareaField name="body" label="Message" rows={4} />
                <SelectField name="audience" label="Send to" options={AUDIENCE_OPTIONS} />

                {formik.values.audience === "single_user" && (
                  <SelectField
                    name="user_id"
                    label="User"
                    options={buildRecipientOptions(users, "Choose a user")}
                  />
                )}

                {notification !== null && <ChangeReasonField />}
              </FieldGroup>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Saving..." : "Save draft"}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
