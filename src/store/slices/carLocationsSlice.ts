// ---------------------------------------------------------------------
// State for the Car locations page. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchCarLocations } from "@/services/locationsService";
import type { LocationFilters } from "@/services/locationsService";
import type { CarLatestLocation } from "@/types/database";
import type { LoadStatus } from "@/types/lists";

interface CarLocationsState {
  rows: CarLatestLocation[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: LocationFilters;
  latestRequestId: string;
}

const initialState: CarLocationsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: { search: "", status: "all", page: 1 },
  latestRequestId: "",
};

export const loadCarLocations = createAsyncThunk(
  "carLocations/loadCarLocations",
  async (filters: LocationFilters) => {
    const result = await fetchCarLocations(filters);
    return result;
  },
);

const carLocationsSlice = createSlice({
  name: "carLocations",
  initialState,
  reducers: {
    setCarLocationsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setCarLocationsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setCarLocationsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadCarLocations.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadCarLocations.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadCarLocations.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load car locations.";
    });
  },
});

export const { setCarLocationsSearch, setCarLocationsStatusFilter, setCarLocationsPage } =
  carLocationsSlice.actions;
export default carLocationsSlice.reducer;
