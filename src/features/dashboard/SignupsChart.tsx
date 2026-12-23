// ---------------------------------------------------------------------
// Line chart: how many new users joined each day for the last 30 days.
// Hover anywhere on the chart to see that day's number.
// ---------------------------------------------------------------------
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { DailyTotalsCard, formatDayTick, formatDayTooltipLabel } from "./DailyTotalsCard";

interface SignupsChartProps {
  days: DailyTotal[];
  className?: string;
}

export function SignupsChart({ days, className }: SignupsChartProps) {
  return (
    <DailyTotalsCard
      title="New users"
      seriesLabel="New users"
      tableCaption="New users per day, last 30 days"
      days={days}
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
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickMargin={4} width={28} />
        <ChartTooltip
          cursor={true}
          content={<ChartTooltipContent indicator="line" labelFormatter={formatDayTooltipLabel} />}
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
