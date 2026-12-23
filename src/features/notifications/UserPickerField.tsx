// ---------------------------------------------------------------------
// Formik field to pick one user for a notification.
// Type a name, email or phone number, or paste a user id, then click
// the right person. The picked user's id is saved in the field.
//
//   <UserPickerField name="user_id" />
// ---------------------------------------------------------------------
import { useEffect, useRef, useState } from "react";
import { useField } from "formik";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { SearchInput } from "@/components/shared/SearchInput";
import { getErrorMessage } from "@/lib/errors";
import { fetchRecipient, searchRecipients } from "@/services/notificationsService";
import type { RecipientOption } from "@/services/notificationsService";

interface UserPickerFieldProps {
  name: string;
}

// The person's name, email and phone, one under the other.
function PersonDetails({ person }: { person: RecipientOption }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-left">
      <span className="text-sm font-medium">{person.full_name}</span>
      <span className="truncate text-xs text-muted-foreground">
        {person.email}
        {person.phone !== null && ` · ${person.phone}`}
      </span>
    </span>
  );
}

export function UserPickerField({ name }: UserPickerFieldProps) {
  const [field, meta, helpers] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  // The picked person (to show their details), or null.
  const [picked, setPicked] = useState<RecipientOption | null>(null);
  // What is typed in the search box, and what it found.
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<RecipientOption[]>([]);
  const [searching, setSearching] = useState(false);
  // The newest search text. An older, slower search that finishes
  // later must not replace the newer results.
  const latestSearch = useRef("");

  // Editing a draft: load the person it already goes to.
  const userId = field.value;
  useEffect(() => {
    if (userId === "" || (picked !== null && picked.id === userId)) {
      return;
    }
    let cancelled = false;
    fetchRecipient(userId)
      .then((person) => {
        if (!cancelled) {
          setPicked(person);
        }
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)));
    return () => {
      cancelled = true;
    };
  }, [userId, picked]);

  // Called by the search box once the admin stops typing.
  function handleSearch(text: string) {
    setSearchText(text);
    latestSearch.current = text;
    if (text.trim() === "") {
      setResults([]);
      return;
    }

    setSearching(true);
    searchRecipients(text)
      .then((people) => {
        if (latestSearch.current === text) {
          setResults(people);
        }
      })
      .catch((error: unknown) => toast.error(getErrorMessage(error)))
      .finally(() => {
        if (latestSearch.current === text) {
          setSearching(false);
        }
      });
  }

  function pick(person: RecipientOption) {
    setPicked(person);
    handleSearch("");
    void helpers.setValue(person.id);
  }

  function clearPick() {
    setPicked(null);
    void helpers.setValue("");
  }

  // --- A person is picked: show who, with a way to change it ---
  if (picked !== null && picked.id === field.value) {
    return (
      <Field>
        <FieldLabel>User</FieldLabel>
        <div className="flex items-center justify-between gap-3 rounded-2xl border p-3">
          <span className="flex min-w-0 flex-col gap-1">
            <PersonDetails person={picked} />
            <span className="truncate font-mono text-xs text-muted-foreground">{picked.id}</span>
          </span>
          <Button type="button" variant="outline" size="sm" onClick={clearPick}>
            Change
          </Button>
        </div>
      </Field>
    );
  }

  // --- Nobody picked yet: search ---
  let resultsArea = null;
  if (searchText.trim() !== "") {
    if (searching && results.length === 0) {
      resultsArea = <p className="px-1 text-sm text-muted-foreground">Searching...</p>;
    } else if (results.length === 0) {
      resultsArea = (
        <p className="px-1 text-sm text-muted-foreground">No user matches "{searchText}".</p>
      );
    } else {
      resultsArea = (
        <ul className="flex flex-col gap-1 rounded-2xl border p-1">
          {results.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="flex w-full cursor-pointer rounded-xl px-3 py-2 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={() => pick(person)}
              >
                <PersonDetails person={person} />
              </button>
            </li>
          ))}
        </ul>
      );
    }
  }

  return (
    <Field data-invalid={showError}>
      <FieldLabel>User</FieldLabel>
      <SearchInput
        value={searchText}
        placeholder="Name, email, phone or user id"
        onSearch={handleSearch}
        className="sm:w-full"
      />
      <FieldDescription>Paste a user id to find exactly that person.</FieldDescription>
      {resultsArea}
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}
