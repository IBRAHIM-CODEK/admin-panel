// ---------------------------------------------------------------------
// A table row that runs a function when you click anywhere on it, for
// example to open a dialog or show the row on a map.
//
//   <SelectableRow onClick={() => setSelectedQuery(carQuery)}>...cells...</SelectableRow>
//
// Keyboard users can Tab to the row and press Enter. The row shows a
// hand pointer and lights up on hover. isSelected keeps it lit up, for
// example for the car currently shown on the map.
// For rows that open another page, use LinkRow instead.
// ---------------------------------------------------------------------
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { TableRow } from "@/components/ui/table";
import { shouldRowHandleClick } from "./rowClicks";

interface SelectableRowProps {
  onClick: () => void;
  isSelected?: boolean;
  children: ReactNode;
}

export function SelectableRow({ onClick, isSelected = false, children }: SelectableRowProps) {
  function handleClick(event: MouseEvent<HTMLTableRowElement>) {
    if (shouldRowHandleClick(event)) {
      onClick();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    // Only when the row itself has focus, not a button inside it.
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick();
    }
  }

  let dataState = "";
  if (isSelected) {
    dataState = "selected";
  }

  return (
    <TableRow
      className="cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      data-state={dataState}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      {children}
    </TableRow>
  );
}
