// ---------------------------------------------------------------------
// Download the rows behind the totals: every booking, payment and tax
// invoice in the period (for the accountant, or to check a number).
// Each list needs the permission to see those rows.
// ---------------------------------------------------------------------
import { InfoCard } from "@/components/shared/InfoCard";
import { saveSheet } from "@/lib/exportTable";
import type { DownloadFormat, ExportSheet } from "@/lib/exportTable";
import {
  EXPORT_ROW_LIMIT,
  fetchBookingsForExport,
  fetchInvoicesForExport,
  fetchPaymentsForExport,
} from "@/services/reportsService";
import { useHasPermission } from "@/store/hooks";
import { DownloadButtons } from "./DownloadButtons";
import { makeFileName } from "./reportPeriods";
import { bookingsSheet, invoicesSheet, paymentsSheet } from "./reportSheets";
import { formatNumber } from "@/lib/region";

interface DetailedListsCardProps {
  period: { from: string; to: string };
  disabled: boolean;
}

interface ListRowProps {
  title: string;
  description: string;
  what: string;
  disabled: boolean;
  onDownload: (format: DownloadFormat) => Promise<void>;
}

function ListRow({ title, description, what, disabled, onDownload }: ListRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 first:border-t-0 first:pt-0">
      <div>
        <div className="text-sm font-medium">{title}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <DownloadButtons what={what} onDownload={onDownload} disabled={disabled} />
    </div>
  );
}

export function DetailedListsCard({ period, disabled }: DetailedListsCardProps) {
  const canReadBookings = useHasPermission("bookings.read");
  const canReadPayments = useHasPermission("payments.read");

  // Load the rows, then save them. An empty list still downloads (with
  // just the headings), so it's clear there was nothing.
  async function download(
    format: DownloadFormat,
    name: string,
    loadSheet: () => Promise<ExportSheet>,
  ) {
    const sheet = await loadSheet();
    await saveSheet(format, makeFileName(name, period), sheet);
  }

  if (!canReadBookings && !canReadPayments) {
    return null;
  }

  return (
    <InfoCard title="Detailed lists">
      <div className="flex flex-col gap-3">
        {canReadBookings && (
          <ListRow
            title="Bookings"
            description="Every booking picked up in the period, with the customer, car, branches and price."
            what="the bookings list"
            disabled={disabled}
            onDownload={(format) =>
              download(format, "bookings", async () =>
                bookingsSheet(await fetchBookingsForExport(period.from, period.to)),
              )
            }
          />
        )}
        {canReadPayments && (
          <ListRow
            title="Payments and refunds"
            description="Every payment paid in the period, with its receipt number. Refunds are negative."
            what="the payments list"
            disabled={disabled}
            onDownload={(format) =>
              download(format, "payments", async () =>
                paymentsSheet(await fetchPaymentsForExport(period.from, period.to)),
              )
            }
          />
        )}
        {canReadPayments && (
          <ListRow
            title="Tax invoices"
            description="Every tax invoice issued in the period with its tax. Void invoices are listed and marked."
            what="the tax invoices list"
            disabled={disabled}
            onDownload={(format) =>
              download(format, "tax-invoices", async () =>
                invoicesSheet(await fetchInvoicesForExport(period.from, period.to)),
              )
            }
          />
        )}
        <p className="text-xs text-muted-foreground">
          Each list holds up to {formatNumber(EXPORT_ROW_LIMIT)} rows. Pick a shorter period for
          more.
        </p>
      </div>
    </InfoCard>
  );
}
