// ---------------------------------------------------------------------
// State for the Website activity page: the current page of rows, the
// filter, and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchWebsiteActivity } from "@/services/websiteService";
import type { WebsiteActivityFilters, WebsiteActivityRow } from "@/services/websiteService";
import type { LoadStatus } from "@/types/lists";

interface WebsiteActivityState {
  rows: WebsiteActivityRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: WebsiteActivityFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: WebsiteActivityState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    kind: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of website activity from Supabase.
export const loadWebsiteActivity = createAsyncThunk(
  "websiteActivity/load",
  async (filters: WebsiteActivityFilters) => {
    const result = await fetchWebsiteActivity(filters);
    return result;
  },
);

const websiteActivitySlice = createSlice({
  name: "websiteActivity",
  initialState,
  reducers: {
    // Changing the filter always goes back to page 1.
    setWebsiteActivityKind(state, action: PayloadAction<string>) {
      state.filters.kind = action.payload;
      state.filters.page = 1;
    },
    setWebsiteActivityPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadWebsiteActivity.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadWebsiteActivity.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadWebsiteActivity.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load the website activity.";
    });
  },
});

export const { setWebsiteActivityKind, setWebsiteActivityPage } = websiteActivitySlice.actions;
export default websiteActivitySlice.reducer;
