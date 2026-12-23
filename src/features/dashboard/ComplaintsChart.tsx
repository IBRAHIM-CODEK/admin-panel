// ---------------------------------------------------------------------
// Stacked bar chart: complaints opened each day for the last 30 days,
// split into complaints about cars and complaints about drivers.
// ---------------------------------------------------------------------
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatDay } from "@/lib/format";
import type { DailyComplaints } from "@/services/dashboardChartsService";
import { ChartCard, ChartDataTable } from "./ChartCard";

// Two series. Cars use the theme's chart colour; drivers use orange,
// which stays easy to tell apart, also for colour-blind readers.
const chartConfig: ChartConfig = {
  car_total: { label: "Cars", color: "var(--chart-3)" },
  driver_total: { label: "Drivers", theme: { light: "#f47230", dark: "#e76624" } },
};

interface ComplaintsChartProps {
  days: DailyComplaints[];
  className?: string;
}

function formatTick(value: string): string {
  return formatDay(value, "short");
}

function formatTooltipLabel(value: unknown): string {
  return formatDay(String(value), "long");
}

export function ComplaintsChart({ days, className }: ComplaintsChartProps) {
  let carTotal = 0;
  let driverTotal = 0;
  const tableRows: (string | number)[][] = [];
  for (const day of days) {
    carTotal = carTotal + day.car_total;
    driverTotal = driverTotal + day.driver_total;
    tableRows.push([formatDay(day.day, "long"), day.car_total, day.driver_total]);
  }

  const note = `in the last 30 days · ${carTotal} about cars, ${driverTotal} about drivers`;

  return (
    <ChartCard
      title="Complaints opened"
      headline={String(carTotal + driverTotal)}
      note={note}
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
          <ChartLegend content={<ChartLegendContent />} />
          {/* The card-coloured outline leaves a thin gap between the two parts of a bar */}
          <Bar
            dataKey="car_total"
            stackId="complaints"
            fill="var(--color-car_total)"
            stroke="var(--card)"
            strokeWidth={2}
          />
          <Bar
            dataKey="driver_total"
            stackId="complaints"
            fill="var(--color-driver_total)"
            stroke="var(--card)"
            strokeWidth={2}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ChartContainer>
      <ChartDataTable
        caption="Complaints opened per day, last 30 days"
        headers={["Day", "About cars", "About drivers"]}
        rows={tableRows}
      />
    </ChartCard>
  );
}
