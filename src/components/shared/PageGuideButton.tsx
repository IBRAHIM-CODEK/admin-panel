// ---------------------------------------------------------------------
// The "Guide" button in a page's header. It finds the guide for the
// page you are on (src/config/pageGuides.ts) and shows it in a pop-up:
// what the page is for, what each button does, and tips.
// Pages without a guide show no button.
// ---------------------------------------------------------------------
import { useMatches } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PAGE_GUIDES } from "@/config/pageGuides";

export function PageGuideButton() {
  // The last match is the page itself (the ones before are layouts).
  const matches = useMatches();
  const routeId = matches[matches.length - 1]?.routeId ?? "";
  const guide = PAGE_GUIDES[routeId];
  if (guide === undefined) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="print:hidden"
            aria-label="How this page works"
          >
            <BookOpen data-icon="inline-start" />
            Guide
          </Button>
        }
      />
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)]">
        <PopoverHeader>
          <PopoverTitle>How this page works</PopoverTitle>
          <p className="text-sm text-muted-foreground">{guide.intro}</p>
        </PopoverHeader>
        <dl className="flex flex-col gap-2 text-sm">
          {guide.actions.map((action) => (
            <div key={action.label}>
              <dt className="font-medium">{action.label}</dt>
              <dd className="text-muted-foreground">{action.result}</dd>
            </div>
          ))}
        </dl>
        {guide.tips && guide.tips.length > 0 && (
          <ul className="flex list-disc flex-col gap-1 border-t pt-3 pl-4 text-xs text-muted-foreground">
            {guide.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
