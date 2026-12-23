// ---------------------------------------------------------------------
// One number on the Home dashboard, e.g. "Open complaints: 4".
// The whole card is a link to the page that lists those rows.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number;
  // Small grey text under the number, e.g. "of 12 cars".
  hint?: string;
  icon: LucideIcon;
  to: LinkProps["to"];
  loading: boolean;
  // Runs just before the link opens, e.g. to set a filter on that page.
  onClick?: () => void;
  // Shows the card in red, for a number that needs action now.
  warning?: boolean;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  to,
  loading,
  onClick,
  warning = false,
}: StatCardProps) {
  const Icon = icon;

  let valueText = String(value);
  if (loading) {
    valueText = "…";
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "flex flex-col gap-3 rounded-3xl border bg-card p-5 transition-colors hover:bg-muted/40",
        warning && "border-destructive/50",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between text-sm text-muted-foreground",
          warning && "text-destructive",
        )}
      >
        <span>{label}</span>
        <Icon className="size-4" />
      </div>
      <div className="flex items-baseline gap-2">
        <span className={cn("text-2xl font-semibold tabular-nums", warning && "text-destructive")}>
          {valueText}
        </span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
    </Link>
  );
}
