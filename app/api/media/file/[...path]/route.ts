import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { readStoredMedia } from "@/lib/admin/media-storage";
import { getDb } from "@/lib/db";
import { media } from "@/lib/db/schema";

const MIME: Record<string, string> = {
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

type Context = { params: Promise<{ path: string[] }> };

function headersFor(mime: string, length: number) {
  return {
    "Content-Type": mime,
    "Content-Length": String(length),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  };
}

async function resolve(context: Context) {
  const params = await context.params;
  const relative = (params.path || []).join("/");
  if (!/^(images|videos)\/[a-f0-9-]+(?:\.thumb)?\.(webp|mp4|webm)$/.test(relative)) {
    return null;
  }
  const original = relative.replace(/\.thumb\.webp$/, ".webp");
  const db = await getDb();
  const [row] = await db
    .select({ mimeType: media.mimeType })
    .from(media)
    .where(eq(media.storagePath, original))
    .limit(1);
  if (!row) return null;
  const data = await readStoredMedia(relative);
  if (!data) return null;
  const extension = relative.split(".").pop() || "";
  return { data, mime: row.mimeType || MIME[extension] || "application/octet-stream" };
}

export async function GET(request: NextRequest, context: Context) {
  const resolved = await resolve(context);
  if (!resolved) return new NextResponse("Not found", { status: 404 });

  const range = request.headers.get("range");
  if (range && resolved.mime.startsWith("video/")) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const size = resolved.data.byteLength;
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      if (start <= end && start < size) {
        const chunk = new Uint8Array(resolved.data.subarray(start, end + 1));
        return new NextResponse(chunk, {
          status: 206,
          headers: {
            ...headersFor(resolved.mime, chunk.byteLength),
            "Content-Range": `bytes ${start}-${end}/${size}`,
          },
        });
      }
    }
  }

  return new NextResponse(new Uint8Array(resolved.data), {
    status: 200,
    headers: headersFor(resolved.mime, resolved.data.byteLength),
  });
}

export async function HEAD(_request: NextRequest, context: Context) {
  const resolved = await resolve(context);
  if (!resolved) return new NextResponse(null, { status: 404 });
  return new NextResponse(null, {
    status: 200,
    headers: headersFor(resolved.mime, resolved.data.byteLength),
  });
}