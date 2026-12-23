// ---------------------------------------------------------------------
// One number on the Home dashboard, e.g. "Open complaints: 4".
// The whole card is a link to the page that lists those rows.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number;
  // Small grey text under the number, e.g. "of 12 cars".
  hint?: string;
  icon: LucideIcon;
  to: LinkProps["to"];
  loading: boolean;
}

export function StatCard({ label, value, hint, icon, to, loading }: StatCardProps) {
  const Icon = icon;

  let valueText = String(value);
  if (loading) {
    valueText = "…";
  }

  return (
    <Link
      to={to}
      className="flex flex-col gap-3 rounded-3xl border bg-card p-5 transition-colors hover:bg-muted/40"
    >
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{label}</span>
        <Icon className="size-4" />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{valueText}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
    </Link>
  );
}
