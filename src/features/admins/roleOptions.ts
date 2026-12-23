// ---------------------------------------------------------------------
// Role dropdown for the admin forms.
// ---------------------------------------------------------------------
import { formatLabel } from "@/lib/format";
import type { Role } from "@/types/database";
import type { SelectOption } from "@/types/options";

// One choice per role, with an empty choice first.
// emptyLabel is the text of that empty choice, e.g. "No role" or "Pick a role".
export function buildRoleOptions(roles: Role[], emptyLabel: string): SelectOption[] {
  const options: SelectOption[] = [{ value: "", label: emptyLabel }];
  for (const role of roles) {
    options.push({ value: role.id, label: formatLabel(role.name) });
  }
  return options;
}
