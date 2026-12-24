// ---------------------------------------------------------------------
// Database calls for moving cars between branches (table car_transfers).
//   planned -> in_transit (left) -> arrived (the car's branch changes)
//   planned / in_transit -> cancelled
// Transfers are never deleted.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import { CHANGE_REASON_HEADER, encodeChangeReason } from "@/lib/changeReason";
import type { CarTransfer, CarTransferStatus } from "@/types/database";

// A transfer plus the car and branch names.
export interface TransferRow extends CarTransfer {
  car: { plate_number: string; make: string; model: string } | null;
  from_branch: { name: string } | null;
  to_branch: { name: string } | null;
}

const TRANSFER_SELECT =
  "*, car:cars(plate_number, make, model), from_branch:branches!from_branch_id(name), to_branch:branches!to_branch_id(name)";

// Open transfers (planned or on the way) into or out of a branch, plus
// the ones finished in the last 30 days.
export async function fetchTransfersForBranch(branchId: string): Promise<TransferRow[]> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("car_transfers")
    .select(TRANSFER_SELECT)
    .or(`from_branch_id.eq.${branchId},to_branch_id.eq.${branchId}`)
    .or(`status.in.(planned,in_transit),updated_at.gte.${since}`)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data as TransferRow[];
}

export interface TransferInput {
  car_id: string;
  to_branch_id: string;
  // "" = no date yet
  planned_for: string;
  notes: string;
}

export async function planTransfer(input: TransferInput): Promise<void> {
  let plannedFor: string | null = input.planned_for;
  if (plannedFor === "") {
    plannedFor = null;
  }
  let notes: string | null = input.notes.trim();
  if (notes === "") {
    notes = null;
  }
  const { error } = await supabase.from("car_transfers").insert({
    car_id: input.car_id,
    to_branch_id: input.to_branch_id,
    planned_for: plannedFor,
    notes: notes,
  });
  if (error) {
    throw new Error(error.message);
  }
}

// "in_transit" (left), "arrived" or "cancelled".
export async function setTransferStatus(
  transferId: string,
  status: CarTransferStatus,
  reason: string,
): Promise<void> {
  const { error } = await supabase
    .from("car_transfers")
    .update({ status: status })
    .eq("id", transferId)
    .setHeader(CHANGE_REASON_HEADER, encodeChangeReason(reason));
  if (error) {
    throw new Error(error.message);
  }
}
