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

interface InfoCardProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

// White box with a heading, used on detail pages.
export function InfoCard({ title, actions, children }: InfoCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
