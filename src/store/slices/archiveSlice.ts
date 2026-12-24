// ---------------------------------------------------------------------
// State for the Archive page. Same pattern as usersSlice:
// filters live here, loadArchive fetches a page, reducers store it.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchArchivedRecords } from "@/services/archiveService";
import type { ArchivableTable, ArchivedRecord, ArchiveFilters } from "@/services/archiveService";
import type { LoadStatus } from "@/types/lists";

interface ArchiveState {
  rows: ArchivedRecord[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: ArchiveFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: ArchiveState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    table: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of archived records.
export const loadArchive = createAsyncThunk(
  "archive/loadArchive",
  async (filters: ArchiveFilters) => {
    const result = await fetchArchivedRecords(filters);
    return result;
  },
);

const archiveSlice = createSlice({
  name: "archive",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setArchiveSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setArchiveTableFilter(state, action: PayloadAction<ArchivableTable | "all">) {
      state.filters.table = action.payload;
      state.filters.page = 1;
    },
    setArchivePage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadArchive.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadArchive.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadArchive.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load the archive.";
    });
  },
});

export const { setArchiveSearch, setArchiveTableFilter, setArchivePage } = archiveSlice.actions;
export default archiveSlice.reducer;
