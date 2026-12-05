import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
const MAX_INPUT_PIXELS = 40_000_000;

export function mediaRoot(): string {
  return path.resolve(/* turbopackIgnore: true */ process.env.MEDIA_STORAGE_DIR || "./storage/media");
}

export function isAllowedImage(mime: string): boolean {
  return IMAGE_TYPES.has(mime);
}

export function isAllowedVideo(mime: string): boolean {
  return VIDEO_TYPES.has(mime);
}

export function maxUploadBytes(mime: string): number {
  return isAllowedVideo(mime) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
}

export function publicMediaUrl(storagePath: string): string {
  return `/api/media/file/${storagePath.split("/").map(encodeURIComponent).join("/")}`;
}

function hasVideoSignature(buffer: Buffer, mime: string): boolean {
  if (mime === "video/webm") {
    return buffer.length > 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }
  if (mime === "video/mp4") {
    return buffer.length > 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}

export interface StoredMedia {
  storagePath: string;
  thumbnailStoragePath: string | null;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}

export async function storeUpload(
  buffer: Buffer,
  declaredMime: string,
): Promise<StoredMedia> {
  const root = mediaRoot();
  await fs.mkdir(path.join(root, "images"), { recursive: true });
  await fs.mkdir(path.join(root, "videos"), { recursive: true });

  if (isAllowedImage(declaredMime)) {
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      throw new Error("IMAGE_TOO_LARGE");
    }

    const image = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
    const metadata = await image.metadata().catch(() => null);
    if (!metadata?.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
      throw new Error("INVALID_IMAGE");
    }

    const id = randomUUID();
    const storagePath = `images/${id}.webp`;
    const thumbnailStoragePath = `images/${id}.thumb.webp`;
    const optimized = await image
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    const thumbnail = await sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76, effort: 4 })
      .toBuffer();

    await Promise.all([
      fs.writeFile(path.join(root, storagePath), optimized.data, { flag: "wx" }),
      fs.writeFile(path.join(root, thumbnailStoragePath), thumbnail, { flag: "wx" }),
    ]);

    return {
      storagePath,
      thumbnailStoragePath,
      url: publicMediaUrl(storagePath),
      thumbnailUrl: publicMediaUrl(thumbnailStoragePath),
      mimeType: "image/webp",
      sizeBytes: optimized.data.byteLength,
      width: optimized.info.width,
      height: optimized.info.height,
    };
  }

  if (isAllowedVideo(declaredMime)) {
    if (buffer.byteLength > MAX_VIDEO_BYTES) throw new Error("VIDEO_TOO_LARGE");
    if (!hasVideoSignature(buffer, declaredMime)) throw new Error("INVALID_VIDEO");

    const extension = declaredMime === "video/mp4" ? "mp4" : "webm";
    const storagePath = `videos/${randomUUID()}.${extension}`;
    await fs.writeFile(path.join(root, storagePath), buffer, { flag: "wx" });
    return {
      storagePath,
      thumbnailStoragePath: null,
      url: publicMediaUrl(storagePath),
      thumbnailUrl: null,
      mimeType: declaredMime,
      sizeBytes: buffer.byteLength,
      width: null,
      height: null,
    };
  }

  throw new Error("UNSUPPORTED_MEDIA");
}

export async function deleteStoredMedia(
  storagePath: string | null,
  thumbnailStoragePath: string | null,
): Promise<void> {
  const root = mediaRoot();
  const candidates = [storagePath, thumbnailStoragePath].filter(
    (value): value is string => Boolean(value),
  );
  await Promise.all(
    candidates.map(async (relative) => {
      const normalized = path.posix.normalize(relative);
      if (
        normalized.startsWith("../") ||
        normalized.includes("\0") ||
        !/^(images|videos)\/[a-f0-9-]+(?:\.thumb)?\.(webp|mp4|webm)$/.test(normalized)
      ) {
        return;
      }
      const target = path.join(/* turbopackIgnore: true */ root, normalized);
      if (!target.startsWith(`${root}${path.sep}`)) return;
      await fs.unlink(/* turbopackIgnore: true */ target).catch(() => undefined);
    }),
  );
}

export async function readStoredMedia(relativePath: string): Promise<Buffer | null> {
  const normalized = path.posix.normalize(relativePath);
  if (
    normalized.startsWith("../") ||
    normalized.includes("\0") ||
    !/^(images|videos)\/[a-f0-9-]+(?:\.thumb)?\.(webp|mp4|webm)$/.test(normalized)
  ) {
    return null;
  }
  const root = mediaRoot();
  const target = path.join(/* turbopackIgnore: true */ root, normalized);
  if (!target.startsWith(`${root}${path.sep}`)) return null;
  try {
    return await fs.readFile(/* turbopackIgnore: true */ target);
  } catch {
    return null;
  }
}
/** Resolve a validated local media path without reading the entire file into memory. */
export async function storedMediaFile(relativePath: string): Promise<{ path: string; size: number } | null> {
  const normalized = path.posix.normalize(relativePath);
  if (normalized !== relativePath || !/^(images|videos)\/[a-f0-9-]+(?:\.thumb)?\.(webp|mp4|webm)$/.test(normalized)) return null;
  const root = mediaRoot();
  const target = path.join(/* turbopackIgnore: true */ root, normalized);
  if (!target.startsWith(`${root}${path.sep}`)) return null;
  try { const info = await fs.stat(/* turbopackIgnore: true */ target); return info.isFile() ? { path: target, size: info.size } : null; } catch { return null; }
}
