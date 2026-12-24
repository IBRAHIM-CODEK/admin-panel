// ---------------------------------------------------------------------
// A short explanation that shows when the mouse rests on a button (or
// it gets keyboard focus), saying what will happen if you click it.
//
//   <Hint text="Moves the car to the Archive. It can be restored.">
//     <Button>Delete</Button>
//   </Hint>
//
// The child must be one element that can hold a ref (our Button,
// a link, a select trigger...). An empty text shows the child as is.
// ---------------------------------------------------------------------
import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface HintProps {
  text: string;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactElement;
}

export function Hint({ text, side = "top", children }: HintProps) {
  if (text === "") {
    return children;
  }
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side={side} className="max-w-xs text-balance">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
