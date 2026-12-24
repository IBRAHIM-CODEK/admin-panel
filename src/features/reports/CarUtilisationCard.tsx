// ---------------------------------------------------------------------
// Fleet use: for each car, how much of the period it was out on a
// rental. Busiest cars first; the quiet ones at the bottom may be worth
// moving to a busier branch.
// ---------------------------------------------------------------------
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { TableMessageRow } from "@/components/shared/TableStateRows";
import { saveSheet } from "@/lib/exportTable";
import type { DownloadFormat } from "@/lib/exportTable";
import { formatMoney, showValue } from "@/lib/format";
import type { CarUtilisationRow } from "@/services/reportsService";
import { DownloadButtons } from "./DownloadButtons";
import { averageUse, carSheet } from "./reportSheets";

// How many cars show before "Show all".
const FIRST_ROWS = 10;

interface CarUtilisationCardProps {
  rows: CarUtilisationRow[];
  fileName: string;
}

export function CarUtilisationCard({ rows, fileName }: CarUtilisationCardProps) {
  const [showAll, setShowAll] = useState(false);

  async function handleDownload(format: DownloadFormat) {
    await saveSheet(format, fileName, carSheet(rows));
  }

  let shownRows = rows;
  let toggleLabel = "Show the busiest 10";
  if (!showAll) {
    shownRows = rows.slice(0, FIRST_ROWS);
    toggleLabel = `Show all ${rows.length} cars`;
  }

  return (
    <InfoCard
      title={`Fleet use · ${averageUse(rows)}% on average`}
      actions={<DownloadButtons what="the fleet use table" onDownload={handleDownload} />}
    >
      <p className="-mt-2 text-xs text-muted-foreground">
        Use = time out on a rental (handover to return) ÷ time in the period so far. A car still out
        counts up to now.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Car</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead className="text-right">Rentals</TableHead>
            <TableHead className="text-right">Days out</TableHead>
            <TableHead className="w-48">Use</TableHead>
            <TableHead className="text-right">Booked value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && <TableMessageRow columns={6} message="No cars yet." />}
          {shownRows.map((row) => (
            <TableRow key={row.car_id}>
              <TableCell>
                <Link
                  to="/Cars/$carId"
                  params={{ carId: row.car_id }}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {row.plate_number}
                </Link>
                <div className="text-xs text-muted-foreground">{row.car_name}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">{showValue(row.branch_name)}</TableCell>
              <TableCell className="text-right tabular-nums">{row.rentals}</TableCell>
              <TableCell className="text-right tabular-nums">{row.days_rented}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {/* A plain bar; the number next to it says the same. */}
                  <div
                    className="h-2 w-28 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-chart-3"
                      style={{ width: `${row.utilisation_percent}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-sm tabular-nums">
                    {row.utilisation_percent}%
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(row.booked_value)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > FIRST_ROWS && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => setShowAll(!showAll)}
        >
          {toggleLabel}
        </Button>
      )}
    </InfoCard>
  );
}
