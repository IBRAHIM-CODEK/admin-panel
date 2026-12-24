// ---------------------------------------------------------------------
// GST helpers. Prices include GST (the Australian way), so the GST in a
// price is price x rate / (100 + rate): at 10%, $110 includes $10 GST.
// Same rule as the database's issue_invoice().
// ---------------------------------------------------------------------

export function getGstIncluded(amount: number, gstRate: number): number {
  return Math.round(((amount * gstRate) / (100 + gstRate)) * 100) / 100;
}

// "51 824 753 556": the usual way an ABN is written.
export function formatAbn(abn: string | null): string {
  if (abn === null) {
    return "Not set (add it on the Pricing page)";
  }
  return `${abn.slice(0, 2)} ${abn.slice(2, 5)} ${abn.slice(5, 8)} ${abn.slice(8)}`;
}

// The ATO check for an ABN: take 1 from the first digit, multiply the
// digits by 10, 1, 3, 5, ... 19, and the total must divide by 89.
// Same rule as the database's private.is_valid_abn().
const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

export function isValidAbn(abn: string): boolean {
  if (!/^[0-9]{11}$/.test(abn)) {
    return false;
  }
  let total = 0;
  for (let position = 0; position < 11; position++) {
    let digit = Number(abn[position]);
    if (position === 0) {
      digit = digit - 1;
    }
    total = total + digit * ABN_WEIGHTS[position];
  }
  return total % 89 === 0;
}
