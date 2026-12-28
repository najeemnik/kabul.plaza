import { createHash, timingSafeEqual } from "node:crypto";
import { Pool } from "pg";
import { NextRequest } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { clientIp, errorResponse, isJsonRequest, isSameOrigin, okResponse, parseJsonBody, rateLimit, rateLimitResponse } from "@/lib/security";

const schema = z.object({
  setupKey: z.string().min(1).max(256),
  email: z.string().trim().email().max(200),
  password: z.string().min(12).max(128).regex(/[A-Za-z]/).regex(/[0-9]/)
    .refine((value) => new TextEncoder().encode(value).length <= 72),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse("Request rejected", 403);
  if (!isJsonRequest(request)) return errorResponse("Invalid request", 415);
  // Never use ephemeral local PGlite for a publicly deployed setup.
  const databaseUrl = process.env.DATABASE_URL;
  const secret = process.env.ADMIN_SETUP_KEY;
  if (!databaseUrl || !secret || secret.length < 32) return errorResponse("Setup unavailable", 503);
  const limited = await rateLimit(`admin-setup:${clientIp(request)}`, { max: 10, windowMs: 15 * 60 * 1000 });
  if (!limited.ok) return rateLimitResponse(limited);
  const body = await parseJsonBody(request, 4000);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.data);
  if (!parsed.success) return errorResponse("Invalid setup details", 400);
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(digest(secret), digest(parsed.data.setupKey))) return errorResponse("Setup unavailable or invalid key", 403);

  const pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 10000,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined });
  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize competing first-time setup requests across serverless instances.
      await client.query("SELECT pg_advisory_xact_lock(1802429021)");
      const existing = await client.query("SELECT 1 FROM admin_users LIMIT 1");
      const marker = await client.query("SELECT 1 FROM admin_setup_lock WHERE id = 1");
      if (existing.rowCount || marker.rowCount) {
        await client.query("ROLLBACK");
        return errorResponse("Setup already completed", 409);
      }
      const email = parsed.data.email.toLowerCase();
      await client.query("INSERT INTO admin_users (email, name, password_hash, role, active) VALUES ($1, $2, $3, 'super_admin', true)", [email, email.split("@")[0], passwordHash]);
      await client.query("INSERT INTO admin_setup_lock (id) VALUES (1)");
      await client.query("COMMIT");
      return okResponse({ created: true });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally { client.release(); }
  } catch {
    return errorResponse("Setup unavailable; check database and migrations", 503);
  } finally { await pool.end(); }
}
