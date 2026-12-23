// ---------------------------------------------------------------------
// Line chart: how many new users joined each day for the last 30 days.
// Hover anywhere on the chart to see that day's number.
// ---------------------------------------------------------------------
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatDay } from "@/lib/format";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { ChartCard, ChartDataTable } from "./ChartCard";

// One series, in the theme's chart colour.
const chartConfig: ChartConfig = {
  total: { label: "New users", color: "var(--chart-3)" },
};

interface SignupsChartProps {
  days: DailyTotal[];
  className?: string;
}

// Axis labels: "23 Dec".
function formatTick(value: string): string {
  return formatDay(value, "short");
}

// Tooltip heading: "Wed 23 Dec 2026".
function formatTooltipLabel(value: unknown): string {
  return formatDay(String(value), "long");
}

export function SignupsChart({ days, className }: SignupsChartProps) {
  // Add up the 30 days for the headline number.
  let totalUsers = 0;
  const tableRows: (string | number)[][] = [];
  for (const day of days) {
    totalUsers = totalUsers + day.total;
    tableRows.push([formatDay(day.day, "long"), day.total]);
  }

  return (
    <ChartCard
      title="New users"
      headline={String(totalUsers)}
      note="in the last 30 days"
      className={className}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
        <AreaChart data={days} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={32}
            tickFormatter={formatTick}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
            width={28}
          />
          <ChartTooltip
            cursor={true}
            content={<ChartTooltipContent indicator="line" labelFormatter={formatTooltipLabel} />}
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
      </ChartContainer>
      <ChartDataTable
        caption="New users per day, last 30 days"
        headers={["Day", "New users"]}
        rows={tableRows}
      />
    </ChartCard>
  );
}
