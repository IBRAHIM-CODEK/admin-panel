// ---------------------------------------------------------------------
// Tax helpers. Prices include the tax (GST, VAT...), so the tax in a
// price is price x rate / (100 + rate): at 10%, 110 includes 10 tax.
// Same rule as the database's issue_invoice().
// ---------------------------------------------------------------------

export function getTaxIncluded(amount: number, taxRate: number): number {
  return Math.round(((amount * taxRate) / (100 + taxRate)) * 100) / 100;
}

// The tax number on a receipt or invoice.
export function showTaxNumber(taxNumber: string | null): string {
  if (taxNumber === null) {
    return "Not set (add it on the Pricing page)";
  }
  return taxNumber;
}
