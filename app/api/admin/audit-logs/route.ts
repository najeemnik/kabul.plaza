import { desc } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { errorResponse, okResponse } from "@/lib/security";

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(request: NextRequest) {
  const auth = await guardApi(request, "audit:read");
  if (!auth.ok) return auth.response;

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid query", 400);

  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: auditLogs.id,
        actorUserId: auditLogs.actorUserId,
        actorEmail: auditLogs.actorEmail,
        action: auditLogs.action,
        outcome: auditLogs.outcome,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(parsed.data.limit);

    await writeAuditLog({
      action: "admin.audit_logs.read",
      outcome: "success",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
      metadata: { limit: parsed.data.limit },
    });

    return okResponse({ events: rows });
  } catch {
    return errorResponse("Unable to load audit logs", 500);
  }
}