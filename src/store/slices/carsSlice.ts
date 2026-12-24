// ---------------------------------------------------------------------
// State for the All cars page: the current page of rows, the filters,
// and whether we are loading. Works the same way as usersSlice.
// ---------------------------------------------------------------------
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { fetchCars } from "@/services/carsService";
import type { CarFilters, CarRow, CarsView } from "@/services/carsService";
import type { LoadStatus } from "@/types/lists";

interface CarsState {
  rows: CarRow[];
  total: number;
  loadStatus: LoadStatus;
  errorMessage: string;
  filters: CarFilters;
  // Id of the newest request, so an older, slower answer can't overwrite it.
  latestRequestId: string;
}

// The browser remembers whether the admin last used the table or the board.
const VIEW_STORAGE_KEY = "flux.carsView";

function readSavedView(): CarsView {
  if (typeof window !== "undefined" && window.localStorage.getItem(VIEW_STORAGE_KEY) === "board") {
    return "board";
  }
  return "table";
}

export function saveCarsView(view: CarsView) {
  window.localStorage.setItem(VIEW_STORAGE_KEY, view);
}

const initialState: CarsState = {
  rows: [],
  total: 0,
  loadStatus: "idle",
  errorMessage: "",
  filters: {
    view: readSavedView(),
    search: "",
    status: "all",
    category: "all",
    attention: "all",
    page: 1,
  },
  latestRequestId: "",
};

// Load one page of cars from Supabase.
export const loadCars = createAsyncThunk("cars/loadCars", async (filters: CarFilters) => {
  const result = await fetchCars(filters);
  return result;
});

const carsSlice = createSlice({
  name: "cars",
  initialState,
  reducers: {
    // Changing a filter always goes back to page 1.
    setCarsSearch(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
      state.filters.page = 1;
    },
    setCarsCategoryFilter(state, action: PayloadAction<string>) {
      state.filters.category = action.payload;
      state.filters.page = 1;
    },
    setCarsStatusFilter(state, action: PayloadAction<string>) {
      state.filters.status = action.payload;
      state.filters.page = 1;
    },
    setCarsAttentionFilter(state, action: PayloadAction<string>) {
      state.filters.attention = action.payload;
      state.filters.page = 1;
    },
    setCarsPage(state, action: PayloadAction<number>) {
      state.filters.page = action.payload;
    },
    setCarsView(state, action: PayloadAction<CarsView>) {
      state.filters.view = action.payload;
      state.filters.page = 1;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadCars.pending, (state, action) => {
      state.loadStatus = "loading";
      state.errorMessage = "";
      state.latestRequestId = action.meta.requestId;
    });
    builder.addCase(loadCars.fulfilled, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "succeeded";
      state.rows = action.payload.rows;
      state.total = action.payload.total;
    });
    builder.addCase(loadCars.rejected, (state, action) => {
      if (action.meta.requestId !== state.latestRequestId) {
        return;
      }
      state.loadStatus = "failed";
      state.errorMessage = action.error.message || "Could not load cars.";
    });
  },
});

export const {
  setCarsSearch,
  setCarsCategoryFilter,
  setCarsStatusFilter,
  setCarsAttentionFilter,
  setCarsPage,
  setCarsView,
} = carsSlice.actions;
export default carsSlice.reducer;
