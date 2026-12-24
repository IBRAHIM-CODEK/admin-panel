// ---------------------------------------------------------------------
// All database calls for the "branches" table: the places where
// customers pick up and return cars.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import type { Branch } from "@/types/database";

// A branch plus how many cars live there.
export interface BranchWithCarCount extends Branch {
  carCount: number;
}

// What Supabase sends back for the select below. "cars(count)" asks it
// to count the cars that point at each branch.
interface BranchRowFromDatabase extends Branch {
  cars: { count: number }[];
}

// The values the create/edit form sends.
export interface BranchInput {
  name: string;
  address: string;
  city: string;
  phone: string;
  opening_hours: string;
  // "open" or "closed"
  status: string;
}

// Every branch, A to Z. There are only a handful, so no paging.
export async function fetchBranches(): Promise<BranchWithCarCount[]> {
  const { data, error } = await supabase
    .from("branches")
    .select("*, cars(count)")
    .is("deleted_at", null)
    .is("cars.deleted_at", null)
    .order("name", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }

  const branches: BranchWithCarCount[] = [];
  for (const row of data as BranchRowFromDatabase[]) {
    let carCount = 0;
    if (row.cars.length > 0) {
      carCount = row.cars[0].count;
    }
    const { cars: _cars, ...branch } = row;
    branches.push({ ...branch, carCount: carCount });
  }
  return branches;
}

// Open branches only, for dropdowns (a car's home branch, pickup and return).
export async function fetchOpenBranches(): Promise<Branch[]> {
  const { data, error } = await supabase
    .from("branches")
    .select("*")
    .is("deleted_at", null)
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data as Branch[];
}

// One branch by id, or null if there is none (used on the car page).
export async function fetchBranchById(branchId: string): Promise<Branch | null> {
  const { data, error } = await supabase
    .from("branches")
    .select("*")
    .eq("id", branchId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data as Branch | null;
}

// Turn the form values into a database row. Empty boxes are saved as null.
function toDatabaseRow(input: BranchInput) {
  let phone: string | null = input.phone.trim();
  if (phone === "") {
    phone = null;
  }

  let openingHours: string | null = input.opening_hours.trim();
  if (openingHours === "") {
    openingHours = null;
  }

  return {
    name: input.name.trim(),
    address: input.address.trim(),
    city: input.city.trim(),
    phone: phone,
    opening_hours: openingHours,
    is_active: input.status === "open",
  };
}

// Returns the new branch's id.
export async function createBranch(input: BranchInput): Promise<string> {
  const { data, error } = await supabase
    .from("branches")
    .insert(toDatabaseRow(input))
    .select("id")
    .single();
  if (error) {
    throw new Error(explainBranchError(error.message));
  }
  return (data as { id: string }).id;
}

export async function updateBranch(
  branchId: string,
  input: BranchInput,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("branches")
    .update(toDatabaseRow(input))
    .eq("id", branchId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(explainBranchError(error.message));
  }
}

// The database's message for a repeated name is technical. Say it plainly.
function explainBranchError(message: string): string {
  if (message.includes("branches_name_key")) {
    return "There is already a branch with this name.";
  }
  return message;
}

// Make carIds this branch's cars: they move here (from another branch
// or from none), and cars no longer picked are taken off it.
// Moving a car changes the car, so it needs a reason like any change.
export async function setBranchCars(
  branchId: string,
  carIds: string[],
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .rpc("set_branch_cars", { target_branch_id: branchId, car_ids: carIds })
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}
