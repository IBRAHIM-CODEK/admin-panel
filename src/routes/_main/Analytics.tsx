// ---------------------------------------------------------------------
// Analytics page: how the business is growing. Each number is compared
// with the period of the same length just before, and charted per day,
// week or month. Also how busy the fleet is, and a snapshot of the
// fleet and open complaints right now. Needs the reports.read permission.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { BranchUseChart } from "@/features/analytics/BranchUseChart";
import { CarUseLists } from "@/features/analytics/CarUseLists";
import { TrendChart } from "@/features/analytics/TrendChart";
import type { TrendValue } from "@/features/analytics/TrendChart";
import { BreakdownChart } from "@/features/dashboard/BreakdownChart";
import { MetricTile } from "@/features/reports/MetricTile";
import type { MetricChange } from "@/features/reports/MetricTile";
import { ReportPeriodPicker } from "@/features/reports/ReportPeriodPicker";
import {
  checkPeriod,
  choosePeriodSize,
  countDays,
  describePeriod,
  getPreviousPeriod,
} from "@/features/reports/reportPeriods";
import { getErrorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import {
  fetchCarsByStatus,
  fetchOpenComplaintsByPriority,
} from "@/services/dashboardChartsService";
import type { BreakdownTotal } from "@/services/dashboardChartsService";
import { fetchCarUtilisation, fetchTrends } from "@/services/reportsService";
import type { CarUtilisationRow, PeriodSize, TrendRow } from "@/services/reportsService";
import { useAppSelector, useHasPermission } from "@/store/hooks";
import { formatNumber } from "@/lib/region";

export const Route = createFileRoute("/_main/Analytics")({
  beforeLoad: () => requirePermission("reports.read"),
  component: AnalyticsPage,
});

interface AnalyticsData {
  trends: TrendRow[];
  previousTrends: TrendRow[];
  cars: CarUtilisationRow[];
  carsByStatus: BreakdownTotal[];
  complaintsByPriority: BreakdownTotal[];
}

// The data (or error) with the period it is for, so a changed period
// shows "loading" until its own data arrives.
interface LoadResult {
  periodKey: string;
  data: AnalyticsData | null;
  errorMessage: string;
}

// Add up one number over all the periods.
function sumOf(rows: TrendRow[], value: TrendValue): number {
  let total = 0;
  for (const row of rows) {
    total = total + row[value];
  }
  return total;
}

// Percent change from the period before; null when it was 0.
function percentChange(now: number, before: number): number | null {
  if (before === 0) {
    if (now === 0) {
      return 0;
    }
    return null;
  }
  return ((now - before) / Math.abs(before)) * 100;
}

function AnalyticsPage() {
  const period = useAppSelector((state) => state.reportPeriod);
  const canReadCars = useHasPermission("cars.read");
  const canReadComplaints = useHasPermission("complaints.read");
  const [result, setResult] = useState<LoadResult | null>(null);

  const problem = checkPeriod(period);
  const periodKey = `${period.from}|${period.to}`;
  const periodSize: PeriodSize = choosePeriodSize(period);

  useEffect(() => {
    if (problem !== "") {
      return;
    }
    // Set to true if the period changes before loading finishes.
    let cancelled = false;
    const previous = getPreviousPeriod(period);

    async function loadAnalytics() {
      try {
        const [trends, previousTrends, cars, carsByStatus, complaintsByPriority] =
          await Promise.all([
            fetchTrends(period.from, period.to, periodSize),
            fetchTrends(previous.from, previous.to, periodSize),
            fetchCarUtilisation(period.from, period.to),
            fetchCarsByStatus(canReadCars),
            fetchOpenComplaintsByPriority(canReadComplaints),
          ]);
        if (!cancelled) {
          setResult({
            periodKey: periodKey,
            data: { trends, previousTrends, cars, carsByStatus, complaintsByPriority },
            errorMessage: "",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setResult({ periodKey: periodKey, data: null, errorMessage: getErrorMessage(error) });
        }
      }
    }

    void loadAnalytics();
    return () => {
      cancelled = true;
    };
  }, [period, periodKey, periodSize, problem, canReadCars, canReadComplaints]);

  let data: AnalyticsData | null = null;
  let errorMessage = "";
  if (result !== null && result.periodKey === periodKey) {
    data = result.data;
    errorMessage = result.errorMessage;
  }
  const loading = problem === "" && data === null && errorMessage === "";

  // "the 30 days before", for the change lines.
  const comparedTo = `the ${countDays(period)} days before`;

  // Change line for one number, or undefined while loading.
  function changeFor(value: TrendValue, goodWhenUp: boolean): MetricChange | undefined {
    if (data === null) {
      return undefined;
    }
    return {
      percent: percentChange(sumOf(data.trends, value), sumOf(data.previousTrends, value)),
      goodWhenUp: goodWhenUp,
      comparedTo: comparedTo,
    };
  }

  // Short text for a chart's note, e.g. "+12% vs the 30 days before".
  function noteFor(value: TrendValue): string {
    const change = changeFor(value, true);
    if (change === undefined || change.percent === null) {
      return "";
    }
    const rounded = Math.round(change.percent);
    let sign = "";
    if (rounded > 0) {
      sign = "+";
    }
    return `${sign}${rounded}% vs ${comparedTo}`;
  }

  let net = "";
  let bookings = "";
  let customers = "";
  let complaints = "";
  let cancellations = "";
  if (data !== null) {
    net = formatMoney(sumOf(data.trends, "net"));
    bookings = formatNumber(sumOf(data.trends, "bookings_made"));
    customers = formatNumber(sumOf(data.trends, "new_customers"));
    complaints = formatNumber(sumOf(data.trends, "complaints_opened"));
    let cancelled = 0;
    for (const row of data.trends) {
      cancelled = cancelled + row.cancellations;
    }
    cancellations = `${cancelled} cancelled or no-show`;
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`How the business is growing, shown per ${periodSize} and compared with the period before.`}
      />

      <ReportPeriodPicker />

      {errorMessage !== "" && <p className="text-sm text-destructive">{errorMessage}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Net money in"
          value={net}
          change={changeFor("net", true)}
          loading={loading}
        />
        <MetricTile
          label="Bookings made"
          value={bookings}
          hint={cancellations}
          change={changeFor("bookings_made", true)}
          loading={loading}
        />
        <MetricTile
          label="New customers"
          value={customers}
          change={changeFor("new_customers", true)}
          loading={loading}
        />
        <MetricTile
          label="Complaints opened"
          value={complaints}
          change={changeFor("complaints_opened", false)}
          loading={loading}
        />
      </div>

      {loading && <Skeleton className="h-96 w-full rounded-3xl" />}

      {data !== null && (
        <>
          <p className="text-xs text-muted-foreground">Showing {describePeriod(period)}</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendChart
              title="Net money in"
              seriesLabel="Net money in"
              rows={data.trends}
              value="net"
              periodSize={periodSize}
              isMoney
              note={noteFor("net")}
              className="lg:col-span-2"
            />
            <TrendChart
              title="Bookings made"
              seriesLabel="Bookings"
              rows={data.trends}
              value="bookings_made"
              periodSize={periodSize}
              note={noteFor("bookings_made")}
            />
            <TrendChart
              title="New customers"
              seriesLabel="New customers"
              rows={data.trends}
              value="new_customers"
              periodSize={periodSize}
              note={noteFor("new_customers")}
            />
            <BranchUseChart cars={data.cars} />
            <CarUseLists cars={data.cars} />
            <TrendChart
              title="Complaints opened"
              seriesLabel="Complaints"
              rows={data.trends}
              value="complaints_opened"
              periodSize={periodSize}
              note={noteFor("complaints_opened")}
            />
            {canReadComplaints && (
              <BreakdownChart
                title="Open complaints by priority, right now"
                itemName="Complaints"
                note="open or in progress"
                items={data.complaintsByPriority}
              />
            )}
            {canReadCars && (
              <BreakdownChart
                title="Fleet status, right now"
                itemName="Cars"
                note="cars in the fleet"
                items={data.carsByStatus}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
