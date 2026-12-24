// ---------------------------------------------------------------------
// One headline number on the Reports and Analytics pages, e.g.
// "Net money in  $12,400". It can also say how it changed against the
// period before: "▲ 12% vs the 30 days before".
// ---------------------------------------------------------------------
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface MetricChange {
  // Percent change, e.g. 12.5 or -4. null when the period before was 0.
  percent: number | null;
  // Up is good for money, bad for complaints.
  goodWhenUp: boolean;
  // e.g. "the 30 days before".
  comparedTo: string;
}

interface MetricTileProps {
  label: string;
  value: string;
  // Small grey text under the number.
  hint?: string;
  change?: MetricChange;
  loading?: boolean;
}

// "+12%" / "-4%" / "no change". Rounded to whole percents.
function describeChange(change: MetricChange): string {
  if (change.percent === null) {
    return `up from 0 in ${change.comparedTo}`;
  }
  const rounded = Math.round(change.percent);
  if (rounded === 0) {
    return `no change vs ${change.comparedTo}`;
  }
  let sign = "";
  if (rounded > 0) {
    sign = "+";
  }
  return `${sign}${rounded}% vs ${change.comparedTo}`;
}

function ChangeLine({ change }: { change: MetricChange }) {
  let Icon = ArrowRight;
  // Neutral grey unless the change is clearly good or bad.
  let colour = "text-muted-foreground";
  const percent = change.percent;
  if (percent !== null && Math.round(percent) !== 0) {
    const isUp = percent > 0;
    if (isUp) {
      Icon = ArrowUpRight;
    } else {
      Icon = ArrowDownRight;
    }
    if (isUp === change.goodWhenUp) {
      colour = "text-emerald-600 dark:text-emerald-400";
    } else {
      colour = "text-red-600 dark:text-red-400";
    }
  }
  // The arrow and the words carry the meaning; colour only adds to it.
  return (
    <div className={cn("flex items-center gap-1 text-xs", colour)}>
      <Icon aria-hidden="true" className="size-3.5" />
      <span>{describeChange(change)}</span>
    </div>
  );
}

export function MetricTile({ label, value, hint, change, loading = false }: MetricTileProps) {
  return (
    <div className="flex flex-col gap-2 rounded-3xl border bg-card p-5">
      <span className="text-sm text-muted-foreground">{label}</span>
      {loading && <Skeleton className="h-8 w-28" />}
      {!loading && <span className="text-2xl font-semibold tabular-nums">{value}</span>}
      {!loading && change !== undefined && <ChangeLine change={change} />}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}
