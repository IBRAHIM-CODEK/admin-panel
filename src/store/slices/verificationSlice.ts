// ---------------------------------------------------------------------
// State for the Verification page. Same pattern as usersSlice:
// filters in Redux, loadVerifications() fetches the current page.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchVerificationRequests } from "@/services/verificationService";
import type { VerificationFilters, VerificationRow } from "@/services/verificationService";
import type { LoadStatus } from "@/types/lists";

interface VerificationState {
  rows: VerificationRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: VerificationFilters;
  latestRequestId: string;
}

const initialState: VerificationState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  // Start on the requests that still need a decision.
  filters: {
    search: "",
    status: "pending",
    documentType: "all",
    page: 1,
  },
  latestRequestId: "",
};

export const loadVerifications = createAsyncThunk(
  "verification/loadVerifications",
  async (filters: VerificationFilters) => {
    const result = await fetchVerificationRequests(filters);
    return result;
  },
);

const verificationSlice = createSlice({
  name: "verification",
  initialState,
  reducers: {
    setVerificationSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setVerificationStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setVerificationDocumentFilter(state, action: PayloadAction<string>) {
      state.filters.documentType = action.payload;
      state.filters.page = 1;
    },
    setVerificationPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadVerifications.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadVerifications.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadVerifications.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load verification requests.";
    });
  },
});

export const {
  setVerificationSearch,
  setVerificationStatusFilter,
  setVerificationDocumentFilter,
  setVerificationPage,
} = verificationSlice.actions;
export default verificationSlice.reducer;
