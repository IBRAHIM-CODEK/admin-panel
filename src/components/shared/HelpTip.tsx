// ---------------------------------------------------------------------
// A small (?) next to a label. Click or tap it to read what the field
// means or what it changes. A pop-up (not a hover tooltip), so it also
// works on phones and tablets.
//
//   <FieldLabel>Deposit</FieldLabel> <HelpTip text="Held until the car comes back..." />
// ---------------------------------------------------------------------
import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface HelpTipProps {
  text: string;
  // What the help is about, for screen readers: "Help: Deposit".
  topic: string;
}

export function HelpTip({ text, topic }: HelpTipProps) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`Help: ${topic}`}
        className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp aria-hidden="true" className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent side="top" className="max-w-xs text-sm">
        {text}
      </PopoverContent>
    </Popover>
  );
}
