import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDatabaseProvider, getDb } from "@/lib/db";
import { errorResponse, okResponse } from "@/lib/security";

export async function GET() {
  await connection();
  const provider = getDatabaseProvider();

  try {
    const db = await getDb();
    await db.execute(sql`SELECT 1`);
    return okResponse({
      status: "healthy",
      database: provider,
      connection: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return errorResponse("Service temporarily unavailable", 503, {
      status: "unhealthy",
      database: provider,
      connection: "unavailable",
      timestamp: new Date().toISOString(),
    });
  }
}