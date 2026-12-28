// ---------------------------------------------------------------------
// Reports page: the numbers for a period (money, tax, bookings, fleet
// use), each table downloadable as CSV or Excel, plus the detailed
// lists behind them. Needs the reports.read permission.
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FileSpreadsheetIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { BranchFinanceCard } from "@/features/reports/BranchFinanceCard";
import { CarUtilisationCard } from "@/features/reports/CarUtilisationCard";
import { DetailedListsCard } from "@/features/reports/DetailedListsCard";
import { FinanceSummaryCard } from "@/features/reports/FinanceSummaryCard";
import { MetricTile } from "@/features/reports/MetricTile";
import { ReportPeriodPicker } from "@/features/reports/ReportPeriodPicker";
import { checkPeriod, describePeriod, makeFileName } from "@/features/reports/reportPeriods";
import {
  averageUse,
  bookingsSheet,
  branchSheet,
  carSheet,
  invoicesSheet,
  paymentsSheet,
  statementSheet,
} from "@/features/reports/reportSheets";
import { getErrorMessage } from "@/lib/errors";
import { downloadExcel } from "@/lib/exportTable";
import type { ExportSheet } from "@/lib/exportTable";
import { formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/routeGuards";
import {
  fetchBookingsForExport,
  fetchCarUtilisation,
  fetchFinanceByBranch,
  fetchFinanceSummary,
  fetchInvoicesForExport,
  fetchPaymentsForExport,
} from "@/services/reportsService";
import type {
  BranchFinanceRow,
  CarUtilisationRow,
  FinanceSummary,
} from "@/services/reportsService";
import { useAppSelector, useHasPermission } from "@/store/hooks";
import { taxName } from "@/lib/region";

export const Route = createFileRoute("/_main/Reports")({
  beforeLoad: () => requirePermission("reports.read"),
  component: ReportsPage,
});

interface ReportsData {
  summary: FinanceSummary;
  branches: BranchFinanceRow[];
  cars: CarUtilisationRow[];
}

// The data (or the error) together with the period it is for. If the
// period changes, the old data no longer matches and the page shows
// "loading" until the new data arrives.
interface LoadResult {
  periodKey: string;
  data: ReportsData | null;
  errorMessage: string;
}

function ReportsPage() {
  const period = useAppSelector((state) => state.reportPeriod);
  const canReadBookings = useHasPermission("bookings.read");
  const canReadPayments = useHasPermission("payments.read");
  const [result, setResult] = useState<LoadResult | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const problem = checkPeriod(period);
  const periodKey = `${period.from}|${period.to}`;

  useEffect(() => {
    if (problem !== "") {
      return;
    }
    // Set to true if the period changes before loading finishes.
    let cancelled = false;

    async function loadReports() {
      try {
        const [summary, branches, cars] = await Promise.all([
          fetchFinanceSummary(period.from, period.to),
          fetchFinanceByBranch(period.from, period.to),
          fetchCarUtilisation(period.from, period.to),
        ]);
        if (!cancelled) {
          setResult({
            periodKey: periodKey,
            data: { summary: summary, branches: branches, cars: cars },
            errorMessage: "",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setResult({ periodKey: periodKey, data: null, errorMessage: getErrorMessage(error) });
        }
      }
    }

    void loadReports();
    return () => {
      cancelled = true;
    };
  }, [period.from, period.to, periodKey, problem]);

  // Only use data that is for the period on screen.
  let data: ReportsData | null = null;
  let errorMessage = "";
  if (result !== null && result.periodKey === periodKey) {
    data = result.data;
    errorMessage = result.errorMessage;
  }
  const loading = problem === "" && data === null && errorMessage === "";

  // One Excel file with every table: one sheet each.
  async function handleDownloadAll() {
    if (data === null) {
      return;
    }
    setDownloadingAll(true);
    try {
      const sheets: ExportSheet[] = [
        statementSheet(data.summary),
        branchSheet(data.branches),
        carSheet(data.cars),
      ];
      if (canReadBookings) {
        sheets.push(bookingsSheet(await fetchBookingsForExport(period.from, period.to)));
      }
      if (canReadPayments) {
        sheets.push(paymentsSheet(await fetchPaymentsForExport(period.from, period.to)));
        sheets.push(invoicesSheet(await fetchInvoicesForExport(period.from, period.to)));
      }
      await downloadExcel(`${makeFileName("report", period)}.xlsx`, sheets);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDownloadingAll(false);
    }
  }

  let downloadAllLabel = "Download all (Excel)";
  if (downloadingAll) {
    downloadAllLabel = "Preparing…";
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="Money, tax, bookings and fleet use for a period. Download any table as CSV or Excel."
        actions={
          <Button
            onClick={() => void handleDownloadAll()}
            disabled={data === null || downloadingAll}
          >
            <FileSpreadsheetIcon data-icon="inline-start" />
            {downloadAllLabel}
          </Button>
        }
      />

      <ReportPeriodPicker />

      {errorMessage !== "" && <p className="text-sm text-destructive">{errorMessage}</p>}

      <ReportTiles data={data} loading={loading} />

      {loading && <Skeleton className="h-96 w-full rounded-3xl" />}

      {data !== null && (
        <>
          <p className="text-xs text-muted-foreground">Showing {describePeriod(period)}</p>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <FinanceSummaryCard
              summary={data.summary}
              fileName={makeFileName("money-and-tax", period)}
            />
            <BranchFinanceCard rows={data.branches} fileName={makeFileName("branches", period)} />
          </div>
          <CarUtilisationCard rows={data.cars} fileName={makeFileName("fleet-use", period)} />
          <DetailedListsCard period={period} disabled={problem !== ""} />
        </>
      )}
    </>
  );
}

// The four headline numbers at the top.
function ReportTiles({ data, loading }: { data: ReportsData | null; loading: boolean }) {
  let net = "";
  let refunded = "";
  let tax = "";
  let invoices = "";
  let bookings = "";
  let booked = "";
  let fleetUse = "";
  if (data !== null) {
    net = formatMoney(data.summary.net);
    refunded = `${formatMoney(data.summary.refunds)} refunded`;
    tax = formatMoney(data.summary.tax);
    invoices = `${data.summary.invoices_issued} tax invoices issued`;
    bookings = String(data.summary.bookings_count);
    booked = `${formatMoney(data.summary.booked_value)} booked`;
    fleetUse = `${averageUse(data.cars)}%`;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricTile label="Net money in" value={net} hint={refunded} loading={loading} />
      <MetricTile
        label={`${taxName()} on tax invoices`}
        value={tax}
        hint={invoices}
        loading={loading}
      />
      <MetricTile label="Bookings picked up" value={bookings} hint={booked} loading={loading} />
      <MetricTile
        label="Fleet use"
        value={fleetUse}
        hint="Average share of time cars were out on a rental"
        loading={loading}
      />
    </div>
  );
}
