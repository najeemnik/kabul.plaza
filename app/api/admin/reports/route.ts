import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { reportToPdf, reportToXlsx, reportFilename } from "@/lib/admin/export";
import { guardApi, actor } from "@/lib/admin/guard";
import { buildReport, ReportQuerySchema } from "@/lib/admin/reports";
import { hasPermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";
import { errorResponse, noStoreHeaders, okResponse } from "@/lib/security";

const QuerySchema = ReportQuerySchema.extend({
  format: z.enum(["json", "xlsx", "pdf"]).default("json"),
});

export async function GET(request: NextRequest) {
  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid report filters", 400);

  const guard = await guardApi(
    request,
    parsed.data.format === "json" ? "reports:view" : "reports:export",
  );
  if (!guard.ok) return guard.response;
  if ((parsed.data.type === "sales" && !hasPermission(guard.session.role, "sales:read")) ||
      (parsed.data.type === "inquiries" && !hasPermission(guard.session.role, "inquiries:read"))) return errorResponse("Permission denied", 403);

  try {
    const { format, ...query } = parsed.data;
    if (query.from && query.to && query.from > query.to) {
      return errorResponse("The start date must precede the end date", 400);
    }
    const report = await buildReport(query);

    if (format === "json") {
      return okResponse({ report, generatedAt: new Date().toISOString() });
    }

    const filename = reportFilename(query.type, format);
    const body =
      format === "xlsx" ? await reportToXlsx(report, query.locale) : await reportToPdf(report, query.locale);

    await writeAuditLog({
      action: `admin.report.export.${format}`,
      outcome: "success",
      ...actor(guard.session),
      entityType: "report",
      entityId: query.type,
      request,
      metadata: {
        type: query.type,
        from: query.from ?? null,
        to: query.to ?? null,
        projectId: query.projectId ?? null,
      },
    });

    return new NextResponse(new Uint8Array(body), {
      status: 200,
      headers: {
        ...noStoreHeaders,
        "Content-Type":
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(body.byteLength),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "MIXED_SALES_CURRENCIES") return errorResponse("Sales report contains different currencies; narrow the filters before totaling", 409);
    console.error("admin.report.export_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return errorResponse("Unable to generate report", 500);
  }
}