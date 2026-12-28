import { and, eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { actor, guardApi } from "@/lib/admin/guard";
import { ReorderSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";

export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "media:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 40_000);
  if (!body.ok) return body.response;
  const parsed = ReorderSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  try {
    const db = await getDb();
    const ids = [...new Set(parsed.data.items.map((item) => item.id))];
    const owned = await db
      .select({ id: media.id })
      .from(media)
      .where(
        parsed.data.projectId
          ? and(inArray(media.id, ids), eq(media.projectId, parsed.data.projectId))
          : inArray(media.id, ids),
      );
    if (owned.length !== ids.length) {
      return errorResponse("One or more media items do not belong to this project", 400);
    }
    await db.transaction(async (tx) => {
      for (const item of parsed.data.items) {
        await tx
          .update(media)
          .set({
            sortOrder: item.sortOrder,
            projectId: parsed.data.projectId ?? undefined,
            updatedAt: new Date(),
          })
          .where(eq(media.id, item.id));
      }
    });
    await writeAuditLog({
      action: "admin.media.reorder",
      outcome: "success",
      ...actor(guard.session),
      entityType: "project",
      entityId: parsed.data.projectId ?? null,
      request,
      metadata: { count: parsed.data.items.length },
    });
    return okResponse({ updated: true });
  } catch {
    return errorResponse("Unable to reorder media", 500);
  }
}