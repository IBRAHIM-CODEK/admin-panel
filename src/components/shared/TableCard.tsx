// ---------------------------------------------------------------------
// White box that holds a toolbar (search + filters) and a table.
// Every list page uses this so they all look the same.
// ---------------------------------------------------------------------
import type { ReactNode } from "react";

interface TableCardProps {
  // Search box and filter dropdowns shown above the table.
  toolbar?: ReactNode;
  children: ReactNode;
}

export function TableCard({ toolbar, children }: TableCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border bg-card p-4">
      {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      {children}
    </section>
  );
}
