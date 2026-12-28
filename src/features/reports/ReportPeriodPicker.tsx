// ---------------------------------------------------------------------
// Pick the period a report covers: a preset ("Last month") or two
// dates. The choice is kept in Redux, so Reports and Analytics share it.
// ---------------------------------------------------------------------
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FilterSelect } from "@/components/shared/FilterSelect";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setReportDate, setReportPreset } from "@/store/slices/reportPeriodSlice";
import { checkPeriod, PERIOD_PRESET_OPTIONS } from "./reportPeriods";
import type { PeriodPreset } from "./reportPeriods";

export function ReportPeriodPicker() {
  const dispatch = useAppDispatch();
  const period = useAppSelector((state) => state.reportPeriod);
  const problem = checkPeriod(period);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Period
          </span>
          <FilterSelect
            label="Period"
            value={period.preset}
            options={PERIOD_PRESET_OPTIONS}
            onChange={(value) => dispatch(setReportPreset(value as PeriodPreset))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-from" className="text-xs font-normal text-muted-foreground">
            From
          </Label>
          <Input
            id="report-from"
            type="date"
            className="w-40"
            value={period.from}
            max={period.to}
            onChange={(event) =>
              dispatch(setReportDate({ which: "from", value: event.target.value }))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-to" className="text-xs font-normal text-muted-foreground">
            To
          </Label>
          <Input
            id="report-to"
            type="date"
            className="w-40"
            value={period.to}
            min={period.from}
            onChange={(event) =>
              dispatch(setReportDate({ which: "to", value: event.target.value }))
            }
          />
        </div>
      </div>
      {problem !== "" && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Both days are included. Days are counted in the business's time zone.
      </p>
    </div>
  );
}
