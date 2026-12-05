import assert from "node:assert/strict";
import { mapConfig } from "../lib/map-config";

delete process.env.NEXT_PUBLIC_MAP_ENABLED;
delete process.env.NEXT_PUBLIC_MAP_TILE_URL;
delete process.env.NEXT_PUBLIC_MAP_PROVIDER_CREDIT;
assert.deepEqual(mapConfig(), { enabled: true, valid: true, template: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", origin: "https://tile.openstreetmap.org", providerCredit: "" });
process.env.NEXT_PUBLIC_MAP_ENABLED = "false";
assert.equal(mapConfig().enabled, false);
process.env.NEXT_PUBLIC_MAP_ENABLED = "true";
for (const template of ["http://bad.test/{z}/{x}/{y}.png", "https://bad.test/{z}/{x}/{y}.png?token=secret", "https://a.test;evil/{z}/{x}/{y}.png", "https://user:pass@tiles.test/{z}/{x}/{y}.png", "https://tiles.test/{z}/{x}.png"]) {
  process.env.NEXT_PUBLIC_MAP_TILE_URL = template;
  assert.equal(mapConfig().valid, false, template);
}
process.env.NEXT_PUBLIC_MAP_TILE_URL = "https://tiles.example.test/{z}/{x}/{y}.png";
process.env.NEXT_PUBLIC_MAP_PROVIDER_CREDIT = "Provider";
assert.equal(mapConfig().origin, "https://tiles.example.test");
assert.equal(mapConfig().providerCredit, "Provider");
console.log("Map provider defaults, disable, and HTTPS keyless template validation passed.");
