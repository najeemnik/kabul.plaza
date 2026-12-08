import { and, asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guardApi } from "@/lib/admin/guard";
import { UserPatchSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminSessions, adminUsers } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

class LastSuperAdminError extends Error {}

async function updateStaff(
  targetId: number,
  actorUserId: number,
  changes: z.infer<typeof UserPatchSchema>,
) {
  const db = await getDb();
  const passwordHash = changes.password ? await hashPassword(changes.password) : null;

  await db.transaction(async (tx) => {
    // Lock active super admins in a stable order before changing roles or
    // activation, preventing concurrent requests from removing the last one.
    const activeSuperAdmins = (changes.role !== undefined || changes.active !== undefined)
      ? await tx.select({ id: adminUsers.id }).from(adminUsers)
        .where(and(eq(adminUsers.role, "super_admin"), eq(adminUsers.active, true)))
        .orderBy(asc(adminUsers.id)).for("update")
      : [];
    const [target] = await tx
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, targetId))
      .for("update");
    if (!target) throw new Error("NOT_FOUND");

    const nextRole = changes.role ?? target.role;
    const nextActive = changes.active ?? target.active;
    if (targetId === actorUserId && (!nextActive || nextRole !== target.role)) {
      throw new Error("SELF_CHANGE");
    }

    if (
      target.role === "super_admin" &&
      (!nextActive || nextRole !== "super_admin")
    ) {
      if (!activeSuperAdmins.some((user) => user.id !== targetId)) throw new LastSuperAdminError();
    }

    const update: Partial<typeof adminUsers.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (changes.name !== undefined) update.name = sanitizeString(changes.name);
    if (changes.role !== undefined) update.role = changes.role;
    if (changes.active !== undefined) update.active = changes.active;
    if (passwordHash) {
      update.passwordHash = passwordHash;
      update.passwordChangedAt = new Date();
      update.failedLoginAttempts = 0;
      update.lockedUntil = null;
    }
    await tx.update(adminUsers).set(update).where(eq(adminUsers.id, targetId));
    if (passwordHash || changes.active === false || changes.role !== undefined) {
      await tx.delete(adminSessions).where(eq(adminSessions.userId, targetId));
    }
  });
}

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "users:manage", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid staff member", 400);

  const body = await parseJsonBody(request, 12_000);
  if (!body.ok) return body.response;
  const parsed = UserPatchSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);
  if (Object.keys(parsed.data).length === 0) return errorResponse("No changes supplied", 400);

  try {
    await updateStaff(params.data.id, guard.session.userId, parsed.data);
    await writeAuditLog({
      action: "admin.user.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "admin_user",
      entityId: params.data.id,
      request,
      metadata: {
        role: parsed.data.role,
        active: parsed.data.active,
        passwordReset: Boolean(parsed.data.password),
      },
    });
    return okResponse({ updated: true });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "NOT_FOUND") return errorResponse("Staff member not found", 404);
    if (code === "SELF_CHANGE") {
      return errorResponse("You cannot deactivate or change your own role", 400);
    }
    if (error instanceof LastSuperAdminError) {
      return errorResponse("At least one active Super Admin is required", 400);
    }
    return errorResponse("Unable to update staff member", 500);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardApi(request, "users:manage", { mutation: true });
  if (!guard.ok) return guard.response;
  const params = z.object({ id: z.coerce.number().int().positive() }).safeParse(await context.params);
  if (!params.success) return errorResponse("Invalid staff member", 400);

  try {
    await updateStaff(params.data.id, guard.session.userId, { active: false });
    await writeAuditLog({
      action: "admin.user.deactivate",
      outcome: "success",
      ...actor(guard.session),
      entityType: "admin_user",
      entityId: params.data.id,
      request,
    });
    return okResponse({ deactivated: true });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "NOT_FOUND") return errorResponse("Staff member not found", 404);
    if (code === "SELF_CHANGE") return errorResponse("You cannot deactivate yourself", 400);
    if (error instanceof LastSuperAdminError) {
      return errorResponse("At least one active Super Admin is required", 400);
    }
    return errorResponse("Unable to deactivate staff member", 500);
  }
}