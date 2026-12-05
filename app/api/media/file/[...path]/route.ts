import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { guardApi } from "@/lib/admin/guard";
import { storedMediaFile } from "@/lib/admin/media-storage";
import { getDb } from "@/lib/db";
import { media } from "@/lib/db/schema";

const MIME: Record<string, string> = { webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };
type Context = { params: Promise<{ path: string[] }> };
function headersFor(mime: string, length: number, approved: boolean) { return { "Content-Type": mime, "Content-Length": String(length), "Accept-Ranges": "bytes", "Cache-Control": approved ? "public, max-age=300" : "private, no-store", ...(approved ? {} : { "Vary": "Cookie" }), "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" }; }
async function resolve(request: NextRequest, context: Context) {
  const relative = ((await context.params).path || []).join("/");
  if (!/^(images|videos)\/[a-f0-9-]+(?:\.thumb)?\.(webp|mp4|webm)$/.test(relative)) return null;
  const original = relative.replace(/\.thumb\.webp$/, ".webp");
  const db = await getDb();
  const [row] = await db.select({ mimeType: media.mimeType, approved: media.approved }).from(media).where(eq(media.storagePath, original)).limit(1);
  if (!row) return null;
  if (!row.approved && !(await guardApi(request, "media:read")).ok) return null;
  const file = await storedMediaFile(relative);
  if (!file) return null;
  return { ...file, approved: row.approved, mime: row.mimeType || MIME[relative.split(".").pop() || ""] || "application/octet-stream" };
}
function parseRange(value: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return null;
  const suffix = !match[1];
  const end = suffix ? size - 1 : match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  const start = suffix ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size || (suffix && Number(match[2]) <= 0)) return null;
  return { start, end };
}
export async function GET(request: NextRequest, context: Context) {
  const file = await resolve(request, context);
  if (!file) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const range = file.mime.startsWith("video/") ? request.headers.get("range") : null;
  const part = range ? parseRange(range, file.size) : null;
  if (range && !part) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}`, "Accept-Ranges": "bytes" } });
  const length = part ? part.end - part.start + 1 : file.size;
  const stream = createReadStream(file.path, part ? { start: part.start, end: part.end } : undefined);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status: part ? 206 : 200, headers: { ...headersFor(file.mime, length, file.approved), ...(part ? { "Content-Range": `bytes ${part.start}-${part.end}/${file.size}` } : {}) } });
}
export async function HEAD(request: NextRequest, context: Context) {
  const file = await resolve(request, context);
  return file ? new NextResponse(null, { status: 200, headers: headersFor(file.mime, file.size, file.approved) }) : new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
}
