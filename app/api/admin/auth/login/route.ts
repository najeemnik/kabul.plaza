import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import {
  createAdminSession,
  dummyPasswordHash,
  registerFailedLogin,
  resetLoginFailures,
  setAdminSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import {
  clientIp,
  errorResponse,
  isJsonRequest,
  isSameOrigin,
  okResponse,
  parseJsonBody,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security";

const LoginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);
  if (!isJsonRequest(request)) {
    return errorResponse("Content-Type must be application/json", 415);
  }

  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4_000) return errorResponse("Payload too large", 413);

  const ip = clientIp(request);
  const ipLimit = await rateLimit(`admin-login:ip:${ip}`, {
    max: 10,
    windowMs: WINDOW_MS,
  });
  if (!ipLimit.ok) return rateLimitResponse(ipLimit);

  const body = await parseJsonBody(request, 4_000);
  if (!body.ok) return body.response;

  const parsed = LoginSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Invalid login request", 400);

  const email = parsed.data.email.toLowerCase();
  const emailLimit = await rateLimit(`admin-login:email:${email}`, {
    max: 5,
    windowMs: WINDOW_MS,
  });
  if (!emailLimit.ok) return rateLimitResponse(emailLimit);

  try {
    const db = await getDb();
    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);

    if (!user || !user.active) {
      await verifyPassword(parsed.data.password, await dummyPasswordHash());
      await writeAuditLog({
        action: "admin.login",
        outcome: "failure",
        actorEmail: email,
        request,
        metadata: { reason: "invalid_credentials" },
      });
      return errorResponse("Invalid email or password", 401);
    }

    const validPassword = await verifyPassword(
      parsed.data.password,
      user.passwordHash,
    );

    if (!validPassword) {
      await registerFailedLogin(user.id, user.failedLoginAttempts);
      await writeAuditLog({
        action: "admin.login",
        outcome: "failure",
        actorUserId: user.id,
        actorEmail: user.email,
        request,
        metadata: { reason: "invalid_credentials" },
      });
      return errorResponse("Invalid email or password", 401);
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await writeAuditLog({
        action: "admin.login",
        outcome: "denied",
        actorUserId: user.id,
        actorEmail: user.email,
        request,
        metadata: { reason: "account_locked" },
      });
      return errorResponse("Too many login attempts. Try again later.", 429, {
        retryAfter: Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000),
      });
    }

    await resetLoginFailures(user.id);
    const session = await createAdminSession(user.id, request);

    await writeAuditLog({
      action: "admin.login",
      outcome: "success",
      actorUserId: user.id,
      actorEmail: user.email,
      request,
      metadata: { role: user.role },
    });

    const response = okResponse({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt.toISOString(),
    });
    setAdminSessionCookie(response, session.token, session.expiresAt);
    return response;
  } catch {
    return errorResponse("Unable to sign in at this time", 500);
  }
}