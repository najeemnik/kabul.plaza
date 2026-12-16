import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import {
  clearAdminSessionCookie,
  deleteAllAdminSessions,
  hashPassword,
  requireAdmin,
  requireCsrf,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import {
  errorResponse,
  isJsonRequest,
  isSameOrigin,
  okResponse,
  parseJsonBody,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security";

const PasswordSchema = z
  .string()
  .min(12)
  .max(128)
  .regex(/[A-Za-z]/, "Password must include a letter")
  .regex(/[0-9]/, "Password must include a number")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Password must be at most 72 UTF-8 bytes");

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: PasswordSchema,
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);
  if (!isJsonRequest(request)) {
    return errorResponse("Content-Type must be application/json", 415);
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4_000) return errorResponse("Payload too large", 413);

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  if (!requireCsrf(request, auth.session)) {
    return errorResponse("Invalid CSRF token", 403);
  }

  const limit = await rateLimit(`admin-password:${auth.session.userId}`, {
    max: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.ok) return rateLimitResponse(limit);

  const body = await parseJsonBody(request, 4_000);
  if (!body.ok) return body.response;

  const parsed = ChangePasswordSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Password does not meet policy", 400);

  try {
    const db = await getDb();
    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, auth.session.userId))
      .limit(1);

    if (!user) return errorResponse("Authentication required", 401);

    const valid = await verifyPassword(
      parsed.data.currentPassword,
      user.passwordHash,
    );
    if (!valid) {
      await writeAuditLog({
        action: "admin.password_change",
        outcome: "failure",
        actorUserId: user.id,
        actorEmail: user.email,
        request,
        metadata: { reason: "invalid_current_password" },
      });
      return errorResponse("Current password is incorrect", 400);
    }

    const samePassword = await verifyPassword(
      parsed.data.newPassword,
      user.passwordHash,
    );
    if (samePassword) {
      return errorResponse("New password must be different", 400);
    }

    await db
      .update(adminUsers)
      .set({
        passwordHash: await hashPassword(parsed.data.newPassword),
        passwordChangedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(adminUsers.id, user.id));

    await deleteAllAdminSessions(user.id);

    await writeAuditLog({
      action: "admin.password_change",
      outcome: "success",
      actorUserId: user.id,
      actorEmail: user.email,
      request,
    });

    const response = okResponse({ changed: true, signedOut: true });
    clearAdminSessionCookie(response);
    return response;
  } catch {
    return errorResponse("Unable to change password at this time", 500);
  }
}