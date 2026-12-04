import { asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { actor, guardApi } from "@/lib/admin/guard";
import { UserCreateSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  sanitizeString,
} from "@/lib/security";

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "users:read");
  if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const rows = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        name: adminUsers.name,
        role: adminUsers.role,
        active: adminUsers.active,
        lastLoginAt: adminUsers.lastLoginAt,
        createdAt: adminUsers.createdAt,
      })
      .from(adminUsers)
      .orderBy(asc(adminUsers.createdAt));
    return okResponse({ users: rows });
  } catch {
    return errorResponse("Unable to load staff", 500);
  }
}

export async function POST(request: NextRequest) {
  const guard = await guardApi(request, "users:manage", { mutation: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 12_000);
  if (!body.ok) return body.response;
  const parsed = UserCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const db = await getDb();
    const email = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);
    if (existing) return errorResponse("Email is already registered", 409);

    const [created] = await db
      .insert(adminUsers)
      .values({
        email,
        name: sanitizeString(parsed.data.name),
        passwordHash: await hashPassword(parsed.data.password),
        role: parsed.data.role,
        active: parsed.data.active,
      })
      .returning({ id: adminUsers.id });

    await writeAuditLog({
      action: "admin.user.create",
      outcome: "success",
      ...actor(guard.session),
      entityType: "admin_user",
      entityId: created?.id ?? null,
      request,
      metadata: { email, role: parsed.data.role, active: parsed.data.active },
    });
    return okResponse({ id: created?.id }, 201);
  } catch {
    return errorResponse("Unable to create staff member", 500);
  }
}