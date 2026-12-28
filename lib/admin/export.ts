import path from "node:path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { ReportResult, ReportRow } from "./reports";
import { reportLabel } from "./report-labels";
import { rtlReportToPdf } from "./rtl-report-pdf";
import {
  formatCurrencyAmount,
  type CurrencySettings,
} from "@/lib/settings-config";

const FONT_REGULAR = path.join(process.cwd(), "assets/fonts/DejaVuSans.ttf");
const FONT_BOLD = path.join(process.cwd(), "assets/fonts/DejaVuSans-Bold.ttf");

const EMPTY = {
  en: "No records match the selected filters.",
  fa: "هیچ رکوردی با فیلترهای انتخاب‌شده مطابقت ندارد.",
  ps: "ستاسو له ټاکلو فلټرونو سره هېڅ ریکارډ برابر نه دی.",
};

function display(
  value: string | number | null,
  locale: string,
  currency?: CurrencySettings,
): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") {
    if (currency) return formatCurrencyAmount(value, locale, currency);
    try {
      return new Intl.NumberFormat(
        locale === "en" ? "en-US" : locale === "ps" ? "ps-AF" : "fa-AF",
      ).format(value);
    } catch {
      return String(value);
    }
  }
  return value;
}

function isMoneyColumn(key: string): boolean {
  return key === "salePrice" || key === "amount";
}

// Spreadsheet applications treat cells beginning with =, +, - or @ as
// formulas, including strings that originated in public inquiry forms. A
// leading apostrophe keeps the exact value visible while forcing plain text.
function spreadsheetText(value: string): string {
  return /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function spreadsheetValue(
  value: string | number | null,
): string | number | null {
  return typeof value === "string" ? spreadsheetText(value) : value;
}

export async function reportToXlsx(
  report: ReportResult,
  locale: "fa" | "en" | "ps",
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Kabul Plaza";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(report.title.slice(0, 30), {
    views: [{ rightToLeft: locale !== "en", state: "frozen", ySplit: 4 }],
  });

  sheet.columns = report.columns.map((column) => ({
    key: column.key,
    width: column.width ?? 18,
  }));

  sheet.mergeCells(1, 1, 1, Math.max(1, report.columns.length));
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `${locale === "en" ? "Kabul Plaza" : "کابل پلازا"} — ${report.title}`;
  titleCell.font = { bold: true, size: 16, color: { argb: "FF233342" } };
  titleCell.alignment = { horizontal: locale === "en" ? "left" : "right" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(2, 1, 2, Math.max(1, report.columns.length));
  const summaryCell = sheet.getCell(2, 1);
  summaryCell.value = Object.entries(report.summary)
    .map(
      ([key, value]) =>
        `${reportLabel(key, locale)}${isMoneyColumn(key) ? ` (${report.currency.currency})` : ""}: ${
          isMoneyColumn(key)
            ? formatCurrencyAmount(value, locale, report.currency)
            : display(value, locale)
        }`,
    )
    .join("   |   ");
  summaryCell.font = { size: 10, color: { argb: "FF475569" } };

  const header = sheet.getRow(4);
  report.columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.label;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E5A50" } };
    cell.alignment = {
      horizontal: locale === "en" ? "left" : "right",
      vertical: "middle",
    };
    cell.border = { bottom: { style: "thin", color: { argb: "FFC6D8D2" } } };
  });
  header.height = 24;

  if (report.rows.length === 0) {
    sheet.mergeCells(5, 1, 5, Math.max(1, report.columns.length));
    sheet.getCell(5, 1).value = EMPTY[locale];
  } else {
    for (const row of report.rows) {
      const values: Record<string, string | number | null> = {};
      for (const column of report.columns) {
        const raw = row[column.key] ?? null;
        const value = (column.key === "status" || column.key === "type") && typeof raw === "string"
          ? reportLabel(raw, locale) : raw;
        values[column.key] =
          isMoneyColumn(column.key) && typeof value === "number"
            ? formatCurrencyAmount(value, locale, report.currency)
            : spreadsheetValue(value);
      }
      const added = sheet.addRow(values);
      added.eachCell((cell) => {
        cell.alignment = {
          horizontal: locale === "en" ? "left" : "right",
          vertical: "top",
          wrapText: true,
        };
        cell.border = { bottom: { style: "hair", color: { argb: "FFE6E4DD" } } };
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function reportToPdf(
  report: ReportResult,
  locale: "fa" | "en" | "ps",
): Promise<Buffer> {
  if (locale !== "en") return rtlReportToPdf(report, locale);
  return new Promise((resolve, reject) => {
    const rtl = false;
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 28,
      bufferPages: true,
      info: { Title: `${locale === "en" ? "Kabul Plaza" : "کابل پلازا"} — ${report.title}`, Author: "Kabul Plaza" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("regular", FONT_REGULAR);
    doc.registerFont("bold", FONT_BOLD);

    const pageWidth = doc.page.width;
    const usable = pageWidth - doc.page.margins.left - doc.page.margins.right;
    const totalWidth = report.columns.reduce((sum, column) => sum + (column.width ?? 18), 0);
    const widths = report.columns.map(
      (column) => ((column.width ?? 18) / totalWidth) * usable,
    );
    const align = rtl ? "right" : "left";
    // PDFKit reverses Persian digits in RTL runs. Use Latin digits in PDFs so
    // amounts and counts remain correct until a full bidi renderer is used.
    const pdfNumbers = (text: string) => text.replace(/[۰-۹٠-٩]/g, (digit) =>
      String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit) >= 0 ? "۰۱۲۳۴۵۶۷۸۹".indexOf(digit) : "٠١٢٣٤٥٦٧٨٩".indexOf(digit)));

    const drawHeader = () => {
      doc.font("bold").fontSize(15).fillColor("#233342");
      doc.text(`${locale === "en" ? "Kabul Plaza" : "کابل پلازا"} — ${report.title}`, doc.page.margins.left, doc.y, {
        width: usable,
        align,
      });
      doc.moveDown(0.25);
      doc.font("regular").fontSize(8).fillColor("#475569");
      const summary = Object.entries(report.summary)
        .map(
          ([key, value]) =>
            `${reportLabel(key, locale)}${isMoneyColumn(key) ? ` (${report.currency.currency})` : ""}: ${
              isMoneyColumn(key)
                ? formatCurrencyAmount(value, locale, report.currency)
                : display(value, locale)
            }`,
        )
        .join("   |   ");
      doc.text(pdfNumbers(summary), { width: usable, align });
      doc.moveDown(0.5);
    };

    const drawTableHeader = (y: number) => {
      let x = rtl ? doc.page.width - doc.page.margins.right : doc.page.margins.left;
      doc.font("bold").fontSize(8).fillColor("#ffffff");
      report.columns.forEach((column, index) => {
        const width = widths[index];
        if (rtl) x -= width;
        doc.rect(x, y, width, 22).fill("#2e5a50");
        doc.fillColor("#ffffff").text(column.label, x + 4, y + 6, {
          width: width - 8,
          align,
          lineBreak: false,
        });
        if (!rtl) x += width;
      });
      return y + 22;
    };

    drawHeader();
    let y = drawTableHeader(doc.y);
    doc.font("regular").fontSize(7.5);

    if (report.rows.length === 0) {
      doc.fillColor("#475569").text(EMPTY[locale], doc.page.margins.left, y + 12, {
        width: usable,
        align: "center",
      });
    } else {
      for (const [rowIndex, row] of report.rows.entries()) {
        const values = report.columns.map((column) =>
          pdfNumbers(display(
            (column.key === "status" || column.key === "type") && typeof row[column.key] === "string"
              ? reportLabel(row[column.key] as string, locale)
              : row[column.key] ?? null,
            locale,
            isMoneyColumn(column.key) ? report.currency : undefined,
          )),
        );
        const heights = values.map((value, index) =>
          Math.min(
            70,
            Math.max(
              18,
              doc.heightOfString(value, { width: widths[index] - 8 }) + 8,
            ),
          ),
        );
        const rowHeight = Math.max(...heights);
        if (y + rowHeight > doc.page.height - doc.page.margins.bottom - 20) {
          doc.addPage();
          y = drawTableHeader(doc.page.margins.top);
        }

        let x = rtl ? doc.page.width - doc.page.margins.right : doc.page.margins.left;
        if (rowIndex % 2 === 0) {
          doc.rect(doc.page.margins.left, y, usable, rowHeight).fill("#f3f6f5");
        }
        report.columns.forEach((_column, index) => {
          const width = widths[index];
          if (rtl) x -= width;
          doc.fillColor("#1e293b").text(values[index], x + 4, y + 4, {
            width: width - 8,
            height: rowHeight - 6,
            align,
            ellipsis: true,
          });
          doc
            .moveTo(x, y + rowHeight)
            .lineTo(x + width, y + rowHeight)
            .strokeColor("#e6e4dd")
            .lineWidth(0.4)
            .stroke();
          if (!rtl) x += width;
        });
        y += rowHeight;
      }
    }

    const range = doc.bufferedPageRange();
    for (let page = range.start; page < range.start + range.count; page += 1) {
      doc.switchToPage(page);
      doc.font("regular").fontSize(7).fillColor("#64748b");
      doc.text(
        `${page + 1} / ${range.count}`,
        doc.page.margins.left,
        doc.page.height - doc.page.margins.bottom - 10,
        { width: usable, align: "center", lineBreak: false },
      );
    }
    doc.end();
  });
}

export function reportFilename(
  type: string,
  format: "xlsx" | "pdf",
  date = new Date(),
): string {
  return `kabul-plaza-${type}-${date.toISOString().slice(0, 10)}.${format}`;
}

export function rowsForTesting(report: ReportResult): ReportRow[] {
  return report.rows;
}