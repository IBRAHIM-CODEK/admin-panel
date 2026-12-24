import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { SelectOption } from "@/types/options";
import { Hint } from "./Hint";

interface FilterSelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

// Radix does not allow <SelectItem value="">, so empty values (e.g. "All") are mapped to this.
const EMPTY_VALUE = "__empty__";

const PILL_STYLES =
  "cursor-pointer gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  // Like a native select, fall back to the first option if nothing matches.
  const selected = options.find((option) => option.value === value) ?? options[0];

  return (
    <Select
      value={selected ? selected.value || EMPTY_VALUE : ""}
      onValueChange={(next: string | null) => {
        if (next === null) return;
        onChange(next === EMPTY_VALUE ? "" : next);
      }}
    >
      {/* The label (e.g. "Filter by status") shows on hover too. */}
      <Hint text={label}>
        <SelectTrigger aria-label={label} className={PILL_STYLES}>
          <SelectValue>{selected?.label}</SelectValue>
        </SelectTrigger>
      </Hint>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value || EMPTY_VALUE}
            className={PILL_STYLES}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
