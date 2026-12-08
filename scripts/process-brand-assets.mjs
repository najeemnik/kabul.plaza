#!/usr/bin/env node
/** Create optimized derivatives of the client-supplied logo; keep the source unchanged. */
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const source = path.join(root, "assets/brand/kabul-plaza-original.jpg");
const output = path.join(root, "public/brand");
await mkdir(output, { recursive: true });
const input = await readFile(source);
const { data, info } = await sharp(input, { limitInputPixels: 30_000_000 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const pixels = Buffer.from(data);
// The supplied artwork has a white background. Preserve the gold and black
// artwork, feather near-white antialiasing, and make the white matte clear.
let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
let markMinX = info.width, markMinY = info.height, markMaxX = -1, markMaxY = -1;
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  const i = (y * info.width + x) * 4;
  const min = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
  if (min >= 250) { pixels[i] = 0; pixels[i + 1] = 0; pixels[i + 2] = 0; pixels[i + 3] = 0; continue; }
  if (min > 225) pixels[i + 3] = Math.round((250 - min) / 25 * 255);
  if (min < 230) {
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    // On the supplied horizontal lockup the building is on the left; this
    // boundary intentionally excludes the wordmark. Fail rather than guess if
    // the source layout is ever changed.
    if (x < info.width * 0.44) { markMinX = Math.min(markMinX, x); markMinY = Math.min(markMinY, y); markMaxX = Math.max(markMaxX, x); markMaxY = Math.max(markMaxY, y); }
  }
}
if (info.width !== 4500 || info.height !== 4500 || maxX < minX || markMaxX < markMinX) throw new Error("Unexpected source logo dimensions or layout");
const crop = (x1, y1, x2, y2) => ({ left: x1, top: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 });
const fullCrop = crop(minX, minY, maxX, maxY);
const markCrop = crop(markMinX, markMinY, markMaxX, markMaxY);
const image = bounds => sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(bounds);
const derivatives = {};
for (const [name, bounds, width] of [
  ["kabul-plaza-logo", fullCrop, 2200], ["kabul-plaza-logo-web", fullCrop, 1100],
  ["kabul-plaza-mark", markCrop, 1200], ["kabul-plaza-mark-512", markCrop, 512], ["kabul-plaza-mark-192", markCrop, 192],
]) {
  const resized = image(bounds).resize({ width, kernel: sharp.kernel.lanczos3 });
  for (const format of ["png", "webp"]) {
    const filename = `${name}.${format}`;
    const outputBuffer = format === "png" ? await resized.clone().png({ compressionLevel: 9 }).toBuffer() : await resized.clone().webp({ quality: 95, alphaQuality: 100, effort: 6 }).toBuffer();
    await writeFile(path.join(output, filename), outputBuffer);
    const metadata = await sharp(outputBuffer).metadata();
    derivatives[filename] = { width: metadata.width, height: metadata.height };
  }
}
const mark = path.join(output, "kabul-plaza-mark-512.png");
await sharp(mark).resize({ width: 144, height: 144, fit: "contain", background: "#faf9f6" }).flatten({ background: "#faf9f6" }).extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#faf9f6" }).png().toFile(path.join(root, "app/apple-icon.png"));
await sharp(mark).resize({ width: 48, height: 48, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(root, "app/icon.png"));
const socialLogo = await image(fullCrop).resize({ width: 1000, height: 480, fit: "inside" }).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: "#ffffff" } }).composite([{ input: socialLogo, gravity: "centre" }]).png().toFile(path.join(output, "kabul-plaza-social.png"));
// Versioned public URLs prevent Next's image cache and browsers from serving
// a previously deployed logo under a reused filename.
for (const [original, versioned] of [
  ["kabul-plaza-logo-web.webp", "kabul-plaza-v2-logo-web.webp"],
  ["kabul-plaza-mark-512.webp", "kabul-plaza-v2-mark-512.webp"],
  ["kabul-plaza-logo.png", "kabul-plaza-v2-logo.png"],
  ["kabul-plaza-logo-web.png", "kabul-plaza-v2-logo-web.png"],
]) await copyFile(path.join(output, original), path.join(output, versioned));
await writeFile(path.join(output, "logo-manifest.json"), JSON.stringify({ source: "assets/brand/kabul-plaza-original.jpg", sourceSha256: createHash("sha256").update(input).digest("hex"), sourceSize: { width: info.width, height: info.height }, note: "Client-supplied logo; white background made transparent for web derivatives. Social and Apple icons have a light background.", fullCrop, markCrop, derivatives }, null, 2) + "\n");
console.log("Brand assets created from client-supplied logo.");
