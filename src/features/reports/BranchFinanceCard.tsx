// ---------------------------------------------------------------------
// Bookings and money per branch (the branch the car was picked up from),
// with a total row at the bottom.
// ---------------------------------------------------------------------
import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { saveSheet } from "@/lib/exportTable";
import type { DownloadFormat } from "@/lib/exportTable";
import { formatMoney } from "@/lib/format";
import type { BranchFinanceRow } from "@/services/reportsService";
import { DownloadButtons } from "./DownloadButtons";
import { branchSheet } from "./reportSheets";

interface BranchFinanceCardProps {
  rows: BranchFinanceRow[];
  fileName: string;
}

export function BranchFinanceCard({ rows, fileName }: BranchFinanceCardProps) {
  async function handleDownload(format: DownloadFormat) {
    await saveSheet(format, fileName, branchSheet(rows));
  }

  // Totals for the bottom row.
  let bookings = 0;
  let bookedValue = 0;
  let moneyIn = 0;
  let refunds = 0;
  let net = 0;
  for (const row of rows) {
    bookings = bookings + row.bookings_count;
    bookedValue = bookedValue + row.booked_value;
    moneyIn = moneyIn + row.money_in;
    refunds = refunds + row.refunds;
    net = net + row.net;
  }

  return (
    <InfoCard
      title="By branch"
      actions={<DownloadButtons what="the branch table" onDownload={handleDownload} />}
    >
      <p className="-mt-2 text-xs text-muted-foreground">
        Each booking and its payments count for the branch the car was picked up from.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Branch</TableHead>
            <TableHead className="text-right">Bookings</TableHead>
            <TableHead className="text-right">Booked value</TableHead>
            <TableHead className="text-right">Money in</TableHead>
            <TableHead className="text-right">Refunds</TableHead>
            <TableHead className="text-right">Net</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && <TableMessageRow columns={6} message="No branches yet." />}
          {rows.map((row) => (
            <TableRow key={row.branch_id}>
              <TableCell className="font-medium">
                <Link
                  to="/Branches/$branchId"
                  params={{ branchId: row.branch_id }}
                  className="underline-offset-4 hover:underline"
                >
                  {row.branch_name}
                </Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.bookings_count}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(row.booked_value)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(row.money_in)}</TableCell>
              <TableCell className="text-right text-muted-foreground tabular-nums">
                {formatMoney(row.refunds)}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatMoney(row.net)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 1 && (
          <TableFooter>
            <TableRow>
              <TableCell className="font-medium">All branches</TableCell>
              <TableCell className="text-right tabular-nums">{bookings}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(bookedValue)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(moneyIn)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(refunds)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatMoney(net)}
              </TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </InfoCard>
  );
}
