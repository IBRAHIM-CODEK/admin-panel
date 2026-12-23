// ---------------------------------------------------------------------
// Pop-up form to create a notification draft or edit an existing draft.
// Pass `notification={null}` to create.
// When the audience is "One user" or "One driver", a second dropdown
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
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import type { SelectOption } from "@/components/shared/FilterSelect";
import { getErrorMessage } from "@/lib/errors";
import {
  createNotification,
  fetchDriverOptions,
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
  audience: Yup.string()
    .oneOf(["all_users", "all_drivers", "admins", "single_user", "single_driver"])
    .required(),
  user_id: Yup.string().when("audience", {
    is: "single_user",
    then: (schema) => schema.required("Pick a user"),
  }),
  driver_id: Yup.string().when("audience", {
    is: "single_driver",
    then: (schema) => schema.required("Pick a driver"),
  }),
});

interface NotificationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null = create a new draft
  notification: AppNotification | null;
  onSaved: () => void;
}

// Work out the starting values of the form.
function getInitialValues(notification: AppNotification | null): NotificationInput {
  if (notification === null) {
    return { title: "", body: "", audience: "all_users", user_id: "", driver_id: "" };
  }

  let userId = "";
  if (notification.user_id !== null) {
    userId = notification.user_id;
  }
  let driverId = "";
  if (notification.driver_id !== null) {
    driverId = notification.driver_id;
  }

  return {
    title: notification.title,
    body: notification.body,
    audience: notification.audience,
    user_id: userId,
    driver_id: driverId,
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
  const isEditing = notification !== null;
  const [users, setUsers] = useState<RecipientOption[]>([]);
  const [drivers, setDrivers] = useState<RecipientOption[]>([]);

  // Load the user and driver lists when the dialog opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;

    async function loadRecipients() {
      try {
        // Start the requests together instead of one after another.
        const [loadedUsers, loadedDrivers] = await Promise.all([
          fetchUserOptions(),
          fetchDriverOptions(),
        ]);
        if (cancelled) {
          return;
        }
        setUsers(loadedUsers);
        setDrivers(loadedDrivers);
      } catch (error) {
        toast.error(getErrorMessage(error));
      }
    }

    void loadRecipients();
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function handleSubmit(values: NotificationInput) {
    try {
      if (notification === null) {
        await createNotification(values);
        toast.success("Draft saved");
      } else {
        await updateNotification(notification.id, values);
        toast.success("Draft updated");
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit draft" : "New notification"}</DialogTitle>
          <DialogDescription>
            Notifications are saved as drafts. Use Send on the list when it is ready.
          </DialogDescription>
        </DialogHeader>

        <Formik
          initialValues={getInitialValues(notification)}
          validationSchema={notificationSchema}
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

                {formik.values.audience === "single_driver" && (
                  <SelectField
                    name="driver_id"
                    label="Driver"
                    options={buildRecipientOptions(drivers, "Choose a driver")}
                  />
                )}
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
