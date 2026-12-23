// ---------------------------------------------------------------------
// A table row you can click anywhere on to open it.
//
//   <ClickableRow href={`/Users/${user.id}`}>...cells...</ClickableRow>
//       opens that page
//   <ClickableRow onOpen={() => setSelected(row)}>...</ClickableRow>
//       runs your function (for example, opens a dialog)
//
// How the user knows it is clickable: the mouse pointer becomes a hand,
// the row lights up, the first column's link is underlined, and (for
// rows that open a page) a small arrow sits at the end of the row.
//
// Buttons, links and form fields inside the row still work as normal:
// clicking them does NOT also open the row.
//
// If neither href nor onOpen is given (e.g. a row this admin may not
// edit), it is a normal row that does nothing when clicked.
// ---------------------------------------------------------------------
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";

interface ClickableRowProps {
  // The page to open, e.g. "/Users/1234". Use this OR onOpen.
  href?: string;
  // What to do when the row is clicked, e.g. open a dialog.
  onOpen?: () => void;
  // Show the arrow at the end of the row. On by default for rows with
  // an href. Remember to add <ArrowColumnHead /> to the table header.
  showArrow?: boolean;
  // Let keyboard users reach the row with Tab and open it with Enter.
  // Only needed when the row has no link or button of its own.
  focusable?: boolean;
  // Highlight the row, e.g. the car currently shown on the map.
  selected?: boolean;
  children: ReactNode;
}

// Elements that handle their own clicks.
const INTERACTIVE_ELEMENTS = "a, button, input, select, textarea, label, [role='menuitem']";

export function ClickableRow({
  href,
  onOpen,
  showArrow,
  focusable = false,
  selected = false,
  children,
}: ClickableRowProps) {
  const navigate = useNavigate();

  let clickable = false;
  if (href !== undefined || onOpen !== undefined) {
    clickable = true;
  }

  // Rows that open a page show the arrow unless told otherwise.
  let arrowVisible = false;
  if (showArrow !== undefined) {
    arrowVisible = showArrow;
  } else if (href !== undefined) {
    arrowVisible = true;
  }

  function openRow(inNewTab: boolean) {
    if (href !== undefined) {
      if (inNewTab) {
        window.open(href, "_blank");
      } else {
        void navigate({ href: href });
      }
      return;
    }
    if (onOpen !== undefined) {
      onOpen();
    }
  }

  // Did this click land on the row itself? Dialogs opened from inside
  // the row (like "Remove admin?") pass their clicks up to the row too,
  // even though they show on top of the page. Those must not open the row.
  function clickedInsideRow(event: MouseEvent<HTMLTableRowElement>): boolean {
    return event.currentTarget.contains(event.target as Node);
  }

  function handleClick(event: MouseEvent<HTMLTableRowElement>) {
    if (!clickable || !clickedInsideRow(event)) {
      return;
    }

    // A click on a button or link inside the row: let it do its own job.
    const clickedElement = event.target as Element;
    if (clickedElement.closest(INTERACTIVE_ELEMENTS) !== null) {
      return;
    }

    // The user was selecting text to copy, not trying to open the row.
    const selection = window.getSelection();
    if (selection !== null && selection.toString() !== "") {
      return;
    }

    // Ctrl-click (Windows) or Cmd-click (Mac) opens a new tab, like a link.
    let inNewTab = false;
    if (event.ctrlKey || event.metaKey) {
      inNewTab = true;
    }
    openRow(inNewTab);
  }

  // Middle mouse button: open in a new tab, like a link.
  function handleMiddleClick(event: MouseEvent<HTMLTableRowElement>) {
    if (event.button !== 1 || href === undefined || !clickedInsideRow(event)) {
      return;
    }
    const clickedElement = event.target as Element;
    if (clickedElement.closest(INTERACTIVE_ELEMENTS) !== null) {
      return;
    }
    event.preventDefault();
    openRow(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (!focusable || !clickable) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openRow(false);
    }
  }

  // A row with nothing to open is a plain row.
  if (!clickable) {
    return <TableRow>{children}</TableRow>;
  }

  let tabIndex: number | undefined = undefined;
  if (focusable) {
    tabIndex = 0;
  }

  let dataState: string | undefined = undefined;
  if (selected) {
    dataState = "selected";
  }

  return (
    <TableRow
      className="group/row cursor-pointer hover:[&_td:first-child_a]:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      data-state={dataState}
      tabIndex={tabIndex}
      onClick={handleClick}
      onAuxClick={handleMiddleClick}
      onKeyDown={handleKeyDown}
    >
      {children}
      {arrowVisible && (
        <TableCell className="w-8 pr-3">
          <ChevronRight
            aria-hidden="true"
            className="ml-auto size-4 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-foreground"
          />
        </TableCell>
      )}
    </TableRow>
  );
}

// Empty header cell above the arrow column, so the columns line up.
export function ArrowColumnHead() {
  return (
    <TableHead className="w-8">
      <span className="sr-only">Open</span>
    </TableHead>
  );
}
