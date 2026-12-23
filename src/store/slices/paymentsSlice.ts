// ---------------------------------------------------------------------
// State for the Payments page: the current page of rows, the filters,
// and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchPayments } from "@/services/paymentsService";
import type { PaymentFilters, PaymentRow } from "@/services/paymentsService";
import type { LoadStatus } from "@/types/lists";

interface PaymentsState {
  rows: PaymentRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: PaymentFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: PaymentsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    kind: "all",
    status: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of payments from Supabase.
export const loadPayments = createAsyncThunk(
  "payments/loadPayments",
  async (filters: PaymentFilters) => {
    const result = await fetchPayments(filters);
    return result;
  },
);

const paymentsSlice = createSlice({
  name: "payments",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setPaymentsKindFilter(state, action: PayloadAction<string>) {
      state.filters.kind = action.payload;
      state.filters.page = 1;
    },
    setPaymentsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setPaymentsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadPayments.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadPayments.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadPayments.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load payments.";
    });
  },
});

export const { setPaymentsKindFilter, setPaymentsStatusFilter, setPaymentsPage } =
  paymentsSlice.actions;
export default paymentsSlice.reducer;
