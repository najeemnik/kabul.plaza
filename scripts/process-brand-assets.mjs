#!/usr/bin/env node
/**
 * Kabul Plaza brand asset pipeline.
 *
 * The canonical artwork is the client's uploaded gold logo, kept in
 * assets/brand/ so builds are reproducible without the ignored upload folder.
 * The source PNG already has a clean alpha channel, so the original gold
 * colors and transparency are preserved. Derivatives are only cropped,
 * resized, and lightly sharpened.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const outDir = path.join(root, "public", "brand");
const GOLD_SOURCE = path.join(root, "assets", "brand", "kabul-plaza-gold-logo.png");

async function loadGold(source) {
  const { data, info } = await sharp(source, { limitInputPixels: 80_000_000 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = Buffer.from(data);

  // Transparent RGB carries no visual information; normalize it so resized
  // edges do not pick up a white or black fringe. Visible pixels are untouched.
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) {
      pixels[index] = 0;
      pixels[index + 1] = 0;
      pixels[index + 2] = 0;
    }
  }

  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (pixels[(y * info.width + x) * 4 + 3] > 0) {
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
  return {
    image: sharp(pixels, {
      raw: { width: info.width, height: info.height, channels: 4 },
    }).extract(crop),
    crop,
    sourceSize: { width: info.width, height: info.height },
  };
}

async function writeDerivative(
  image,
  targetWidth,
  basename,
  formats,
  crop,
  sourceBytes,
  resize = true,
) {
  const pipeline = resize
    ? image
        .clone()
        .resize({
          width: targetWidth,
          kernel: sharp.kernel.lanczos3,
          fastShrinkOnLoad: false,
        })
        .sharpen({ sigma: 0.6, m1: 0.45, m2: 0.25 })
    : image.clone();
  const outputs = {};

  for (const format of formats) {
    const filename = `${basename}.${format}`;
    const destination = path.join(outDir, filename);
    if (format === "webp") {
      await pipeline
        .clone()
        .webp({ quality: 94, alphaQuality: 100, effort: 6 })
        .toFile(destination);
    } else {
      await pipeline
        .clone()
        .png({ compressionLevel: 9, adaptiveFiltering: true, palette: false })
        .toFile(destination);
    }
    const metadata = await sharp(destination).metadata();
    outputs[format] = {
      file: `/brand/${filename}`,
      width: metadata.width,
      height: metadata.height,
    };
  }

  return {
    source: path.relative(root, GOLD_SOURCE),
    sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"),
    crop,
    outputs,
  };
}

await mkdir(outDir, { recursive: true });
const sourceBytes = await readFile(GOLD_SOURCE);
const gold = await loadGold(GOLD_SOURCE);
const goldBuffer = await gold.image.png().toBuffer();
const goldImage = sharp(goldBuffer);

// The emblem is the left-hand portion of the full gold lockup.
const markWidth = Math.round(gold.crop.width * 0.426);
const markImage = sharp(goldBuffer).extract({
  left: 0,
  top: 0,
  width: markWidth,
  height: gold.crop.height,
});
const markCrop = {
  left: gold.crop.left,
  top: gold.crop.top,
  width: markWidth,
  height: gold.crop.height,
};

const full = await writeDerivative(
  goldImage,
  gold.crop.width,
  "kabul-plaza-logo",
  ["png", "webp"],
  gold.crop,
  sourceBytes,
  false,
);
const fullWeb = await writeDerivative(
  goldImage,
  1200,
  "kabul-plaza-logo-web",
  ["png", "webp"],
  gold.crop,
  sourceBytes,
);
const mark = await writeDerivative(
  markImage,
  1200,
  "kabul-plaza-mark",
  ["png", "webp"],
  markCrop,
  sourceBytes,
);
const mark512 = await writeDerivative(
  markImage,
  512,
  "kabul-plaza-mark-512",
  ["png", "webp"],
  markCrop,
  sourceBytes,
);
const mark192 = await writeDerivative(
  markImage,
  192,
  "kabul-plaza-mark-192",
  ["png", "webp"],
  markCrop,
  sourceBytes,
);

// App icons use the same alabaster canvas as the public site.
await sharp(path.join(outDir, "kabul-plaza-mark-512.png"))
  .resize({ width: 144, height: 144, fit: "contain", background: "#f5f2ec" })
  .flatten({ background: "#f5f2ec" })
  .extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#f5f2ec" })
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, "app", "apple-icon.png"));

await sharp(path.join(outDir, "kabul-plaza-mark-512.png"))
  .resize({
    width: 48,
    height: 48,
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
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
  note:
    "Kabul Plaza Gold Logo.png supplied by the client is the canonical brand artwork. The tracked source preserves the original transparent background and gold colors; derivatives are cropped and resized without recoloring or white-matte removal.",
  source: {
    file: path.relative(root, GOLD_SOURCE),
    uploadedFile: "Kabul Plaza Gold Logo.png",
    sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"),
    ...gold.sourceSize,
  },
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