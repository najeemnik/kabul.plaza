import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { okResponse, errorResponse } from "@/lib/security";

export async function GET() {
  await connection();
  try {
    const db = await getDb();
    await db.execute(sql`SELECT 1`);
    return okResponse({
      status: "healthy",
      database: "postgresql",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return errorResponse("Service temporarily unavailable", 503);
  }
}