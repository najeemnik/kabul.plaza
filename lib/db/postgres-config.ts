import type { PoolConfig } from "pg";

/** Build the same connection configuration for the app and migration command. */
export function postgresPoolConfig(connectionString: string, max: number): PoolConfig {
  if (process.env.DATABASE_SSL === "true") {
    // pg applies URI parameters after Pool options. In particular sslmode=disable
    // or sslmode=no-verify could otherwise silently defeat DATABASE_SSL=true.
    const url = new URL(connectionString);
    for (const key of url.searchParams.keys()) {
      if (key.toLowerCase().startsWith("ssl") || key.toLowerCase() === "uselibpqcompat") {
        throw new Error("DATABASE_SSL=true cannot be combined with SSL parameters in DATABASE_URL; use NODE_EXTRA_CA_CERTS for a custom CA");
      }
    }
  }
  return {
    connectionString,
    max,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  };
}
