// ---------------------------------------------------------------------
// Bar chart: how many complaints were opened each day for the last 30
// days. Hover a bar to see that day's number.
// ---------------------------------------------------------------------
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatDay } from "@/lib/format";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { ChartCard, ChartDataTable } from "./ChartCard";

// One series, in the theme's chart colour.
const chartConfig: ChartConfig = {
  total: { label: "Complaints", color: "var(--chart-3)" },
};

interface ComplaintsChartProps {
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

export function ComplaintsChart({ days, className }: ComplaintsChartProps) {
  // Add up the 30 days for the headline number.
  let totalComplaints = 0;
  const tableRows: (string | number)[][] = [];
  for (const day of days) {
    totalComplaints = totalComplaints + day.total;
    tableRows.push([formatDay(day.day, "long"), day.total]);
  }

  return (
    <ChartCard
      title="Complaints opened"
      headline={String(totalComplaints)}
      note="in the last 30 days"
      className={className}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
        <BarChart data={days} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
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
            content={<ChartTooltipContent labelFormatter={formatTooltipLabel} />}
          />
          <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartContainer>
      <ChartDataTable
        caption="Complaints opened per day, last 30 days"
        headers={["Day", "Complaints"]}
        rows={tableRows}
      />
    </ChartCard>
  );
}
