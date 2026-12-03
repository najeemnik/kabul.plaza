import { NextRequest } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import {
  clearAdminSessionCookie,
  deleteAdminSession,
  requireAdmin,
  requireCsrf,
} from "@/lib/auth";
import { errorResponse, isSameOrigin, okResponse } from "@/lib/security";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  if (!requireCsrf(request, auth.session)) {
    await writeAuditLog({
      action: "admin.logout",
      outcome: "denied",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
      metadata: { reason: "invalid_csrf" },
    });
    return errorResponse("Invalid CSRF token", 403);
  }

  try {
    await deleteAdminSession(auth.session.sessionId);
    await writeAuditLog({
      action: "admin.logout",
      outcome: "success",
      actorUserId: auth.session.userId,
      actorEmail: auth.session.email,
      request,
    });

    const response = okResponse({ loggedOut: true });
    clearAdminSessionCookie(response);
    return response;
  } catch {
    return errorResponse("Unable to sign out at this time", 500);
  }
}