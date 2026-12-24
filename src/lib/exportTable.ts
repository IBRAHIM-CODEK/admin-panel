// ---------------------------------------------------------------------
// Download a table as a CSV file or an Excel (.xlsx) file.
//
// 1. Describe the columns once:
//      const columns: ExportColumn<BranchRow>[] = [
//        { header: "Branch", value: (row) => row.branch_name },
//        { header: "Net", value: (row) => row.net, kind: "money" },
//      ];
// 2. Turn rows into a sheet:   const sheet = buildSheet("By branch", columns, rows);
// 3. Download it:              downloadCsv("flux-branches.csv", sheet);
//                              await downloadExcel("flux-report.xlsx", [sheet, otherSheet]);
// ---------------------------------------------------------------------

// How a column is shown in Excel. CSV files are plain text either way.
export type ExportKind = "text" | "number" | "money" | "percent";

// One cell: text, a number, or null for an empty cell.
export type ExportCell = string | number | null;

export interface ExportColumn<Row> {
  header: string;
  value: (row: Row) => ExportCell;
  // Leave out for text.
  kind?: ExportKind;
}

// A table ready to download. Any kind of row can become one, so one
// Excel file can hold several different tables (one per sheet).
export interface ExportSheet {
  // The tab name in Excel (31 characters at most).
  name: string;
  headers: string[];
  kinds: ExportKind[];
  rows: ExportCell[][];
}

export function buildSheet<Row>(
  name: string,
  columns: ExportColumn<Row>[],
  rows: Row[],
): ExportSheet {
  const headers: string[] = [];
  const kinds: ExportKind[] = [];
  for (const column of columns) {
    headers.push(column.header);
    kinds.push(column.kind ?? "text");
  }

  const cells: ExportCell[][] = [];
  for (const row of rows) {
    const line: ExportCell[] = [];
    for (const column of columns) {
      line.push(column.value(row));
    }
    cells.push(line);
  }

  return { name: name.slice(0, 31), headers: headers, kinds: kinds, rows: cells };
}

// ----- CSV -----

// Text starting with = + - @ (or a tab or return) is run as a formula
// when the file is opened in Excel or Google Sheets. A customer could
// type "=HYPERLINK(...)" as their name, so such text gets a ' in front,
// which makes the spreadsheet show it as plain text. Numbers are safe.
function makeSafeText(text: string): string {
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

// One CSV cell: quoted when it holds a comma, a quote or a new line.
function toCsvCell(cell: ExportCell): string {
  if (cell === null) {
    return "";
  }
  if (typeof cell === "number") {
    return String(cell);
  }
  const text = makeSafeText(cell);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function downloadCsv(fileName: string, sheet: ExportSheet) {
  const lines: string[] = [sheet.headers.map(toCsvCell).join(",")];
  for (const row of sheet.rows) {
    lines.push(row.map(toCsvCell).join(","));
  }
  // "\uFEFF" at the start tells Excel the file is UTF-8, so names like
  // "Zoë" don't turn into odd characters.
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  saveBlob(fileName, blob);
}

// ----- Excel -----

// Excel number formats for each kind of column.
const EXCEL_FORMATS: Record<ExportKind, string | undefined> = {
  text: undefined,
  number: "#,##0",
  money: "#,##0.00",
  // Our percents are already 0-100, e.g. 45.3.
  percent: "0.0",
};

export async function downloadExcel(fileName: string, sheets: ExportSheet[]) {
  // The Excel writer is only downloaded the first time someone asks
  // for an Excel file, so the rest of the panel stays quick to load.
  const { default: writeExcelFile } = await import("write-excel-file/browser");

  const excelSheets = sheets.map((sheet) => {
    const headerRow = sheet.headers.map((header) => ({
      value: header,
      fontWeight: "bold" as const,
    }));
    const dataRows = sheet.rows.map((row) =>
      row.map((cell, index) => {
        if (cell === null) {
          return null;
        }
        if (typeof cell === "number") {
          return { value: cell, type: Number, format: EXCEL_FORMATS[sheet.kinds[index]] };
        }
        // Text cells are always text in Excel, never formulas.
        return { value: cell, type: String };
      }),
    );
    return {
      sheet: sheet.name,
      data: [headerRow, ...dataRows],
      // Keep the header row in view while scrolling.
      stickyRowsCount: 1,
      columns: sheet.headers.map((header) => ({ width: Math.max(12, header.length + 4) })),
    };
  });

  await writeExcelFile(excelSheets).toFile(fileName);
}

// ----- Either -----

export type DownloadFormat = "csv" | "xlsx";

// Save one table in the picked format. baseFileName has no extension.
export async function saveSheet(format: DownloadFormat, baseFileName: string, sheet: ExportSheet) {
  if (format === "csv") {
    downloadCsv(`${baseFileName}.csv`, sheet);
  } else {
    await downloadExcel(`${baseFileName}.xlsx`, [sheet]);
  }
}

// ----- Saving -----

// Make the browser save a file: a hidden link to the data, clicked once.
function saveBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before freeing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
