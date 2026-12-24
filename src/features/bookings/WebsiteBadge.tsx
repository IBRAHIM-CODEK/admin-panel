// ---------------------------------------------------------------------
// Small "Website" pill for bookings a customer asked for on the website
// (bookings.source = 'website').
// ---------------------------------------------------------------------
import { GlobeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Hint } from "@/components/shared/Hint";
import { cn } from "@/lib/utils";

interface WebsiteBadgeProps {
  className?: string;
}

export function WebsiteBadge({ className }: WebsiteBadgeProps) {
  return (
    <Hint text="The customer asked for this booking on the website.">
      <Badge
        variant="secondary"
        className={cn("bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", className)}
      >
        <GlobeIcon data-icon="inline-start" />
        Website
      </Badge>
    </Hint>
  );
}
