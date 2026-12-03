import { NextRequest, NextResponse } from "next/server";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 8;
const buckets = new Map<string, number[]>();

export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") || "local";
}

export function rateLimit(key: string): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const history = (buckets.get(key) || []).filter((ts) => now - ts < WINDOW_MS);
  if (history.length >= MAX_REQUESTS) {
    const retryAfter = Math.ceil((WINDOW_MS - (now - history[0]!)) / 1000);
    buckets.set(key, history);
    return { ok: false, retryAfter };
  }
  history.push(now);
  buckets.set(key, history);
  if (buckets.size > 5000) {
    for (const [k, value] of buckets) {
      if (value.every((ts) => now - ts >= WINDOW_MS)) buckets.delete(k);
    }
  }
  return { ok: true, retryAfter: 0 };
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

export function isJsonRequest(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type") || "";
  return contentType.toLowerCase().includes("application/json");
}

export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin) {
    const fetchSite = request.headers.get("sec-fetch-site");
    return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
  }
  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}

export function safeWhatsAppUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.slice(0, 500))}`;
}

export async function parseJsonBody(
  request: NextRequest,
  maxBytes: number,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: errorResponse("Unable to read request body", 400) };
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return { ok: false, response: errorResponse("Payload too large", 413) };
  }
  if (!text.trim()) {
    return { ok: false, response: errorResponse("Request body is required", 400) };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, response: errorResponse("Malformed JSON body", 400) };
  }
}

export function errorResponse(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json(
    { ok: false, error: message, ...extra },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function okResponse(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(
    { ok: true, ...data },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}