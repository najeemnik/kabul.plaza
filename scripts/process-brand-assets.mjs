#!/usr/bin/env node
/**
 * Kabul Plaza brand asset pipeline.
 *
 * Source files are the client-supplied uploads in google_drive/. The source
 * PNGs already contain an alpha channel, but also contain low-alpha matte
 * noise. This script removes the white/near-white matte, crops transparent
 * margins, upscales with a high-quality kernel, sharpens conservatively, and
 * emits web-optimized PNG/WebP derivatives. Original uploads are never edited.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const outDir = path.join(root, "public", "brand");
const FULL_SOURCE = path.join(root, "google_drive", "logo.png");
const MARK_SOURCE = path.join(root, "google_drive", "Transparent logo for eng sir.PNG");

async function loadClean(source, alphaFloor) {
  const input = sharp(source, { limitInputPixels: 80_000_000 }).ensureAlpha();
  const { data, info } = await input.raw().toBuffer({ resolveWithObject: true });
  const pixels = Buffer.from(data);

  for (let index = 0; index < pixels.length; index += 4) {
    const r = pixels[index];
    const g = pixels[index + 1];
    const b = pixels[index + 2];
    const a = pixels[index + 3];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);

    // Remove a white or near-white matte, including light gray JPEG-like haze.
    // Fully opaque white artwork inside the mark is preserved.
    const nearWhiteMatte =
      min >= 225 && max - min <= 24 && a < 250;
    if (a <= alphaFloor || nearWhiteMatte) {
      pixels[index] = 0;
      pixels[index + 1] = 0;
      pixels[index + 2] = 0;
      pixels[index + 3] = 0;
      continue;
    }

    // Transparent RGB is zeroed above; visible pixels retain their original
    // straight-alpha color so antialiased edges composite cleanly.
  }

  const cleaned = sharp(pixels, {
    raw: { width: info.width, height: info.height, channels: 4 },
  });

  // Determine a tight crop from meaningful alpha rather than matte noise.
  const alpha = await cleaned.clone().ensureAlpha().extractChannel(3).raw().toBuffer();
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (alpha[y * info.width + x] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) throw new Error(`No visible logo pixels in ${source}`);

  const crop = {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
  return { cleaned: cleaned.extract(crop), crop, sourceSize: { width: info.width, height: info.height } };
}

async function makeAsset(source, alphaFloor, targetWidth, basename, formats) {
  const { cleaned, crop, sourceSize } = await loadClean(source, alphaFloor);
  const resized = cleaned
    .resize({ width: targetWidth, kernel: sharp.kernel.lanczos3, fastShrinkOnLoad: false })
    .sharpen({ sigma: 0.75, m1: 0.55, m2: 0.3 });

  const outputs = {};
  for (const format of formats) {
    const filename = `${basename}.${format}`;
    const destination = path.join(outDir, filename);
    if (format === "webp") {
      await resized.clone().webp({ quality: 94, alphaQuality: 100, effort: 6 }).toFile(destination);
    } else {
      await resized.clone().png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(destination);
    }
    const metadata = await sharp(destination).metadata();
    outputs[format] = { file: `/brand/${filename}`, width: metadata.width, height: metadata.height };
  }

  const sourceBytes = await readFile(source);
  return {
    source: path.relative(root, source),
    sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"),
    sourceSize,
    crop,
    outputs,
  };
}

await mkdir(outDir, { recursive: true });

const full = await makeAsset(FULL_SOURCE, 3, 2200, "kabul-plaza-logo", ["png", "webp"]);
const fullWeb = await makeAsset(FULL_SOURCE, 3, 1100, "kabul-plaza-logo-web", ["png", "webp"]);
const mark = await makeAsset(MARK_SOURCE, 12, 1200, "kabul-plaza-mark", ["png", "webp"]);
const mark512 = await makeAsset(MARK_SOURCE, 12, 512, "kabul-plaza-mark-512", ["png", "webp"]);
const mark192 = await makeAsset(MARK_SOURCE, 12, 192, "kabul-plaza-mark-192", ["png", "webp"]);

// Apple touch icons cannot use transparency reliably; give the mark the same
// alabaster canvas as the public site rather than a white rectangle.
const appleSource = path.join(outDir, "kabul-plaza-mark-512.png");
await sharp(appleSource)
  .resize({ width: 144, height: 144, fit: "contain", background: "#faf9f6" })
  .flatten({ background: "#faf9f6" })
  .extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#faf9f6" })
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, "app", "apple-icon.png"));

await sharp(path.join(outDir, "kabul-plaza-mark-512.png"))
  .resize({ width: 48, height: 48, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, "app", "icon.png"));

const alphaStats = async (file) => {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let transparent = 0;
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] === 0) transparent += 1;
  }
  return {
    width: info.width,
    height: info.height,
    fullyTransparentPercent:
      Math.round((transparent / (info.width * info.height)) * 1000) / 10,
  };
};

const manifest = {
  generatedAt: new Date().toISOString(),
  note: "Original uploads are untouched. White and near-white matte pixels were removed. Every derivative has a transparent background except apple-icon.png.",
  verification: {
    mark512: await alphaStats(path.join(outDir, "kabul-plaza-mark-512.png")),
    fullWeb: await alphaStats(path.join(outDir, "kabul-plaza-logo-web.png")),
  },
  full,
  fullWeb,
  mark,
  mark512,
  mark192,
};
await writeFile(
  path.join(outDir, "logo-manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(JSON.stringify(manifest, null, 2));