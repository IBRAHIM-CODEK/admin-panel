// ---------------------------------------------------------------------
// Pop-up form to create a notification draft or edit an existing draft.
// Pass `notification={null}` to create.
// "One user" shows a search box to find that person.
// "App versions" shows the versions customers run, to tick.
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
import { ChangeReasonField } from "@/components/form/ChangeReasonField";
import { SelectField, TextareaField, TextField } from "@/components/form/FormFields";
import { changeReasonRule } from "@/lib/changeReason";
import { getErrorMessage } from "@/lib/errors";
import { createNotification, updateNotification } from "@/services/notificationsService";
import type { NotificationInput } from "@/services/notificationsService";
import type { AppNotification } from "@/types/database";
import { AppVersionsField } from "./AppVersionsField";
import { APP_PLATFORM_OPTIONS, AUDIENCE_OPTIONS } from "./notificationOptions";
import { UserPickerField } from "@/features/users/UserPickerField";

// Same rules as the database constraints on public.notifications.
const notificationSchema = Yup.object({
  title: Yup.string().trim().max(120, "Use 120 characters or fewer").required("Enter a title"),
  body: Yup.string().trim().max(2000, "Use 2000 characters or fewer").required("Enter a message"),
  audience: Yup.string().oneOf(["all_users", "admins", "single_user", "app_versions"]).required(),
  user_id: Yup.string().when("audience", {
    is: "single_user",
    then: (schema) => schema.required("Find and pick a user"),
  }),
  app_versions: Yup.array(Yup.string().required()).when("audience", {
    is: "app_versions",
    then: (schema) =>
      schema.min(1, "Tick at least one version").max(20, "Pick 20 versions or fewer"),
  }),
  app_platform: Yup.string().oneOf(["", "ios", "android"]),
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
    return {
      title: "",
      body: "",
      audience: "all_users",
      user_id: "",
      app_versions: [],
      app_platform: "",
      reason: "",
    };
  }

  let userId = "";
  if (notification.user_id !== null) {
    userId = notification.user_id;
  }
  let appVersions: string[] = [];
  if (notification.app_versions !== null) {
    appVersions = notification.app_versions;
  }
  let appPlatform = "";
  if (notification.app_platform !== null) {
    appPlatform = notification.app_platform;
  }

  return {
    title: notification.title,
    body: notification.body,
    audience: notification.audience,
    user_id: userId,
    app_versions: appVersions,
    app_platform: appPlatform,
    reason: "",
  };
}

export function NotificationFormDialog({
  open,
  onOpenChange,
  notification,
  onSaved,
}: NotificationFormDialogProps) {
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
      <DialogContent className="max-h-[90vh] overflow-y-auto">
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
                <SelectField
                  name="audience"
                  label="Send to"
                  help={"Who gets the message when you send it. Drafts go to nobody."}
                  options={AUDIENCE_OPTIONS}
                />

                {formik.values.audience === "single_user" && <UserPickerField name="user_id" />}

                {formik.values.audience === "app_versions" && (
                  <>
                    <SelectField
                      name="app_platform"
                      label="Phones"
                      options={APP_PLATFORM_OPTIONS}
                    />
                    <AppVersionsField name="app_versions" platform={formik.values.app_platform} />
                  </>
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
