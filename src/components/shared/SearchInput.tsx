// ---------------------------------------------------------------------
// Search box that waits until the user stops typing (300 ms) before
// calling onSearch, so we don't hit the database on every key press.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { SearchIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

interface SearchInputProps {
  value: string;
  placeholder: string;
  onSearch: (text: string) => void;
}

export function SearchInput({ value, placeholder, onSearch }: SearchInputProps) {
  // What is currently typed in the box.
  const [text, setText] = useState(value);

  // Wait 300 ms after the last key press, then report the new text.
  useEffect(() => {
    if (text === value) {
      return;
    }
    const timer = setTimeout(() => {
      onSearch(text);
    }, 300);

    // If the user types again before 300 ms, cancel the old timer.
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);

  return (
    <InputGroup className="w-full sm:w-72">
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
