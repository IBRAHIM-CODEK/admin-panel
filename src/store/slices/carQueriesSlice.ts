// ---------------------------------------------------------------------
// State for the Car queries page: the current page of rows, the filters,
// and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchCarQueries } from "@/services/carQueriesService";
import type { CarQueryFilters, CarQueryRow } from "@/services/carQueriesService";
import type { LoadStatus } from "@/types/lists";

interface CarQueriesState {
  rows: CarQueryRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: CarQueryFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: CarQueriesState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of car queries from Supabase.
export const loadCarQueries = createAsyncThunk(
  "carQueries/loadCarQueries",
  async (filters: CarQueryFilters) => {
    const result = await fetchCarQueries(filters);
    return result;
  },
);

const carQueriesSlice = createSlice({
  name: "carQueries",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setCarQueriesSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setCarQueriesStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setCarQueriesPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadCarQueries.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadCarQueries.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadCarQueries.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load car queries.";
    });
  },
});

export const { setCarQueriesSearch, setCarQueriesStatusFilter, setCarQueriesPage } =
  carQueriesSlice.actions;
export default carQueriesSlice.reducer;
