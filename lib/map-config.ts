// Public, keyless raster tiles only. Never put provider secrets in NEXT_PUBLIC_*.
const DEFAULT_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export function mapConfig() {
  const template = process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILES;
  const enabled = process.env.NEXT_PUBLIC_MAP_ENABLED !== "false";
  try {
    if (template.length > 300 || !["{z}", "{x}", "{y}"].every(token => template.split(token).length === 2)) throw new Error("invalid template");
    const sample = template.replace("{z}", "0").replace("{x}", "0").replace("{y}", "0");
    if (/[{}]/.test(sample)) throw new Error("invalid template");
    const url = new URL(sample);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(url.hostname)) throw new Error("invalid tile origin");
    return { enabled, valid: true, template, origin: url.origin, providerCredit: (process.env.NEXT_PUBLIC_MAP_PROVIDER_CREDIT || "").slice(0, 160) };
  } catch {
    return { enabled, valid: false, template: "", origin: "", providerCredit: "" };
  }
}
