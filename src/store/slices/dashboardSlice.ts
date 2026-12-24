// ---------------------------------------------------------------------
// State for the Home dashboard: the counts and the short lists (today's
// pickups and returns, complaints, verifications). The charts are on the
// Analytics page, which loads its own data.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  fetchDashboardCounts,
  fetchOldestPendingVerifications,
  fetchRecentOpenComplaints,
  fetchTodaysPickups,
  fetchTodaysReturns,
} from "@/services/dashboardService";
import type {
  DashboardAccess,
  DashboardBooking,
  DashboardComplaint,
  DashboardCounts,
  DashboardVerification,
} from "@/services/dashboardService";
import type { LoadStatus } from "@/types/lists";

interface DashboardState {
  counts: DashboardCounts;
  todaysPickups: DashboardBooking[];
  todaysReturns: DashboardBooking[];
  complaints: DashboardComplaint[];
  verifications: DashboardVerification[];
  loadStatus: LoadStatus;
  errorMessage: string;
}

const initialState: DashboardState = {
  counts: {
    totalUsers: 0,
    pendingVerifications: 0,
    carsInUse: 0,
    totalCars: 0,
    openComplaints: 0,
    openQueries: 0,
    pickupsToday: 0,
    returnsToday: 0,
    rentalsOut: 0,
    overdueReturns: 0,
  },
  todaysPickups: [],
  todaysReturns: [],
  complaints: [],
  verifications: [],
  loadStatus: "idle",
  errorMessage: "",
};

// Load everything the dashboard shows.
export const loadDashboard = createAsyncThunk(
  "dashboard/loadDashboard",
  async (access: DashboardAccess) => {
    // Every request starts straight away and they all run at the same
    // time. We only wait for them below, so the dashboard takes as long
    // as the slowest request, not all of them added together.
    // Parts this role may not read come back empty without a request.
    const countsRequest = fetchDashboardCounts(access);
    const todaysPickupsRequest = fetchTodaysPickups(access.bookings);
    const todaysReturnsRequest = fetchTodaysReturns(access.bookings);
    const complaintsRequest = fetchRecentOpenComplaints(access.complaints);
    const verificationsRequest = fetchOldestPendingVerifications(access.verification);

    // Wait until every request has finished. If one fails, this throws
    // and the dashboard shows the error.
    await Promise.all([
      countsRequest,
      todaysPickupsRequest,
      todaysReturnsRequest,
      complaintsRequest,
      verificationsRequest,
    ]);

    // All finished, so these just read the results.
    const counts = await countsRequest;
    const todaysPickups = await todaysPickupsRequest;
    const todaysReturns = await todaysReturnsRequest;
    const complaints = await complaintsRequest;
    const verifications = await verificationsRequest;

    return {
      counts: counts,
      todaysPickups: todaysPickups,
      todaysReturns: todaysReturns,
      complaints: complaints,
      verifications: verifications,
    };
  },
);

const dashboardSlice = createSlice({
  name: "dashboard",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadDashboard.pending, (state) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
    });
    builder.addCase(loadDashboard.fulfilled, (state, action) => {
      state.loadStatus = "succeeded";
      state.counts = action.payload.counts;
      state.todaysPickups = action.payload.todaysPickups;
      state.todaysReturns = action.payload.todaysReturns;
      state.complaints = action.payload.complaints;
      state.verifications = action.payload.verifications;
    });
    builder.addCase(loadDashboard.rejected, (state, action) => {
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load the dashboard.";
    });
  },
});

export default dashboardSlice.reducer;
