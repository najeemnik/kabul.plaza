import assert from "node:assert/strict";
import { Client } from "pg";
import { postgresPoolConfig } from "../lib/db/postgres-config";

process.env.DATABASE_SSL = "true";
for (const query of ["sslmode=disable", "sslmode=no-verify", "ssl=0", "uselibpqcompat=true", "sslrootcert=/tmp/ca.pem"]) {
  assert.throws(() => postgresPoolConfig(`postgresql://user:pass@db.example/test?${query}`, 1));
}
const strict = postgresPoolConfig("postgresql://user:pass@db.example/test?application_name=kp", 1);
const client = new Client(strict);
assert.deepEqual((client as unknown as { connectionParameters: { ssl: unknown } }).connectionParameters.ssl, { rejectUnauthorized: true });
process.env.DATABASE_SSL = "false";
assert.equal(postgresPoolConfig("postgresql://user:pass@localhost/test", 1).ssl, undefined);
console.log("PostgreSQL SSL configuration checks passed (no server connection tested).");
