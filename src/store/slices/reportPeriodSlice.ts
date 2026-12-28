// ---------------------------------------------------------------------
// The period picked on the Reports and Analytics pages. It is shared,
// so moving between the two pages keeps the same dates.
// ---------------------------------------------------------------------
import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { getPresetDates } from "@/features/reports/reportPeriods";
import type { PeriodPreset, ReportPeriod } from "@/features/reports/reportPeriods";

// The dates are filled in by routes/_main.tsx once the business's time
// zone is known: "today" depends on it.
const initialState: ReportPeriod = { preset: "last_30_days", from: "", to: "" };

const reportPeriodSlice = createSlice({
  name: "reportPeriod",
  initialState,
  reducers: {
    // Pick a preset such as "Last month": both dates follow from it.
    setReportPreset(state, action: PayloadAction<PeriodPreset>) {
      return getPresetDates(action.payload, state);
    },
    // Change one date by hand: the period becomes "Pick dates".
    setReportDate(state, action: PayloadAction<{ which: "from" | "to"; value: string }>) {
      state.preset = "custom";
      state[action.payload.which] = action.payload.value;
    },
  },
});

export const { setReportPreset, setReportDate } = reportPeriodSlice.actions;
export default reportPeriodSlice.reducer;
