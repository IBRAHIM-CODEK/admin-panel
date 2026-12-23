// ---------------------------------------------------------------------
// The history of a complaint, oldest first: when it was raised, notes,
// status changes, reassignments and messages sent to the customer.
// Admins involved in the complaint can add a note at the bottom, e.g.
// "Called the customer, offered a refund". Notes can't be edited or
// deleted, so the history stays true.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import type { FormikHelpers } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/form/FormFields";
import { InfoCard } from "@/components/shared/InfoCard";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime, formatLabel } from "@/lib/format";
import { addComplaintNote, fetchComplaintActivity } from "@/services/complaintsService";
import type { ComplaintRow } from "@/services/complaintsService";
import type { ComplaintActivity } from "@/types/database";

const MAX_NOTE_LENGTH = 2000;

const noteSchema = Yup.object({
  note: Yup.string()
    .trim()
    .max(MAX_NOTE_LENGTH, `Use ${MAX_NOTE_LENGTH} characters or fewer`)
    .required("Write the note first"),
});

interface NoteFormValues {
  note: string;
}

// One line of the history, as a sentence.
// getName turns an admin id into a name.
function describeActivity(
  activity: ComplaintActivity,
  getName: (adminId: string | null) => string,
): string {
  const who = getName(activity.actor_id);

  if (activity.kind === "note") {
    return `${who} added a note`;
  }

  if (activity.kind === "status") {
    return `${who} changed the status from ${formatLabel(activity.old_value)} to ${formatLabel(activity.new_value)}`;
  }

  if (activity.kind === "customer_notified") {
    return `${who} sent the customer a notification: "${activity.body}"`;
  }

  // assignment
  if (activity.new_value === null) {
    return `${who} unassigned it (it was with ${getName(activity.old_value)})`;
  }
  if (activity.old_value === null) {
    return `${who} assigned it to ${getName(activity.new_value)}`;
  }
  return `${who} moved it from ${getName(activity.old_value)} to ${getName(activity.new_value)}`;
}

interface ComplaintActivityCardProps {
  complaint: ComplaintRow;
  getStaffName: (adminId: string | null) => string;
  canAddNote: boolean;
  // Change this number to load the history again (after a save).
  reloadCount: number;
}

export function ComplaintActivityCard({
  complaint,
  getStaffName,
  canAddNote,
  reloadCount,
}: ComplaintActivityCardProps) {
  const [activities, setActivities] = useState<ComplaintActivity[]>([]);
  // Bumped after adding a note, to load the history again.
  const [noteCount, setNoteCount] = useState(0);

  useEffect(() => {
    // Set to true if the page closes before loading finishes.
    let cancelled = false;

    async function loadActivity() {
      try {
        const loaded = await fetchComplaintActivity(complaint.id);
        if (!cancelled) {
          setActivities(loaded);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error));
        }
      }
    }

    void loadActivity();

    return () => {
      cancelled = true;
    };
  }, [complaint.id, reloadCount, noteCount]);

  // A deleted admin shows as "Someone"; the database itself has no name.
  function getName(adminId: string | null): string {
    if (adminId === null) {
      return "Someone";
    }
    return getStaffName(adminId);
  }

  async function handleAddNote(values: NoteFormValues, helpers: FormikHelpers<NoteFormValues>) {
    try {
      await addComplaintNote(complaint.id, values.note);
      helpers.resetForm();
      setNoteCount(noteCount + 1);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <InfoCard title="Activity">
      <ol className="flex flex-col gap-4 border-l pl-4">
        <li className="flex flex-col gap-0.5 text-sm">
          <span>Complaint raised</span>
          <span className="text-xs text-muted-foreground">
            {formatDateTime(complaint.created_at)}
          </span>
        </li>
        {activities.map((activity) => (
          <li key={activity.id} className="flex flex-col gap-1 text-sm">
            <span>{describeActivity(activity, getName)}</span>
            {activity.kind === "note" && (
              <p className="rounded-2xl bg-muted px-3 py-2 whitespace-pre-wrap">{activity.body}</p>
            )}
            <span className="text-xs text-muted-foreground">
              {formatDateTime(activity.created_at)}
            </span>
          </li>
        ))}
      </ol>

      {canAddNote && (
        <Formik initialValues={{ note: "" }} validationSchema={noteSchema} onSubmit={handleAddNote}>
          {(formik) => (
            <Form noValidate className="flex flex-col gap-3">
              <TextareaField
                name="note"
                label="Add a note"
                placeholder="E.g. 'Called the customer, offered a refund of one day.' Only admins see notes."
                rows={3}
              />
              <div>
                <Button type="submit" variant="outline" disabled={formik.isSubmitting}>
                  {formik.isSubmitting ? "Adding..." : "Add note"}
                </Button>
              </div>
            </Form>
          )}
        </Formik>
      )}
    </InfoCard>
  );
}
