// ---------------------------------------------------------------------
// Money and tax for the period, laid out like a simple statement:
// what came in, what went back out, and the tax on invoices.
// ---------------------------------------------------------------------
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { InfoCard } from "@/components/shared/InfoCard";
import { saveSheet } from "@/lib/exportTable";
import type { DownloadFormat } from "@/lib/exportTable";
import { formatMoney } from "@/lib/format";
import type { FinanceSummary } from "@/services/reportsService";
import { DownloadButtons } from "./DownloadButtons";
import { buildStatementLines, statementSheet } from "./reportSheets";
import type { StatementLine } from "./reportSheets";
import { taxName } from "@/lib/region";

function showAmount(line: StatementLine): string {
  if (line.isCount) {
    return String(line.amount);
  }
  return formatMoney(line.amount);
}

interface FinanceSummaryCardProps {
  summary: FinanceSummary;
  fileName: string;
}

export function FinanceSummaryCard({ summary, fileName }: FinanceSummaryCardProps) {
  async function handleDownload(format: DownloadFormat) {
    await saveSheet(format, fileName, statementSheet(summary));
  }

  return (
    <InfoCard
      title={`Money and ${taxName()}`}
      actions={<DownloadButtons what="the money and tax statement" onDownload={handleDownload} />}
    >
      <Table>
        <TableBody>
          {buildStatementLines(summary).map((line) => {
            let labelClass = "whitespace-normal";
            let amountClass = "text-right text-muted-foreground tabular-nums";
            if (line.isPart) {
              labelClass = "whitespace-normal pl-8 text-muted-foreground";
            }
            if (line.isTotal) {
              labelClass = "whitespace-normal font-medium";
              amountClass = "text-right font-medium tabular-nums";
            }
            return (
              <TableRow key={line.label}>
                <TableCell className={labelClass}>
                  {line.label}
                  {line.hint && (
                    <div className="text-xs font-normal text-muted-foreground">{line.hint}</div>
                  )}
                </TableCell>
                <TableCell className={amountClass}>{showAmount(line)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </InfoCard>
  );
}
