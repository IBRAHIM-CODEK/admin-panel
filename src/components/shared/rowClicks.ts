// ---------------------------------------------------------------------
// Shared check for LinkRow and SelectableRow: should a click on the
// table row open the row?
// ---------------------------------------------------------------------
import type { MouseEvent } from "react";

// Elements that do their own thing when clicked.
const ELEMENTS_WITH_THEIR_OWN_CLICK =
  "a, button, input, select, textarea, label, [role='menuitem']";

export function shouldRowHandleClick(event: MouseEvent<HTMLTableRowElement>): boolean {
  const clickedElement = event.target;
  if (!(clickedElement instanceof Element)) {
    return false;
  }

  // A dialog opened from inside the row (like "Remove admin?") shows on
  // top of the page, but React still passes its clicks up to the row.
  // Those clicks are not on the row itself.
  if (!event.currentTarget.contains(clickedElement)) {
    return false;
  }

  // A link or button inside the row: let it do its own job.
  if (clickedElement.closest(ELEMENTS_WITH_THEIR_OWN_CLICK) !== null) {
    return false;
  }

  // The user was selecting text to copy, not trying to open the row.
  const selectedText = window.getSelection()?.toString() ?? "";
  if (selectedText !== "") {
    return false;
  }

  return true;
}
