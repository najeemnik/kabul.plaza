import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "./db";
import { getSecuritySecret, isProduction, trustsProxyHeaders } from "./server-env";

export interface RateLimitResult {
  ok: boolean;
  retryAfter: number;
  unavailable?: boolean;
}

export interface RateLimitOptions {
  max?: number;
  windowMs?: number;
}

const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX_REQUESTS = 8;

export function hashIdentifier(value: string): string {
  return createHmac("sha256", getSecuritySecret()).update(value).digest("hex");
}

export function clientIp(request: NextRequest): string {
  // Proxy headers are ignored unless the deployment explicitly declares that
  // its trusted proxy overwrites/sanitizes them.
  if (!trustsProxyHeaders()) return "local";

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const candidate = forwarded.split(",")[0]?.trim() || "";
    if (isIP(candidate)) return candidate;
  }

  const realIp = request.headers.get("x-real-ip")?.trim() || "";
  return isIP(realIp) ? realIp : "unknown";
}

export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  if (originUrl.host !== host) return false;

  const loopback =
    originUrl.hostname === "localhost" ||
    originUrl.hostname === "127.0.0.1" ||
    originUrl.hostname === "::1";
  if (isProduction() && originUrl.protocol !== "https:" && !loopback) return false;
  if (!isProduction() && originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
    return false;
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) {
    return false;
  }

  return true;
}

export function isJsonRequest(request: NextRequest): boolean {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim();
  return mediaType?.toLowerCase() === "application/json";
}

export function stripTags(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function sanitizeString(value: string): string {
  return stripTags(value).replace(/\s{3,}/g, "  ");
}

export function safeWhatsAppUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.slice(0, 500))}`;
}

export async function rateLimit(
  identifier: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const max = options.max ?? DEFAULT_MAX_REQUESTS;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const key = hashIdentifier(`${max}:${windowMs}:${identifier}`);

  try {
    const db = await getDb();
    const result = await db.execute(sql`
      INSERT INTO rate_limits (key, window_start, count, expires_at)
      VALUES (${key}, ${now}, 1, ${expiresAt})
      ON CONFLICT (key) DO UPDATE SET
        count = CASE
          WHEN rate_limits.expires_at <= ${now} THEN 1
          ELSE rate_limits.count + 1
        END,
        window_start = CASE
          WHEN rate_limits.expires_at <= ${now} THEN ${now}
          ELSE rate_limits.window_start
        END,
        expires_at = CASE
          WHEN rate_limits.expires_at <= ${now} THEN ${expiresAt}
          ELSE rate_limits.expires_at
        END
      RETURNING count, expires_at
    `);

    const row = (
      result as unknown as {
        rows: Array<{ count: number | string; expires_at: string | Date }>;
      }
    ).rows[0];

    if (!row) return { ok: false, retryAfter: 60, unavailable: true };

    const count = Number(row.count);
    const rowExpiry =
      row.expires_at instanceof Date ? row.expires_at : new Date(row.expires_at);
    const retryAfter = Math.max(
      1,
      Math.ceil((rowExpiry.getTime() - Date.now()) / 1000),
    );

    if (Math.random() < 0.02) {
      void db
        .execute(sql`DELETE FROM rate_limits WHERE expires_at < NOW() - INTERVAL '1 day'`)
        .catch(() => undefined);
    }

    return count > max
      ? { ok: false, retryAfter }
      : { ok: true, retryAfter: 0 };
  } catch {
    return { ok: false, retryAfter: 60, unavailable: true };
  }
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  if (result.unavailable) {
    return errorResponse("Service temporarily unavailable", 503);
  }
  return errorResponse("Too many requests", 429, {
    retryAfter: result.retryAfter,
  });
}

/** Read incrementally and stop at the limit even for chunked requests whose
 * Content-Length is absent or untrustworthy. */
export async function readLimitedBody(
  request: NextRequest,
  maxBytes: number,
): Promise<{ ok: true; data: Uint8Array<ArrayBuffer> } | { ok: false; response: NextResponse }> {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) {
    return { ok: false, response: errorResponse("Payload too large", 413) };
  }
  if (!request.body) return { ok: true, data: new Uint8Array() };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void reader.cancel().catch(() => undefined);
        return { ok: false, response: errorResponse("Payload too large", 413) };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, response: errorResponse("Unable to read request body", 400) };
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
  return { ok: true, data };
}

export async function parseJsonBody(
  request: NextRequest,
  maxBytes: number,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  const body = await readLimitedBody(request, maxBytes);
  if (!body.ok) return body;
  const text = new TextDecoder().decode(body.data);
  if (!text.trim()) {
    return { ok: false, response: errorResponse("Request body is required", 400) };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, response: errorResponse("Malformed JSON body", 400) };
  }
}

const noStoreHeaders = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export function errorResponse(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json(
    { ok: false, error: message, ...extra },
    { status, headers: noStoreHeaders },
  );
}

export function okResponse(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(
    { ok: true, ...data },
    { status, headers: noStoreHeaders },
  );
}

export function tokensEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export { noStoreHeaders };