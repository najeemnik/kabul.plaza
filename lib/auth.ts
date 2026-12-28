import { compare, hash } from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "./db";
import { adminSessions, adminUsers } from "./db/schema";
import {
  clientIp,
  errorResponse,
  hashIdentifier,
  sanitizeString,
  tokensEqual,
} from "./security";
import {
  getSessionIdleMinutes,
  getSessionTtlSeconds,
  isProduction,
} from "./server-env";

const BCRYPT_COST = 12;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const SESSION_COOKIE_PRODUCTION = "__Host-kp_admin_session";
const SESSION_COOKIE_DEVELOPMENT = "kp_admin_session";

export interface AdminSessionContext {
  sessionId: number;
  userId: number;
  email: string;
  name: string;
  role: string;
  csrfTokenHash: string;
  expiresAt: Date;
}

export type AdminAuthResult =
  | { ok: true; session: AdminSessionContext }
  | { ok: false; response: NextResponse };

let dummyHashPromise: Promise<string> | null = null;

export function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_COST);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  try {
    return await compare(password, passwordHash);
  } catch {
    return false;
  }
}

export function dummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash(randomBytes(32).toString("hex"), BCRYPT_COST);
  }
  return dummyHashPromise;
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function tokenDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function getSessionCookieName(): string {
  return isProduction() ? SESSION_COOKIE_PRODUCTION : SESSION_COOKIE_DEVELOPMENT;
}

export async function createAdminSession(
  userId: number,
  request: NextRequest,
): Promise<{ token: string; csrfToken: string; expiresAt: Date }> {
  const token = generateOpaqueToken();
  const csrfToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + getSessionTtlSeconds() * 1000);
  const db = await getDb();

  await db.insert(adminSessions).values({
    tokenHash: tokenDigest(token),
    userId,
    csrfTokenHash: tokenDigest(csrfToken),
    expiresAt,
    ipHash: hashIdentifier(clientIp(request)),
    userAgent: sanitizeString(request.headers.get("user-agent") || "").slice(0, 256),
  });

  return { token, csrfToken, expiresAt };
}

export function setAdminSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
): void {
  response.cookies.set({
    name: getSessionCookieName(),
    value: token,
    httpOnly: true,
    secure: isProduction(),
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
    maxAge: getSessionTtlSeconds(),
    priority: "high",
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: getSessionCookieName(),
    value: "",
    httpOnly: true,
    secure: isProduction(),
    sameSite: "strict",
    path: "/",
    expires: new Date(0),
    maxAge: 0,
    priority: "high",
  });
}

async function findSession(token: string): Promise<AdminSessionContext | null> {
  if (!token || token.length > 512) return null;

  const db = await getDb();
  const rows = await db
    .select({
      sessionId: adminSessions.id,
      userId: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      active: adminUsers.active,
      csrfTokenHash: adminSessions.csrfTokenHash,
      expiresAt: adminSessions.expiresAt,
      lastSeenAt: adminSessions.lastSeenAt,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(
      and(
        eq(adminSessions.tokenHash, tokenDigest(token)),
        gt(adminSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row || !row.active) return null;

  const idleMs = getSessionIdleMinutes() * 60 * 1000;
  if (Date.now() - row.lastSeenAt.getTime() > idleMs) {
    await db.delete(adminSessions).where(eq(adminSessions.id, row.sessionId));
    return null;
  }

  if (Date.now() - row.lastSeenAt.getTime() > 60_000) {
    await db
      .update(adminSessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(adminSessions.id, row.sessionId));
  }

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    email: row.email,
    name: row.name,
    role: row.role,
    csrfTokenHash: row.csrfTokenHash,
    expiresAt: row.expiresAt,
  };
}

export async function getAdminSession(
  request: NextRequest,
): Promise<AdminSessionContext | null> {
  const token = request.cookies.get(getSessionCookieName())?.value;
  return token ? findSession(token) : null;
}

/** Server Component/Route helper. Performs the same checks as the API guard. */
export async function getServerAdminSession(): Promise<AdminSessionContext | null> {
  // The guard is used by layouts and pages that Next may render independently.
  // Defer the session lookup before the error handler so prerender control-flow
  // is not swallowed as an authentication failure.
  await connection();
  try {
    const token = (await cookies()).get(getSessionCookieName())?.value;
    return token ? await findSession(token) : null;
  } catch {
    return null;
  }
}

export async function requireAdmin(request: NextRequest): Promise<AdminAuthResult> {
  try {
    const session = await getAdminSession(request);
    if (!session) {
      return {
        ok: false,
        response: errorResponse("Authentication required", 401),
      };
    }
    return { ok: true, session };
  } catch {
    return {
      ok: false,
      response: errorResponse("Service temporarily unavailable", 503),
    };
  }
}

export function requireCsrf(
  request: NextRequest,
  session: AdminSessionContext,
): boolean {
  const token = request.headers.get("x-csrf-token");
  if (!token || token.length > 512) return false;
  return tokensEqual(tokenDigest(token), session.csrfTokenHash);
}

export async function rotateCsrfToken(sessionId: number): Promise<string> {
  const csrfToken = generateOpaqueToken();
  const db = await getDb();
  await db
    .update(adminSessions)
    .set({ csrfTokenHash: tokenDigest(csrfToken) })
    .where(eq(adminSessions.id, sessionId));
  return csrfToken;
}

export async function deleteAdminSession(sessionId: number): Promise<void> {
  const db = await getDb();
  await db.delete(adminSessions).where(eq(adminSessions.id, sessionId));
}

export async function deleteAllAdminSessions(userId: number): Promise<void> {
  const db = await getDb();
  await db.delete(adminSessions).where(eq(adminSessions.userId, userId));
}

export async function registerFailedLogin(userId: number): Promise<void> {
  const db = await getDb();
  const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
  await db.update(adminUsers).set({
    failedLoginAttempts: sql`case when ${adminUsers.lockedUntil} > now() then ${adminUsers.failedLoginAttempts} when ${adminUsers.failedLoginAttempts} + 1 >= ${MAX_FAILED_LOGINS} then 0 else ${adminUsers.failedLoginAttempts} + 1 end`,
    lockedUntil: sql`case when ${adminUsers.lockedUntil} > now() then ${adminUsers.lockedUntil} when ${adminUsers.failedLoginAttempts} + 1 >= ${MAX_FAILED_LOGINS} then ${lockedUntil} else null end`,
    updatedAt: new Date(),
  }).where(eq(adminUsers.id, userId));
}

export async function resetLoginFailures(userId: number): Promise<void> {
  const db = await getDb();
  await db
    .update(adminUsers)
    .set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(adminUsers.id, userId));
}

export { LOCK_MINUTES, MAX_FAILED_LOGINS };