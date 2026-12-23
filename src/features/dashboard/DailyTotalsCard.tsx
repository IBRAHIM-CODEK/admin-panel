// ---------------------------------------------------------------------
// Card for a "how many per day, last 30 days" chart, e.g. new users,
// complaints opened or money taken. It shows the 30-day total as the
// headline, draws the chart you pass in as children, and adds a hidden
// table with the same numbers for screen readers.
//
//   <DailyTotalsCard title="New users" seriesLabel="New users" ...>
//     <AreaChart data={days}>...</AreaChart>
//   </DailyTotalsCard>
//
// Inside the chart, use "var(--color-total)" as the colour.
// ---------------------------------------------------------------------
import type { ReactElement } from "react";
import { ChartContainer } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatDay } from "@/lib/format";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { ChartCard, ChartDataTable } from "./ChartCard";
import type { ChartTableCell } from "./ChartCard";

interface DailyTotalsCardProps {
  title: string;
  // What one day's number counts, e.g. "New users" (tooltip and table).
  seriesLabel: string;
  // Heading of the hidden screen-reader table.
  tableCaption: string;
  days: DailyTotal[];
  // Extra classes, e.g. "lg:col-span-2" to make the card wider.
  className?: string;
  // Turns a total into text for the headline and the hidden table, e.g.
  // formatMoney for money. Leave it out for counts: 41 shows as "41".
  formatTotal?: (total: number) => string;
  // The recharts chart, e.g. <AreaChart> or <BarChart>.
  children: ReactElement;
}

// Axis labels: "23 Dec".
export function formatDayTick(day: string): string {
  return formatDay(day, "short");
}

// Tooltip heading: "Wed 23 Dec 2026".
// recharts passes the label as `unknown`, so it is turned into text first.
export function formatDayTooltipLabel(day: unknown): string {
  return formatDay(String(day), "long");
}

export function DailyTotalsCard({
  title,
  seriesLabel,
  tableCaption,
  days,
  className,
  formatTotal,
  children,
}: DailyTotalsCardProps) {
  // One series, in the theme's chart colour.
  const chartConfig: ChartConfig = {
    total: { label: seriesLabel, color: "var(--chart-3)" },
  };

  function showTotal(total: number): string {
    if (formatTotal !== undefined) {
      return formatTotal(total);
    }
    return String(total);
  }

  // Add up the 30 days for the headline number.
  let totalForAllDays = 0;
  const tableRows: ChartTableCell[][] = [];
  for (const day of days) {
    totalForAllDays = totalForAllDays + day.total;
    tableRows.push([formatDay(day.day, "long"), showTotal(day.total)]);
  }

  return (
    <ChartCard
      title={title}
      headline={showTotal(totalForAllDays)}
      note="in the last 30 days"
      className={className}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
        {children}
      </ChartContainer>
      <ChartDataTable caption={tableCaption} headers={["Day", seriesLabel]} rows={tableRows} />
    </ChartCard>
  );
}
