// ---------------------------------------------------------------------
// Line chart: money taken each day for the last 30 days (paid payments
// minus refunds). Hover anywhere on the chart to see that day's amount.
// ---------------------------------------------------------------------
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatMoney } from "@/lib/format";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { DailyTotalsCard, formatDayTick, formatDayTooltipLabel } from "./DailyTotalsCard";

interface RevenueChartProps {
  days: DailyTotal[];
  className?: string;
}

// Axis labels: "$850", "$1.2K". Short, so they fit beside the chart.
function formatMoneyTick(amount: number): string {
  return amount.toLocaleString("en-AU", {
    style: "currency",
    currency: "AUD",
    notation: "compact",
    maximumFractionDigits: 1,
  });
}

// One line in the tooltip: "Revenue   $1,250.00".
// recharts passes the value as `unknown`, so it is turned into a number first.
function renderTooltipAmount(amount: unknown) {
  return (
    <div className="flex w-full items-center justify-between gap-4">
      <span className="text-muted-foreground">Revenue</span>
      <span className="font-mono font-medium text-foreground tabular-nums">
        {formatMoney(Number(amount))}
      </span>
    </div>
  );
}

export function RevenueChart({ days, className }: RevenueChartProps) {
  return (
    <DailyTotalsCard
      title="Revenue"
      seriesLabel="Revenue"
      tableCaption="Money taken per day, last 30 days"
      days={days}
      formatTotal={formatMoney}
      className={className}
    >
      <AreaChart data={days} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={formatDayTick}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={4}
          width={48}
          tickFormatter={formatMoneyTick}
        />
        <ChartTooltip
          cursor={true}
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={formatDayTooltipLabel}
              formatter={renderTooltipAmount}
            />
          }
        />
        <Area
          dataKey="total"
          type="monotone"
          stroke="var(--color-total)"
          strokeWidth={2}
          fill="var(--color-total)"
          fillOpacity={0.15}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </DailyTotalsCard>
  );
}
