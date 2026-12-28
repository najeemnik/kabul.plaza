import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import {
  requireAdmin,
  requireCsrf,
  type AdminSessionContext,
} from "@/lib/auth";
import { hasPermission, type Permission } from "@/lib/rbac";
import {
  errorResponse,
  isJsonRequest,
  isSameOrigin,
} from "@/lib/security";

export type GuardResult =
  | { ok: true; session: AdminSessionContext }
  | { ok: false; response: NextResponse };

export interface GuardOptions {
  mutation?: boolean;
  json?: boolean;
  csrf?: boolean;
}

/**
 * Central server-side authorization guard for every admin API.
 * Hiding a button in the UI is never treated as an authorization control.
 */
export async function guardApi(
  request: NextRequest,
  permission: Permission,
  options: GuardOptions = {},
): Promise<GuardResult> {
  const mutation = options.mutation ?? false;
  const requireJson = options.json ?? mutation;
  const requireCsrfToken = options.csrf ?? mutation;

  if (mutation && !isSameOrigin(request)) {
    return { ok: false, response: errorResponse("Cross-origin request rejected", 403) };
  }
  if (requireJson && !isJsonRequest(request)) {
    return {
      ok: false,
      response: errorResponse("Content-Type must be application/json", 415),
    };
  }

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth;

  if (!hasPermission(auth.session.role, permission)) {
    await writeAuditLog({
      action: `admin.permission.${permission}`,
      outcome: "denied",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
      metadata: { role: auth.session.role },
    });
    return { ok: false, response: errorResponse("Permission denied", 403) };
  }

  if (requireCsrfToken && !requireCsrf(request, auth.session)) {
    await writeAuditLog({
      action: `admin.csrf.${permission}`,
      outcome: "denied",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
    });
    return { ok: false, response: errorResponse("Invalid CSRF token", 403) };
  }

  return { ok: true, session: auth.session };
}

export function actor(session: AdminSessionContext) {
  return {
    actorUserId: session.userId,
    actorEmail: session.email,
  };
}