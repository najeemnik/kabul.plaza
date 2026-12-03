import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DB = ReturnType<typeof drizzleNodePg<typeof schema>>;

let dbPromise: Promise<DB> | null = null;

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS land_registrations (
  id SERIAL PRIMARY KEY,
  program_type TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  area_sqm INTEGER NOT NULL,
  allowed_floors INTEGER,
  frontage_tier TEXT,
  deed_status TEXT,
  message TEXT,
  locale TEXT NOT NULL DEFAULT 'fa',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS portal_requests (
  id SERIAL PRIMARY KEY,
  request_type TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  agency TEXT,
  subject TEXT,
  warranty_term TEXT,
  message TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'fa',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_land_created_at ON land_registrations (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_portal_created_at ON portal_requests (created_at DESC);
`;

async function init(): Promise<DB> {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString) {
    const pool = new Pool({
      connectionString,
      max: 5,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    });
    const db = drizzleNodePg(pool, { schema });
    await pool.query(BOOTSTRAP_SQL);
    return db as unknown as DB;
  }

  const dataDir = process.env.PGLITE_DATA_DIR || "./.pglite";
  const client = new PGlite(dataDir);
  await client.waitReady;
  await client.exec(BOOTSTRAP_SQL);
  return drizzlePglite(client, { schema }) as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!dbPromise) {
    dbPromise = init().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

export { schema };