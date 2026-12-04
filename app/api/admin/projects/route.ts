import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi, actor } from "@/lib/admin/guard";
import { projectValues } from "@/lib/admin/project-utils";
import { ProjectInputSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";

const QuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(["active", "presale", "completed", "soon"]).optional(),
  published: z.enum(["true", "false"]).optional(),
  archived: z.enum(["true", "false"]).optional(),
});

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "projects:read");
  if (!guard.ok) return guard.response;

  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid filters", 400);

  try {
    const db = await getDb();
    const conditions = [];
    if (parsed.data.q) {
      const q = `%${parsed.data.q}%`;
      conditions.push(
        or(
          ilike(projects.code, q),
          sql`${projects.name}::text ilike ${q}`,
          sql`${projects.address}::text ilike ${q}`,
        ),
      );
    }
    if (parsed.data.status) conditions.push(eq(projects.status, parsed.data.status));
    if (parsed.data.published) {
      conditions.push(eq(projects.published, parsed.data.published === "true"));
    }
    conditions.push(
      parsed.data.archived === "true"
        ? sql`${projects.archivedAt} is not null`
        : isNull(projects.archivedAt),
    );

    const rows = await db
      .select({
        project: projects,
        unitCount: sql<number>`(select count(*)::int from units u where u.project_id = ${projects.id})`,
        mediaCount: sql<number>`(select count(*)::int from media m where m.project_id = ${projects.id})`,
      })
      .from(projects)
      .where(and(...conditions))
      .orderBy(asc(projects.sortOrder), desc(projects.createdAt));

    return okResponse({
      projects: rows.map((row) => ({
        ...row.project,
        unitCount: Number(row.unitCount),
        mediaCount: Number(row.mediaCount),
      })),
    });
  } catch {
    return errorResponse("Unable to load projects", 500);
  }
}

export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "projects:write", { mutation: true });
  if (!guard.ok) return guard.response;

  const body = await parseJsonBody(request, 80_000);
  if (!body.ok) return body.response;
  const parsed = ProjectInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const db = await getDb();
    const values = projectValues(parsed.data);
    const [created] = await db
      .insert(projects)
      .values(values)
      .returning({ id: projects.id, code: projects.code });

    await writeAuditLog({
      action: "admin.project.create",
      outcome: "success",
      ...actor(guard.session),
      entityType: "project",
      entityId: created?.id ?? null,
      request,
      metadata: { code: values.code, status: values.status },
    });

    return okResponse({ id: created?.id, code: created?.code }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      return errorResponse("Project code or slug already exists", 409);
    }
    return errorResponse("Unable to create project", 500);
  }
}