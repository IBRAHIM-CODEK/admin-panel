// ---------------------------------------------------------------------
// Coloured pill for a status value, e.g. "active", "pending", "banned".
// Colours are flat, with a darker set for dark mode: green = good, amber = needs attention,
// red = bad, blue = in progress, grey = neutral.
// ---------------------------------------------------------------------
import { Badge } from "@/components/ui/badge";
import { formatLabel } from "@/lib/format";

const GREEN = "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
const AMBER = "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300";
const RED = "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300";
const BLUE = "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300";
const GREY = "bg-muted text-muted-foreground";

// Which colour each status value gets. Anything not listed is grey.
const STATUS_COLOURS: Record<string, string> = {
  active: GREEN,
  available: GREEN,
  verified: GREEN,
  approved: GREEN,
  resolved: GREEN,
  answered: GREEN,
  sent: GREEN,
  insert: GREEN,
  live: GREEN,
  completed: GREEN,
  paid: GREEN,
  confirmed: GREEN,
  charged: GREEN,
  issued: GREEN,
  arrived: GREEN,

  pending: AMBER,
  open: AMBER,
  maintenance: AMBER,
  high: AMBER,
  received: AMBER,
  planned: AMBER,
  disputed: AMBER,
  on_leave: AMBER,

  in_progress: BLUE,
  in_use: BLUE,
  scheduled: BLUE,
  medium: BLUE,
  update: BLUE,
  restore: BLUE,
  nominated: BLUE,
  in_transit: BLUE,

  suspended: RED,
  banned: RED,
  rejected: RED,
  urgent: RED,
  delete: RED,
  archive: RED,
  no_show: RED,
  failed: RED,
};

interface StatusBadgeProps {
  value: string;
}

export function StatusBadge({ value }: StatusBadgeProps) {
  let colour = STATUS_COLOURS[value];
  if (colour === undefined) {
    colour = GREY;
  }

  return (
    <Badge variant="secondary" className={colour}>
      {formatLabel(value)}
    </Badge>
  );
}
