import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";

type DB = ReturnType<typeof drizzleNodePg<typeof schema>>;
export type DatabaseProvider = "postgresql" | "pglite";

let dbPromise: Promise<DB> | null = null;
let closeConnection: (() => Promise<void>) | null = null;

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "lib/db/migrations");

async function init(): Promise<DB> {
  const connectionString = process.env.DATABASE_URL;

  if (connectionString) {
    const pool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    });
    const db = drizzleNodePg(pool, { schema });

    if (process.env.DB_AUTO_MIGRATE === "true") {
      await migrateNodePg(db, { migrationsFolder: MIGRATIONS_FOLDER });
    }

    closeConnection = async () => {
      await pool.end();
    };
    return db as unknown as DB;
  }

  const dataDir = process.env.PGLITE_DATA_DIR || "./.pglite";
  const client = new PGlite(dataDir);
  await client.waitReady;
  const db = drizzlePglite(client, { schema });

  if (process.env.DB_AUTO_MIGRATE === "true") {
    await migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }

  closeConnection = async () => {
    await client.close();
  };
  return db as unknown as DB;
}

export function getDatabaseProvider(): DatabaseProvider {
  return process.env.DATABASE_URL ? "postgresql" : "pglite";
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

export async function closeDb(): Promise<void> {
  if (closeConnection) await closeConnection();
  closeConnection = null;
  dbPromise = null;
}

export { schema };