// ---------------------------------------------------------------------
// Rows to show inside a table while it is loading, when it is empty,
// or when loading failed. Use ONE of these in place of the data rows.
// ---------------------------------------------------------------------
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

const PLACEHOLDER_ROW_COUNT = 5;

interface LoadingRowsProps {
  columns: number;
}

// A few grey placeholder rows.
export function TableLoadingRows({ columns }: LoadingRowsProps) {
  const rowNumbers: number[] = [];
  for (let index = 0; index < PLACEHOLDER_ROW_COUNT; index++) {
    rowNumbers.push(index);
  }
  const columnNumbers: number[] = [];
  for (let index = 0; index < columns; index++) {
    columnNumbers.push(index);
  }

  return (
    <>
      {rowNumbers.map((rowNumber) => (
        <TableRow key={rowNumber}>
          {columnNumbers.map((columnNumber) => (
            <TableCell key={columnNumber}>
              <Skeleton className="h-4 w-full max-w-40" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

interface MessageRowProps {
  columns: number;
  message: string;
  isError?: boolean;
}

// One full-width row with a message, e.g. "No users found."
export function TableMessageRow({ columns, message, isError = false }: MessageRowProps) {
  let textClass = "text-muted-foreground";
  if (isError) {
    textClass = "text-destructive";
  }

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columns} className={`h-24 text-center whitespace-normal ${textClass}`}>
        {message}
      </TableCell>
    </TableRow>
  );
}
