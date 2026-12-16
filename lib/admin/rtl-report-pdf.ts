import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import type { ReportResult } from "./reports";
import { reportLabel } from "./report-labels";
import { formatCurrencyAmount } from "@/lib/settings-config";

// Pango (via sharp/libvips) performs Unicode bidi and Arabic/Pashto shaping.
// Text is embedded as high-resolution transparent images because PDFKit's
// text renderer reverses digits and words in RTL strings. Consequently this
// PDF is visual, not selectable/searchable; the Excel export retains text.
const FONT = path.join(process.cwd(), "assets/fonts/Vazirmatn.ttf");
const SCALE = 3;
type Locale = "fa" | "ps";
type Rendered = { data: Buffer; width: number; height: number };
const escapeMarkup = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

async function textImage(text: string, width: number, fontSize: number, color: string, bold = false): Promise<Rendered> {
  const safe = escapeMarkup(text || "—");
  const { data, info } = await sharp({ text: {
    text: `<span foreground="${color}"${bold ? ' weight="bold"' : ""}>${safe}</span>`,
    font: `Vazirmatn ${Math.round(fontSize * SCALE)}`,
    fontfile: FONT,
    width: Math.max(1, Math.floor(width * SCALE)),
    align: "right",
    rgba: true,
    dpi: 72,
  } }).png().toBuffer({ resolveWithObject: true });
  return { data, width: info.width / SCALE, height: info.height / SCALE };
}

function renderValue(value: string | number | null, locale: Locale, money = false, currency?: ReportResult["currency"]): string {
  if (value == null) return "—";
  if (typeof value === "number") return money && currency
    ? formatCurrencyAmount(value, locale, currency)
    : new Intl.NumberFormat(locale === "fa" ? "fa-AF" : "ps-AF").format(value);
  return value;
}

export async function rtlReportToPdf(report: ReportResult, locale: Locale): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 28, bufferPages: true,
    info: { Title: `کابل پلازا — ${report.title}`, Author: "Kabul Plaza" } });
  const chunks: Buffer[] = [];
  const output = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const left = doc.page.margins.left;
  const usable = doc.page.width - left - doc.page.margins.right;
  const bottom = doc.page.height - doc.page.margins.bottom - 20;
  const total = report.columns.reduce((sum, column) => sum + (column.width ?? 18), 0);
  const widths = report.columns.map((column) => ((column.width ?? 18) / total) * usable);
  const xPositions: number[] = [];
  let x = left + usable;
  for (const width of widths) { x -= width; xPositions.push(x); }
  const cache = new Map<string, Promise<Rendered>>();
  const render = (value: string, width: number, size: number, color: string, bold = false) => {
    const key = JSON.stringify([value, width, size, color, bold]);
    let image = cache.get(key);
    if (!image) {
      image = textImage(value, width, size, color, bold);
      if (cache.size < 600) cache.set(key, image);
    }
    return image;
  };
  const draw = (image: Rendered, x: number, y: number, width: number) => {
    doc.image(image.data, x + Math.max(0, width - image.width), y, { width: image.width, height: image.height });
  };

  try {
    let y = 28;
    const title = await render(`کابل پلازا — ${report.title}`, usable, 15, "#233342", true);
    draw(title, left, y, usable); y += title.height + 8;
    const summaryText = Object.entries(report.summary).map(([key, value]) => {
      const money = key === "amount" || key === "salePrice";
      return `${reportLabel(key, locale)}: ${renderValue(value, locale, money, report.currency)}`;
    }).join("   |   ");
    const summary = await render(summaryText, usable, 8, "#475569");
    draw(summary, left, y, usable); y += summary.height + 9;

    const headers = await Promise.all(report.columns.map((column, i) => render(column.label, widths[i] - 8, 8, "#ffffff", true)));
    const headerHeight = Math.max(22, ...headers.map((image) => image.height + 10));
    const drawHeader = () => {
      for (let i = 0; i < headers.length; i++) {
        doc.rect(xPositions[i], y, widths[i], headerHeight).fill("#2e5a50");
        draw(headers[i], xPositions[i] + 4, y + (headerHeight - headers[i].height) / 2, widths[i] - 8);
      }
      y += headerHeight;
    };
    drawHeader();
    if (report.rows.length === 0) {
      const empty = await render(locale === "fa" ? "هیچ رکوردی با فیلترهای انتخاب‌شده مطابقت ندارد." : "ستاسو له ټاکلو فلټرونو سره هېڅ ریکارډ برابر نه دی.", usable, 9, "#475569");
      draw(empty, left, y + 12, usable);
    }
    for (const [rowIndex, row] of report.rows.entries()) {
      const images = await Promise.all(report.columns.map((column, index) => {
        const raw = row[column.key] ?? null;
        const value = (column.key === "status" || column.key === "type") && typeof raw === "string" ? reportLabel(raw, locale) : raw;
        return render(renderValue(value, locale, column.key === "salePrice", report.currency), widths[index] - 8, 8, "#1e293b");
      }));
      let rowHeight = Math.max(18, ...images.map((image) => image.height + 8));
      if (y + rowHeight > bottom) { doc.addPage(); y = 28; drawHeader(); }
      // Oversized individual rows are scaled uniformly rather than clipped.
      const maxRow = bottom - y;
      const scale = Math.min(1, maxRow / rowHeight);
      rowHeight *= scale;
      if (rowIndex % 2 === 0) doc.rect(left, y, usable, rowHeight).fill("#f3f6f5");
      images.forEach((image, i) => {
        const w = image.width * scale, h = image.height * scale;
        doc.image(image.data, xPositions[i] + widths[i] - 4 - w, y + 4 * scale, { width: w, height: h });
        doc.moveTo(xPositions[i], y + rowHeight).lineTo(xPositions[i] + widths[i], y + rowHeight).strokeColor("#e6e4dd").lineWidth(0.4).stroke();
      });
      y += rowHeight;
    }
    const range = doc.bufferedPageRange();
    for (let page = range.start; page < range.start + range.count; page++) {
      doc.switchToPage(page);
      doc.fontSize(7).fillColor("#64748b").text(`${page + 1} / ${range.count}`, left, doc.page.height - doc.page.margins.bottom - 10, { width: usable, align: "center", lineBreak: false });
    }
    doc.end();
    return await output;
  } catch (error) {
    doc.end();
    await output.catch(() => undefined);
    throw error;
  }
}
