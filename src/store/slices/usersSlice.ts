// ---------------------------------------------------------------------
// State for the All users page: the current page of rows, the filters,
// and whether we are loading.
//
// Pattern used by every list page:
//   1. The page changes a filter        -> dispatch(setUsersSearch("ali"))
//   2. The page sees filters changed     -> dispatch(loadUsers(filters))
//   3. loadUsers calls the service and the reducers below store the result.
// Filters live in Redux so they are kept when you open a user and come back.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchUsers } from "@/services/usersService";
import type { UserFilters } from "@/services/usersService";
import type { AppUser } from "@/types/database";
import type { LoadStatus } from "@/types/lists";

interface UsersState {
  rows: AppUser[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: UserFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

const initialState: UsersState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    search: "",
    status: "all",
    verification: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of users from Supabase.
export const loadUsers = createAsyncThunk("users/loadUsers", async (filters: UserFilters) => {
  const result = await fetchUsers(filters);
  return result;
});

const usersSlice = createSlice({
  name: "users",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setUsersSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setUsersStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setUsersVerificationFilter(state, action: PayloadAction<string>) {
      state.filters.verification = action.payload;
      state.filters.page = 1;
    },
    setUsersPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadUsers.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadUsers.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadUsers.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load users.";
    });
  },
});

export const { setUsersSearch, setUsersStatusFilter, setUsersVerificationFilter, setUsersPage } =
  usersSlice.actions;
export default usersSlice.reducer;
