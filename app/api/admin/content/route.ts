import { and, asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { actor, guardApi } from "@/lib/admin/guard";
import {
  CONTENT_KEYS,
  ContentInputSchema,
  ContentSchemas,
} from "@/lib/admin/validators";
import { hasPermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { siteContent } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

function cleanValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (typeof value === "string") return sanitizeString(value);
  if (Array.isArray(value)) return value.map((entry) => cleanValue(entry, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, cleanValue(entry, depth + 1)]),
    );
  }
  return value;
}

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "content:read");
  if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const rows = await db
      .select()
      .from(siteContent)
      .orderBy(asc(siteContent.key), asc(siteContent.locale));
    return okResponse({ content: rows, keys: CONTENT_KEYS });
  } catch {
    return errorResponse("Unable to load content", 500);
  }
}

export async function PUT(request: NextRequest) {
  const guard = await guardApi(request, "content:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 120_000);
  if (!body.ok) return body.response;
  const parsed = ContentInputSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  const schema = ContentSchemas[parsed.data.key];
  const value = schema.safeParse(parsed.data.value);
  if (!value.success) {
    return errorResponse("Content validation failed", 400, {
      fields: value.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (parsed.data.published && !hasPermission(guard.session.role, "content:publish")) {
    return errorResponse("Publishing permission required", 403);
  }

  const clean = cleanValue(value.data);
  try {
    const db = await getDb();
    await db
      .insert(siteContent)
      .values({
        key: parsed.data.key,
        locale: parsed.data.locale,
        value: clean,
        published: parsed.data.published,
        updatedBy: guard.session.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [siteContent.key, siteContent.locale],
        set: {
          value: clean,
          published: parsed.data.published,
          updatedBy: guard.session.userId,
          updatedAt: new Date(),
        },
      });

    await writeAuditLog({
      action: "admin.content.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "content",
      entityId: `${parsed.data.key}:${parsed.data.locale}`,
      request,
      metadata: { key: parsed.data.key, locale: parsed.data.locale, published: parsed.data.published },
    });
    return okResponse({ saved: true });
  } catch {
    return errorResponse("Unable to save content", 500);
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await guardApi(request, "content:publish", { mutation: true });
  if (!guard.ok) return guard.response;
  const key = request.nextUrl.searchParams.get("key");
  const locale = request.nextUrl.searchParams.get("locale");
  if (!key || !locale || !CONTENT_KEYS.includes(key as (typeof CONTENT_KEYS)[number])) {
    return errorResponse("Invalid content key", 400);
  }
  try {
    const db = await getDb();
    await db
      .update(siteContent)
      .set({ published: false, updatedBy: guard.session.userId, updatedAt: new Date() })
      .where(and(eq(siteContent.key, key), eq(siteContent.locale, locale)));
    await writeAuditLog({
      action: "admin.content.unpublish",
      outcome: "success",
      ...actor(guard.session),
      entityType: "content",
      entityId: `${key}:${locale}`,
      request,
    });
    return okResponse({ unpublished: true });
  } catch {
    return errorResponse("Unable to update content", 500);
  }
}