// ---------------------------------------------------------------------
// A label above a value, used on detail pages ("Email" / "a@b.com").
// Wrap several of these in <DetailGrid> to lay them out in columns.
// ---------------------------------------------------------------------
import type { ReactNode } from "react";

interface DetailGridProps {
  children: ReactNode;
}

export function DetailGrid({ children }: DetailGridProps) {
  return <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>;
}

interface DetailItemProps {
  label: string;
  children: ReactNode;
}

export function DetailItem({ label, children }: DetailItemProps) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}
