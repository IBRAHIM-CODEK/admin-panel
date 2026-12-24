// ---------------------------------------------------------------------
// Fleet use per branch: the average share of time each branch's cars
// were out on a rental. Shows which branch needs more cars and which
// has cars standing still.
// ---------------------------------------------------------------------
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { ChartCard, ChartDataTable } from "@/features/dashboard/ChartCard";
import type { ChartTableCell } from "@/features/dashboard/ChartCard";
import { averageUse } from "@/features/reports/reportSheets";
import type { CarUtilisationRow } from "@/services/reportsService";

interface BranchUse {
  branch: string;
  percent: number;
  cars: number;
}

// Group the cars by branch and average each group, busiest first.
function groupUseByBranch(cars: CarUtilisationRow[]): BranchUse[] {
  const carsByBranch = new Map<string, CarUtilisationRow[]>();
  for (const car of cars) {
    const branch = car.branch_name ?? "No branch";
    const list = carsByBranch.get(branch) ?? [];
    list.push(car);
    carsByBranch.set(branch, list);
  }
  const result: BranchUse[] = [];
  for (const [branch, list] of carsByBranch) {
    result.push({ branch: branch, percent: averageUse(list), cars: list.length });
  }
  result.sort((a, b) => b.percent - a.percent);
  return result;
}

const ROW_HEIGHT = 40;

export function BranchUseChart({
  cars,
  className,
}: {
  cars: CarUtilisationRow[];
  className?: string;
}) {
  const chartConfig: ChartConfig = {
    percent: { label: "Average use %", color: "var(--chart-3)" },
  };
  const branches = groupUseByBranch(cars);
  const tableRows: ChartTableCell[][] = branches.map((item) => [
    item.branch,
    `${item.percent}%`,
    item.cars,
  ]);

  return (
    <ChartCard
      title="Fleet use by branch"
      headline={`${averageUse(cars)}%`}
      note="across the whole fleet"
      className={className}
    >
      <ChartContainer
        config={chartConfig}
        className="aspect-auto w-full"
        style={{ height: branches.length * ROW_HEIGHT + 8 }}
      >
        <BarChart
          data={branches}
          layout="vertical"
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
        >
          <XAxis type="number" dataKey="percent" hide domain={[0, 100]} />
          <YAxis type="category" dataKey="branch" tickLine={false} axisLine={false} width={112} />
          <ChartTooltip cursor={true} content={<ChartTooltipContent hideLabel={false} />} />
          <Bar dataKey="percent" fill="var(--color-percent)" radius={[0, 4, 4, 0]} barSize={18}>
            <LabelList
              dataKey="percent"
              position="right"
              offset={8}
              className="fill-foreground tabular-nums"
              fontSize={12}
              formatter={(label: unknown) => `${String(label)}%`}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ChartDataTable
        caption="Fleet use by branch"
        headers={["Branch", "Average use", "Cars"]}
        rows={tableRows}
      />
    </ChartCard>
  );
}
