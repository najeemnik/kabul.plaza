import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { actor, guardApi } from "@/lib/admin/guard";
import { ProfileSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "profile:write");
  if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const [user] = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        name: adminUsers.name,
        role: adminUsers.role,
        lastLoginAt: adminUsers.lastLoginAt,
        passwordChangedAt: adminUsers.passwordChangedAt,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, guard.session.userId))
      .limit(1);
    if (!user) return errorResponse("Account not found", 404);
    return okResponse({ profile: user });
  } catch {
    return errorResponse("Unable to load profile", 500);
  }
}

export async function PATCH(request: NextRequest) {
  const guard = await guardApi(request, "profile:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 8_000);
  if (!body.ok) return body.response;
  const parsed = ProfileSchema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Validation failed", 400);

  try {
    const db = await getDb();
    await db
      .update(adminUsers)
      .set({ name: sanitizeString(parsed.data.name), updatedAt: new Date() })
      .where(eq(adminUsers.id, guard.session.userId));
    await writeAuditLog({
      action: "admin.profile.update",
      outcome: "success",
      ...actor(guard.session),
      request,
    });
    return okResponse({ updated: true });
  } catch {
    return errorResponse("Unable to update profile", 500);
  }
}