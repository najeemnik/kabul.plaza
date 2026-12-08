import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as schema from "./schema";
import { postgresPoolConfig } from "./postgres-config";

type DB = ReturnType<typeof drizzleNodePg<typeof schema>>;
export type DatabaseProvider = "postgresql" | "pglite";

// Next.js may bundle route handlers and server components separately in one
// process. Share the connection across bundles; multiple PGlite instances
// pointing at the same directory do not share live transaction state.
const globalDb = globalThis as typeof globalThis & {
  __kabulPlazaDb?: { promise: Promise<DB> | null; close: (() => Promise<void>) | null };
};
const state = globalDb.__kabulPlazaDb ??= { promise: null, close: null };

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "lib/db/migrations");

async function init(): Promise<DB> {
  const connectionString = process.env.DATABASE_URL;

  if (connectionString) {
    const pool = new Pool(postgresPoolConfig(connectionString, 5));
    const db = drizzleNodePg(pool, { schema });

    if (process.env.DB_AUTO_MIGRATE === "true") {
      await migrateNodePg(db, { migrationsFolder: MIGRATIONS_FOLDER });
    }

    state.close = async () => {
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

  state.close = async () => {
    await client.close();
  };
  return db as unknown as DB;
}

export function getDatabaseProvider(): DatabaseProvider {
  return process.env.DATABASE_URL ? "postgresql" : "pglite";
}

export function getDb(): Promise<DB> {
  if (!state.promise) {
    state.promise = init().catch((error) => {
      state.promise = null;
      throw error;
    });
  }
  return state.promise;
}

export async function closeDb(): Promise<void> {
  if (state.close) await state.close();
  state.close = null;
  state.promise = null;
}

export { schema };