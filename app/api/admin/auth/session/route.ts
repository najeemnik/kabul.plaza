import { NextRequest } from "next/server";
import { requireAdmin, rotateCsrfToken } from "@/lib/auth";
import { errorResponse, isSameOrigin, okResponse } from "@/lib/security";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  return okResponse({
    user: {
      id: auth.session.userId,
      email: auth.session.email,
      name: auth.session.name,
      role: auth.session.role,
    },
    expiresAt: auth.session.expiresAt.toISOString(),
  });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Cross-origin request rejected", 403);

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const csrfToken = await rotateCsrfToken(auth.session.sessionId);
    return okResponse({
      user: {
        id: auth.session.userId,
        email: auth.session.email,
        name: auth.session.name,
        role: auth.session.role,
      },
      csrfToken,
      expiresAt: auth.session.expiresAt.toISOString(),
    });
  } catch {
    return errorResponse("Unable to refresh the session", 500);
  }
}