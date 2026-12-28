import { spawnSync } from "node:child_process";

if (!process.env.DATABASE_URL || (process.env.SECURITY_SECRET || "").length < 32) {
  console.error("Netlify build requires DATABASE_URL and a SECURITY_SECRET of at least 32 characters.");
  process.exit(1);
}
for (const args of [["run", "db:migrate"], ["run", "build"]]) {
  const result = spawnSync("npm", args, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status || 1);
}
