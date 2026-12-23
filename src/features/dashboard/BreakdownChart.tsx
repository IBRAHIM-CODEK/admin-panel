// ---------------------------------------------------------------------
// Horizontal bar chart for "how many of each", e.g. cars by status or
// open complaints by priority. Each bar has its label on the left and
// its number on the right, so it reads like a short list.
// ---------------------------------------------------------------------
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatLabel } from "@/lib/format";
import type { BreakdownTotal } from "@/services/dashboardChartsService";
import { ChartCard, ChartDataTable } from "./ChartCard";
import type { ChartTableCell } from "./ChartCard";

interface BreakdownChartProps {
  title: string;
  // What one item is called, e.g. "Cars" or "Complaints" (tooltip text).
  itemName: string;
  // Small grey text next to the total, e.g. "cars in the fleet".
  note: string;
  items: BreakdownTotal[];
  className?: string;
}

// Each bar gets 40px of height, plus a little room at the top and bottom.
const ROW_HEIGHT = 40;
const ROOM_ABOVE_AND_BELOW_BARS = 8;

export function BreakdownChart({ title, itemName, note, items, className }: BreakdownChartProps) {
  const chartConfig: ChartConfig = {
    total: { label: itemName, color: "var(--chart-3)" },
  };

  // Turn "in_use" into "In use" for the labels, and add up the total.
  let total = 0;
  const bars: { label: string; total: number }[] = [];
  const tableRows: ChartTableCell[][] = [];
  for (const item of items) {
    total = total + item.total;
    bars.push({ label: formatLabel(item.key), total: item.total });
    tableRows.push([formatLabel(item.key), item.total]);
  }

  const chartHeight = bars.length * ROW_HEIGHT + ROOM_ABOVE_AND_BELOW_BARS;

  return (
    <ChartCard title={title} headline={String(total)} note={note} className={className}>
      <ChartContainer
        config={chartConfig}
        className="aspect-auto w-full"
        style={{ height: chartHeight }}
      >
        <BarChart data={bars} layout="vertical" margin={{ top: 0, right: 32, left: 0, bottom: 0 }}>
          <XAxis type="number" dataKey="total" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={96} />
          <ChartTooltip cursor={true} content={<ChartTooltipContent hideLabel={false} />} />
          <Bar dataKey="total" fill="var(--color-total)" radius={[0, 4, 4, 0]} barSize={18}>
            <LabelList
              dataKey="total"
              position="right"
              offset={8}
              className="fill-foreground tabular-nums"
              fontSize={12}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ChartDataTable caption={title} headers={["Group", itemName]} rows={tableRows} />
    </ChartCard>
  );
}
