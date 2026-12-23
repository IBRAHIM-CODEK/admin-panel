// ---------------------------------------------------------------------
// State for the Notifications page. Same pattern as usersSlice:
// filters live here, loadNotifications fetches a page, reducers store it.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchNotifications } from "@/services/notificationsService";
import type { NotificationFilters } from "@/services/notificationsService";
import type { NotificationRow } from "@/services/notificationsService";
import type { LoadStatus } from "@/types/lists";

interface NotificationsState {
  rows: NotificationRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: NotificationFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: NotificationsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    audience: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of notifications from Supabase.
export const loadNotifications = createAsyncThunk(
  "notifications/loadNotifications",
  async (filters: NotificationFilters) => {
    const result = await fetchNotifications(filters);
    return result;
  },
);

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setNotificationsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setNotificationsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setNotificationsAudienceFilter(state, action: PayloadAction<string>) {
      state.filters.audience = action.payload;
      state.filters.page = 1;
    },
    setNotificationsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadNotifications.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadNotifications.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadNotifications.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load notifications.";
    });
  },
});

export const {
  setNotificationsSearch,
  setNotificationsStatusFilter,
  setNotificationsAudienceFilter,
  setNotificationsPage,
} = notificationsSlice.actions;
export default notificationsSlice.reducer;
