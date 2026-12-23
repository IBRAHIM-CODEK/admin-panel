// ---------------------------------------------------------------------
// White box with a heading, used on detail pages.
// ---------------------------------------------------------------------
import type { ReactNode } from "react";

interface InfoCardProps {
  title: string;
  // Buttons shown on the right of the heading.
  actions?: ReactNode;
  children: ReactNode;
}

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
