// ---------------------------------------------------------------------
// Database calls for tax invoices (table invoices). Invoices are only
// made by issue_invoice() and voided by void_invoice(): never edited or
// deleted.
// Every function throws an Error with Supabase's message if it fails.
// ---------------------------------------------------------------------
import { supabase } from "@/lib/supabaseClient";
import type { Invoice } from "@/types/database";

// Every invoice of one booking, newest first.
export async function fetchInvoicesForBooking(bookingId: string): Promise<Invoice[]> {
  const { data, error } = await supabase
    .from("invoices")
    .select("*")
    .eq("booking_id", bookingId)
    .order("issued_at", { ascending: false });
  if (error) {
    throw new Error(error.message);
  }
  return data as Invoice[];
}

// One invoice plus its booking number, for the printable page.
export interface InvoiceWithBooking extends Invoice {
  booking: { booking_number: string } | null;
}

export async function fetchInvoice(invoiceId: string): Promise<InvoiceWithBooking> {
  const { data, error } = await supabase
    .from("invoices")
    .select("*, booking:bookings(booking_number)")
    .eq("id", invoiceId)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return data as InvoiceWithBooking;
}

// Make a tax invoice from the booking's price and charges. Returns its id.
export async function issueInvoice(bookingId: string): Promise<string> {
  const { data, error } = await supabase.rpc("issue_invoice", { target_booking_id: bookingId });
  if (error) {
    throw new Error(error.message);
  }
  return data as string;
}

// Mark an invoice void. It stays on the booking with the reason.
export async function voidInvoice(invoiceId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("void_invoice", { invoice_id: invoiceId, reason: reason });
  if (error) {
    throw new Error(error.message);
  }
}
