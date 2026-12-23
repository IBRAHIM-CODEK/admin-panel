// ---------------------------------------------------------------------
// "Showing 11–20 of 45" text with Previous / Next buttons under a table.
// ---------------------------------------------------------------------
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE } from "@/types/database";

interface TablePaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function TablePagination({ page, total, onPageChange }: TablePaginationProps) {
  // Work out the numbers to show.
  let lastPage = Math.ceil(total / PAGE_SIZE);
  if (lastPage < 1) {
    lastPage = 1;
  }

  let firstRow = (page - 1) * PAGE_SIZE + 1;
  let lastRow = page * PAGE_SIZE;
  if (lastRow > total) {
    lastRow = total;
  }
  if (total === 0) {
    firstRow = 0;
  }

  const isFirstPage = page <= 1;
  const isLastPage = page >= lastPage;

  return (
    <div className="flex items-center justify-between gap-4 px-1 text-sm text-muted-foreground">
      <span>
        Showing {firstRow}–{lastRow} of {total}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={isFirstPage}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon data-icon="inline-start" />
          Previous
        </Button>
        <span>
          Page {page} of {lastPage}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={isLastPage}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}
