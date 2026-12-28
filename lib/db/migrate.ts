import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

loadEnvConfig(process.cwd());

const migrationsFolder = path.join(process.cwd(), "lib/db/migrations");

async function main() {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 1,
      connectionTimeoutMillis: 10_000,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    });
    try {
      await migrateNodePg(drizzleNodePg(pool), { migrationsFolder });
      console.log("Database migrations applied successfully (PostgreSQL).");
    } finally {
      await pool.end();
    }
    return;
  }

  const client = new PGlite(process.env.PGLITE_DATA_DIR || "./.pglite");
  try {
    await client.waitReady;
    await migratePglite(drizzlePglite(client), { migrationsFolder });
    console.log("Database migrations applied successfully (PGlite).");
  } finally {
    await client.close();
  }
}

main().catch(() => {
  console.error("Database migration failed. Check the database configuration and migration files.");
  process.exitCode = 1;
});