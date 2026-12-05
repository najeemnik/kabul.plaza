import { desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { pricingPolicyEvents, projectPricingPolicies, projects } from "@/lib/db/schema";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";
const schema = z.object({ projectId: z.number().int().positive(), referenceFloor: z.number().int().min(-10).max(200), incrementBps: z.number().int().min(0).max(10000), incrementsPerFloor: z.number().int().min(1).max(10) }).strict();
export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "projects:read"); if (!guard.ok) return guard.response;
  const id = z.coerce.number().int().positive().safeParse(request.nextUrl.searchParams.get("projectId")); if (!id.success) return errorResponse("Invalid project", 400);
  try { const db = await getDb(); const [policy] = await db.select().from(projectPricingPolicies).where(eq(projectPricingPolicies.projectId, id.data)); const history = await db.select().from(pricingPolicyEvents).where(eq(pricingPolicyEvents.projectId, id.data)).orderBy(desc(pricingPolicyEvents.id)).limit(100); return okResponse({ policy: policy ?? null, history }); } catch { return errorResponse("Unable to load pricing policy", 500); }
}
export async function PUT(request: NextRequest) {
  const guard = await guardApi(request, "projects:write", { mutation: true }); if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 5000); if (!body.ok) return body.response;
  const input = schema.safeParse(body.data); if (!input.success) return errorResponse("Validation failed", 400);
  try {
    const db = await getDb(); const value = input.data;
    const saved = await db.transaction(async tx => {
      const [project] = await tx.select().from(projects).where(eq(projects.id, value.projectId)).for("update");
      if (!project || project.archivedAt) return false;
      const [previous] = await tx.select().from(projectPricingPolicies).where(eq(projectPricingPolicies.projectId, value.projectId));
      const update = { referenceFloor: value.referenceFloor, incrementBps: value.incrementBps, incrementsPerFloor: value.incrementsPerFloor, updatedBy: guard.session.userId, updatedAt: new Date() };
      await tx.insert(projectPricingPolicies).values({ projectId: value.projectId, ...update }).onConflictDoUpdate({ target: projectPricingPolicies.projectId, set: update });
      await tx.insert(pricingPolicyEvents).values({ projectId: value.projectId, actorId: guard.session.userId, previous: previous ? { referenceFloor: previous.referenceFloor, incrementBps: previous.incrementBps, incrementsPerFloor: previous.incrementsPerFloor } : null, next: { referenceFloor: value.referenceFloor, incrementBps: value.incrementBps, incrementsPerFloor: value.incrementsPerFloor, basePricePerSqm: project.pricePerSqm } });
      return true;
    });
    return saved ? okResponse({ saved: true }) : errorResponse("Project not found", 404);
  } catch { return errorResponse("Unable to save pricing policy", 500); }
}
