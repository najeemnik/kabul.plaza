import { asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { guardApi } from "@/lib/admin/guard";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { errorResponse, okResponse } from "@/lib/security";

/** Active staff that can receive an inquiry; available to dispatchers only. */
export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "inquiries:assign");
  if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const staff = await db
      .select({
        id: adminUsers.id,
        name: adminUsers.name,
        email: adminUsers.email,
        role: adminUsers.role,
      })
      .from(adminUsers)
      .where(eq(adminUsers.active, true))
      .orderBy(asc(adminUsers.name), asc(adminUsers.email));
    return okResponse({ staff });
  } catch {
    return errorResponse("Unable to load staff", 500);
  }
}