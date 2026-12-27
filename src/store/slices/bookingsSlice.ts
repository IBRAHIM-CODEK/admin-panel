// ---------------------------------------------------------------------
// State for the Bookings page: the current page of rows, the filters,
// and whether we are loading. Same pattern as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchBookings } from "@/services/bookingsService";
import type { BookingFilters, BookingRow } from "@/services/bookingsService";
import type { LoadStatus } from "@/types/lists";

interface BookingsState {
  rows: BookingRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: BookingFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: BookingsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    timing: "all",
    source: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of bookings from Supabase.
export const loadBookings = createAsyncThunk(
  "bookings/loadBookings",
  async (filters: BookingFilters) => {
    const result = await fetchBookings(filters);
    return result;
  },
);

const bookingsSlice = createSlice({
  name: "bookings",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setBookingsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setBookingsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setBookingsTimingFilter(state, action: PayloadAction<string>) {
      state.filters.timing = action.payload;
      state.filters.page = 1;
    },
    setBookingsSourceFilter(state, action: PayloadAction<string>) {
      state.filters.source = action.payload;
      state.filters.page = 1;
    },
    setBookingsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadBookings.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadBookings.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadBookings.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load bookings.";
    });
  },
});

export const {
  setBookingsSearch,
  setBookingsStatusFilter,
  setBookingsTimingFilter,
  setBookingsSourceFilter,
  setBookingsPage,
} = bookingsSlice.actions;
export default bookingsSlice.reducer;
