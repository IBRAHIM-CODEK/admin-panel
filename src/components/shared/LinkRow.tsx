// ---------------------------------------------------------------------
// A table row that opens another page when you click anywhere on it.
//
//   <LinkRow href={`/Users/${user.id}`}>
//     <TableCell><Link to="/Users/$userId" params={{ userId: user.id }}>...</Link></TableCell>
//     ...
//   </LinkRow>
//
// Put a <Link> to the same page in the first cell: keyboard users Tab to
// it, and Ctrl-click / middle-click on it opens a new tab.
// The row shows a hand pointer, lights up on hover, and has an arrow at
// the end. Add <ArrowColumnHead /> as the last header cell.
// ---------------------------------------------------------------------
import type { MouseEvent, ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { shouldRowHandleClick } from "./rowClicks";

interface LinkRowProps {
  // The page to open, e.g. "/Users/1234".
  href: string;
  children: ReactNode;
}

export function LinkRow({ href, children }: LinkRowProps) {
  const navigate = useNavigate();

  function handleClick(event: MouseEvent<HTMLTableRowElement>) {
    if (shouldRowHandleClick(event)) {
      void navigate({ href: href });
    }
  }

  return (
    <TableRow className="group/row cursor-pointer" onClick={handleClick}>
      {children}
      <TableCell className="w-8 pr-3">
        <ChevronRight
          aria-hidden="true"
          className="ml-auto size-4 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-foreground"
        />
      </TableCell>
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
