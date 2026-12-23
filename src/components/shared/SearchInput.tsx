// ---------------------------------------------------------------------
// Search box that waits until the user stops typing before
// calling onSearch, so we don't hit the database on every key press.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

// How long to wait after the last key press before searching.
const SEARCH_DELAY_MS = 300;

interface SearchInputProps {
  value: string;
  placeholder: string;
  onSearch: (text: string) => void;
  // Optional: change the width (it is 18rem on wider screens by default).
  className?: string;
}

export function SearchInput({ value, placeholder, onSearch, className }: SearchInputProps) {
  // What is currently typed in the box.
  const [text, setText] = useState(value);

  // Wait SEARCH_DELAY_MS after the last key press, then report the new text.
  useEffect(() => {
    if (text === value) {
      return;
    }
    const timer = setTimeout(() => {
      onSearch(text);
    }, SEARCH_DELAY_MS);

    // If the user types again before then, cancel the old timer.
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <InputGroup className={cn("w-full sm:w-72", className)}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </InputGroup>
  );
}
