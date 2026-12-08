import { and, eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import {
  getInquiry,
  getInquiryNotes,
  type InquirySource,
} from "@/lib/admin/inquiries";
import { InquiryNoteSchema, InquiryPatchSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import {
  adminUsers,
  inquiryNotes,
  landRegistrations,
  portalRequests,
  projects,
  visitAppointments,
} from "@/lib/db/schema";
import { hasPermission } from "@/lib/rbac";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

type Context = { params: Promise<{ source: string; id: string }> };

async function parseContext(context: Context) {
  const raw = await context.params;
  const parsed = z
    .object({
      source: z.enum(["land", "portal"]),
      id: z.coerce.number().int().positive(),
    })
    .safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function GET(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "inquiries:read");
  if (!guard.ok) return guard.response;
  const params = await parseContext(context);
  if (!params) return errorResponse("Invalid inquiry", 400);

  try {
    const [inquiry, notes] = await Promise.all([
      getInquiry(params.source, params.id),
      getInquiryNotes(params.source, params.id),
    ]);
    if (!inquiry) return errorResponse("Inquiry not found", 404);
    return okResponse({ inquiry, notes });
  } catch {
    return errorResponse("Unable to load inquiry", 500);
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "inquiries:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = await parseContext(context);
  if (!params) return errorResponse("Invalid inquiry", 400);

  const body = await parseJsonBody(request, 12_000);
  if (!body.ok) return body.response;
  const parsed = InquiryPatchSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  if (
    parsed.data.assignedTo !== undefined &&
    !hasPermission(guard.session.role, "inquiries:assign")
  ) {
    return errorResponse("Permission denied", 403);
  }

  try {
    const db = await getDb();
    const existing = await getInquiry(params.source, params.id);
    if (!existing) return errorResponse("Inquiry not found", 404);

    if (params.source === "portal" && parsed.data.projectId !== undefined && parsed.data.projectId !== existing.projectId) {
      const [linked] = await db.select({ id: visitAppointments.id }).from(visitAppointments).where(eq(visitAppointments.inquiryId, params.id)).limit(1);
      if (linked) return errorResponse("A visit-linked inquiry cannot change project", 409);
    }
    if (parsed.data.assignedTo) {
      const [assignee] = await db
        .select({ id: adminUsers.id })
        .from(adminUsers)
        .where(and(eq(adminUsers.id, parsed.data.assignedTo), eq(adminUsers.active, true)))
        .limit(1);
      if (!assignee) return errorResponse("Assigned staff member is not active", 400);
    }
    if (parsed.data.projectId) {
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.id, parsed.data.projectId))
        .limit(1);
      if (!project) return errorResponse("Project not found", 400);
    }

    const update = {
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.assignedTo !== undefined ? { assignedTo: parsed.data.assignedTo } : {}),
      ...(parsed.data.projectId !== undefined ? { projectId: parsed.data.projectId } : {}),
      updatedAt: new Date(),
    };

    if (params.source === "land") {
      await db
        .update(landRegistrations)
        .set(update)
        .where(eq(landRegistrations.id, params.id));
    } else {
      await db
        .update(portalRequests)
        .set({ ...update, ...(parsed.data.projectId !== undefined ? { unitId: sql`case when ${portalRequests.projectId} is distinct from ${parsed.data.projectId} then null else ${portalRequests.unitId} end` } : {}) })
        .where(eq(portalRequests.id, params.id));
    }

    await writeAuditLog({
      action: "admin.inquiry.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: `${params.source}_inquiry`,
      entityId: params.id,
      request,
      metadata: {
        statusFrom: existing.status,
        statusTo: update.status ?? existing.status,
        assignedTo: update.assignedTo === undefined ? existing.assignedTo : update.assignedTo,
      },
    });
    return okResponse({ updated: true });
  } catch {
    return errorResponse("Unable to update inquiry", 500);
  }
}

export async function POST(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "inquiries:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = await parseContext(context);
  if (!params) return errorResponse("Invalid inquiry", 400);

  const body = await parseJsonBody(request, 12_000);
  if (!body.ok) return body.response;
  const parsed = InquiryNoteSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  try {
    const existing = await getInquiry(params.source, params.id);
    if (!existing) return errorResponse("Inquiry not found", 404);
    const db = await getDb();
    const [created] = await db
      .insert(inquiryNotes)
      .values({
        sourceType: params.source as InquirySource,
        sourceId: params.id,
        note: sanitizeString(parsed.data.note),
        actorUserId: guard.session.userId,
      })
      .returning({ id: inquiryNotes.id });

    await writeAuditLog({
      action: "admin.inquiry.note",
      outcome: "success",
      ...actor(guard.session),
      entityType: `${params.source}_inquiry`,
      entityId: params.id,
      request,
    });
    return okResponse({ id: created?.id }, 201);
  } catch {
    return errorResponse("Unable to add note", 500);
  }
}