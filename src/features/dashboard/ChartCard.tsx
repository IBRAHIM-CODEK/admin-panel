// ---------------------------------------------------------------------
// Card that holds one dashboard chart: a title, a headline number,
// a short note, then the chart itself.
// ---------------------------------------------------------------------
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// One cell in a chart's hidden data table: a label or a number.
export type ChartTableCell = string | number;

interface ChartCardProps {
  title: string;
  // The big number at the top, e.g. "41". Leave empty to hide it.
  headline?: string;
  // Small grey text next to the headline, e.g. "in the last 30 days".
  note?: string;
  // Extra classes, e.g. "lg:col-span-2" to make the card wider.
  className?: string;
  children: ReactNode;
}

export function ChartCard({ title, headline, note, className, children }: ChartCardProps) {
  return (
    <section className={cn("flex flex-col gap-4 rounded-3xl border bg-card p-5", className)}>
      <div className="flex flex-col gap-1">
        <h2 className="text-sm text-muted-foreground">{title}</h2>
        <div className="flex items-baseline gap-2">
          {headline && <span className="text-2xl font-semibold tabular-nums">{headline}</span>}
          {note && <span className="text-xs text-muted-foreground">{note}</span>}
        </div>
      </div>
      {children}
    </section>
  );
}

interface ChartDataTableProps {
  caption: string;
  headers: string[];
  rows: ChartTableCell[][];
}

// The same numbers as the chart, as a table that screen readers can
// read. It is hidden on screen (sr-only), so the page looks the same.
// The sr-only class goes on a wrapping div, not on the table itself:
// browsers draw a table caption outside the table box, so sr-only on
// the table would still show the caption on top of the card.
export function ChartDataTable({ caption, headers, rows }: ChartDataTableProps) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
