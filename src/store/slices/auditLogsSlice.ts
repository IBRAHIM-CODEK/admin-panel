// ---------------------------------------------------------------------
// State for the Logs page. Same pattern as usersSlice:
// filters live here, loadAuditLogs fetches a page, reducers store it.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchAuditLogs } from "@/services/auditLogsService";
import type { AuditLogFilters } from "@/services/auditLogsService";
import type { AuditLog } from "@/types/database";
import type { LoadStatus } from "@/types/lists";

interface AuditLogsState {
  rows: AuditLog[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: AuditLogFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: AuditLogsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    tableName: "all",
    action: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of log entries from Supabase.
export const loadAuditLogs = createAsyncThunk(
  "auditLogs/loadAuditLogs",
  async (filters: AuditLogFilters) => {
    const result = await fetchAuditLogs(filters);
    return result;
  },
);

const auditLogsSlice = createSlice({
  name: "auditLogs",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setAuditLogsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setAuditLogsTableFilter(state, action: PayloadAction<string>) {
      state.filters.tableName = action.payload;
      state.filters.page = 1;
    },
    setAuditLogsActionFilter(state, action: PayloadAction<string>) {
      state.filters.action = action.payload;
      state.filters.page = 1;
    },
    setAuditLogsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadAuditLogs.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadAuditLogs.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadAuditLogs.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load the audit log.";
    });
  },
});

export const {
  setAuditLogsSearch,
  setAuditLogsTableFilter,
  setAuditLogsActionFilter,
  setAuditLogsPage,
} = auditLogsSlice.actions;
export default auditLogsSlice.reducer;
