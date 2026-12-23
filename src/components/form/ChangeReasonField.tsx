// ---------------------------------------------------------------------
// The "Reason for this change" box at the bottom of edit forms.
// Add `reason: ""` to the form's values and `reason: changeReasonRule`
// to its Yup schema (see src/lib/changeReason.ts).
// Only show it when editing: adding something new needs no reason.
// ---------------------------------------------------------------------
import { TextareaField } from "./FormFields";

export function ChangeReasonField() {
  return (
    <TextareaField
      name="reason"
      label="Reason for this change"
      placeholder="Why are you making this change? It is kept in the logs."
      rows={2}
    />
  );
}
