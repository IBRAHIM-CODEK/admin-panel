// ---------------------------------------------------------------------
// One number over time on the Analytics page, e.g. bookings made per
// week. One series per chart, in the theme's chart colour. Hover a bar
// (or a point on the money chart) to see its exact value; the same
// numbers are in a hidden table for screen readers.
// ---------------------------------------------------------------------
import dayjs from "dayjs";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { ChartCard, ChartDataTable } from "@/features/dashboard/ChartCard";
import type { ChartTableCell } from "@/features/dashboard/ChartCard";
import { formatMoney } from "@/lib/format";
import { formatNumber, getRegion, numberLocale } from "@/lib/region";
import type { PeriodSize, TrendRow } from "@/services/reportsService";

// The numbers a trend chart can show.
export type TrendValue = "net" | "bookings_made" | "new_customers" | "complaints_opened";

interface TrendChartProps {
  title: string;
  // What one bar counts, e.g. "Bookings" (tooltip and hidden table).
  seriesLabel: string;
  rows: TrendRow[];
  value: TrendValue;
  periodSize: PeriodSize;
  // Money is drawn as an area with money labels; counts as bars.
  isMoney?: boolean;
  // e.g. "+12% vs the 30 days before", next to the total.
  note?: string;
  className?: string;
}

// Axis label for one period: "23 Dec" (day or week start) or "Dec 26".
function formatPeriodTick(periodStart: string, periodSize: PeriodSize): string {
  if (periodSize === "month") {
    return dayjs(periodStart).format("MMM YY");
  }
  return dayjs(periodStart).format("D MMM");
}

// Tooltip and table label: "Wed 23 Dec 2026", "Week of 21 Dec 2026", "December 2026".
function formatPeriodLong(periodStart: string, periodSize: PeriodSize): string {
  if (periodSize === "month") {
    return dayjs(periodStart).format("MMMM YYYY");
  }
  if (periodSize === "week") {
    return `Week of ${dayjs(periodStart).format("D MMM YYYY")}`;
  }
  return dayjs(periodStart).format("ddd D MMM YYYY");
}

// Short money labels for the axis: "$850", "$1.2K".
function formatMoneyTick(amount: number): string {
  return amount.toLocaleString(numberLocale(), {
    style: "currency",
    currency: getRegion().currency_code,
    notation: "compact",
    maximumFractionDigits: 1,
  });
}

export function TrendChart({
  title,
  seriesLabel,
  rows,
  value,
  periodSize,
  isMoney = false,
  note,
  className,
}: TrendChartProps) {
  const chartConfig: ChartConfig = {
    amount: { label: seriesLabel, color: "var(--chart-3)" },
  };

  function showAmount(amount: number): string {
    if (isMoney) {
      return formatMoney(amount);
    }
    return formatNumber(amount);
  }

  // The chart's points, the total for the headline, and the hidden table.
  let total = 0;
  const points: { period: string; amount: number }[] = [];
  const tableRows: ChartTableCell[][] = [];
  for (const row of rows) {
    const amount = row[value];
    total = total + amount;
    points.push({ period: row.period_start, amount: amount });
    tableRows.push([formatPeriodLong(row.period_start, periodSize), showAmount(amount)]);
  }

  // Tooltip text. recharts passes values as `unknown`.
  function renderTooltipLabel(period: unknown): string {
    return formatPeriodLong(String(period), periodSize);
  }
  function renderTooltipValue(amount: unknown) {
    return (
      <div className="flex w-full items-center justify-between gap-4">
        <span className="text-muted-foreground">{seriesLabel}</span>
        <span className="font-mono font-medium text-foreground tabular-nums">
          {showAmount(Number(amount))}
        </span>
      </div>
    );
  }

  const xAxis = (
    <XAxis
      dataKey="period"
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      minTickGap={24}
      tickFormatter={(period: string) => formatPeriodTick(period, periodSize)}
    />
  );
  const tooltip = (
    <ChartTooltip
      cursor={true}
      content={
        <ChartTooltipContent
          indicator="line"
          labelFormatter={renderTooltipLabel}
          formatter={renderTooltipValue}
        />
      }
    />
  );

  let chart = (
    <BarChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
      <CartesianGrid vertical={false} />
      {xAxis}
      <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
      {tooltip}
      <Bar dataKey="amount" fill="var(--color-amount)" radius={[4, 4, 0, 0]} maxBarSize={28} />
    </BarChart>
  );
  if (isMoney) {
    chart = (
      <AreaChart data={points} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        {xAxis}
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={formatMoneyTick} />
        {tooltip}
        <Area
          dataKey="amount"
          type="monotone"
          stroke="var(--color-amount)"
          strokeWidth={2}
          fill="var(--color-amount)"
          fillOpacity={0.15}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    );
  }

  return (
    <ChartCard title={title} headline={showAmount(total)} note={note} className={className}>
      <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
        {chart}
      </ChartContainer>
      <ChartDataTable caption={title} headers={["Period", seriesLabel]} rows={tableRows} />
    </ChartCard>
  );
}
