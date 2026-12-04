import { desc, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { landRegistrations } from "@/lib/db/schema";
import { errorResponse, okResponse } from "@/lib/security";

const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export async function GET(request: NextRequest) {
  const auth = await guardApi(request, "inquiries:read");
  if (!auth.ok) return auth.response;

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid pagination", 400);

  const { limit, offset } = parsed.data;

  try {
    const db = await getDb();
    const [rows, totals] = await Promise.all([
      db
        .select()
        .from(landRegistrations)
        .orderBy(desc(landRegistrations.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: sql<number>`count(*)::int` }).from(landRegistrations),
    ]);

    await writeAuditLog({
      action: "admin.land_registrations.read",
      outcome: "success",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
      metadata: { limit, offset },
    });

    return okResponse({
      registrations: rows,
      pagination: { limit, offset, total: Number(totals[0]?.total ?? 0) },
    });
  } catch {
    return errorResponse("Unable to load registrations", 500);
  }
}