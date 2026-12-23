// ---------------------------------------------------------------------
// Types shared by every list page (tables with paging).
// ---------------------------------------------------------------------

// How many rows one table page shows.
export const PAGE_SIZE = 10;

// What every "load a page of rows" request returns.
export interface PagedResult<RowType> {
  rows: RowType[];
  total: number;
}

// The loading state every list slice uses.
export type LoadStatus = "idle" | "loading" | "succeeded" | "failed";
