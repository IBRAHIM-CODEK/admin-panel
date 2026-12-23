// ---------------------------------------------------------------------
// Bar chart: how many complaints were opened each day for the last 30
// days. Hover a bar to see that day's number.
// ---------------------------------------------------------------------
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { DailyTotal } from "@/services/dashboardChartsService";
import { DailyTotalsCard, formatDayTick, formatDayTooltipLabel } from "./DailyTotalsCard";

interface ComplaintsChartProps {
  days: DailyTotal[];
  className?: string;
}

export function ComplaintsChart({ days, className }: ComplaintsChartProps) {
  return (
    <DailyTotalsCard
      title="Complaints opened"
      seriesLabel="Complaints"
      tableCaption="Complaints opened per day, last 30 days"
      days={days}
      className={className}
    >
      <BarChart data={days} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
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
          content={<ChartTooltipContent labelFormatter={formatDayTooltipLabel} />}
        />
        <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </DailyTotalsCard>
  );
}
