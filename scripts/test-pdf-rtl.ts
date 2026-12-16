import assert from "node:assert/strict";
import { rtlReportToPdf } from "../lib/admin/rtl-report-pdf";
import type { ReportResult } from "../lib/admin/reports";

async function main() {
  for (const locale of ["fa", "ps"] as const) {
    const report: ReportResult = {
      type: "sales", period: "daily", title: locale === "fa" ? "گزارش فروش پروژه‌ها" : "د پروژو د پلور راپور",
      columns: [
        { key: "code", label: locale === "fa" ? "کود" : "کوډ" },
        { key: "project", label: "پروژه" },
        { key: "salePrice", label: locale === "fa" ? "مبلغ فروش" : "د پلور بیه" },
        { key: "status", label: locale === "fa" ? "وضعیت" : "حالت" },
      ],
      rows: Array.from({ length: 100 }, (_, i) => ({ code: `KP-${i}`, project: "کابل پلازا — پښتو ړ ږ ښ ڼ ۍ ې څ ځ & < >", salePrice: 123456 + i, status: "sold" })),
      groups: [], summary: { count: 100, amount: 12345600 },
      currency: { currency: "USD", currencyDisplay: "symbol", usdToAfnRate: null },
    };
    const pdf = await rtlReportToPdf(report, locale);
    const raw = pdf.toString("latin1");
    assert.equal(raw.slice(0, 4), "%PDF");
    const pages = (raw.match(/\/Type\s*\/Page\b/g) ?? []).length;
    const images = (raw.match(/\/Subtype\s*\/Image\b/g) ?? []).length;
    assert.ok(pages > 1 && pages < 10, `unexpected page count ${pages}`);
    assert.ok(images >= 400, `missing rendered text images: ${images}`);
    console.log(`${locale}: ${pages} pages, ${images} image objects, ${pdf.length} bytes`);
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
