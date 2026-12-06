import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { hash as bcryptHash } from "bcryptjs";
import { NextRequest } from "next/server";
import { hashPassword, verifyPassword, registerFailedLogin, createAdminSession } from "../lib/auth";
import { closeDb, getDb } from "../lib/db";
import { adminUsers } from "../lib/db/schema";
import { parseJsonBody, rateLimit, readLimitedBody } from "../lib/security";

async function main() {
  const temp = await mkdtemp(path.join(tmpdir(), "kp-security-"));
  process.env.DATABASE_URL = ""; process.env.PGLITE_DATA_DIR = temp;
  process.env.DB_AUTO_MIGRATE = "true"; process.env.SECURITY_SECRET = "isolated-security-test-secret-not-for-production";
  try {
    const longPassword = `${"A".repeat(72)}first1`;
    const modernHash = await hashPassword(longPassword);
    assert.equal(await verifyPassword(longPassword, modernHash), true);
    assert.equal(await verifyPassword(`${"A".repeat(72)}other2`, modernHash), false);
    const legacyHash = await bcryptHash("LegacyPassword123", 4);
    assert.equal(await verifyPassword("LegacyPassword123", legacyHash), true);
    const legacyLong = await bcryptHash(longPassword, 4);
    assert.equal(await verifyPassword(longPassword, legacyLong), false);
    const db = await getDb();
    const [user] = await db.insert(adminUsers).values({ email: "lock-test@example.invalid", passwordHash: "fixture-only" }).returning();
    await Promise.all(Array.from({ length: 5 }, () => registerFailedLogin(user.id)));
    let [row] = await db.select().from(adminUsers).where(eq(adminUsers.id, user.id));
    assert.ok(row.lockedUntil && row.lockedUntil.getTime() > Date.now());
    const originalLock = row.lockedUntil.getTime();
    await registerFailedLogin(user.id);
    [row] = await db.select().from(adminUsers).where(eq(adminUsers.id, user.id));
    assert.equal(row.lockedUntil?.getTime(), originalLock, "a further failed attempt must not unlock the account");
    const loginRequest = new NextRequest("http://localhost/test");
    assert.equal(await createAdminSession(user.id, loginRequest, "fixture-only"), null, "locked account cannot create a session");
    await db.update(adminUsers).set({ lockedUntil: new Date(Date.now() - 1000) }).where(eq(adminUsers.id, user.id));
    assert.equal(await createAdminSession(user.id, loginRequest, "stale-hash"), null, "stale password must not create a session");
    assert.ok(await createAdminSession(user.id, loginRequest, "fixture-only"));
    [row] = await db.select().from(adminUsers).where(eq(adminUsers.id, user.id));
    assert.equal(row.lockedUntil, null); assert.equal(row.failedLoginAttempts, 0);
    assert.equal((await rateLimit("security-fixture", { max: 2, windowMs: 60000 })).ok, true);
    assert.equal((await rateLimit("security-fixture", { max: 2, windowMs: 60000 })).ok, true);
    assert.equal((await rateLimit("security-fixture", { max: 2, windowMs: 60000 })).ok, false);

    const request = (chunks: Uint8Array[], headers: Record<string, string> = {}) => {
      let index = 0;
      const body = new ReadableStream<Uint8Array>({ pull(controller) { if (index < chunks.length) controller.enqueue(chunks[index++]); else controller.close(); } });
      return new NextRequest("http://localhost/test", { method: "POST", headers, body, duplex: "half" } as ConstructorParameters<typeof NextRequest>[1]);
    };
    const encoder = new TextEncoder();
    const json = await parseJsonBody(request([encoder.encode('{"name":"'), encoder.encode('آزمایش"}')]), 128);
    assert.ok(json.ok); assert.deepEqual(json.data, { name: "آزمایش" });
    const over = await parseJsonBody(request([encoder.encode('x'.repeat(64)), encoder.encode('x'.repeat(65))]), 128);
    assert.equal(over.ok, false); if (!over.ok) assert.equal(over.response.status, 413);
    const multipartOver = await readLimitedBody(request([new Uint8Array(100), new Uint8Array(29)], { "content-type": "multipart/form-data; boundary=test" }), 128);
    assert.equal(multipartOver.ok, false); if (!multipartOver.ok) assert.equal(multipartOver.response.status, 413);
    const malformed = await parseJsonBody(request([new Uint8Array([0xff, 0xff])]), 128);
    assert.equal(malformed.ok, false); if (!malformed.ok) assert.equal(malformed.response.status, 400);
    const declared = await readLimitedBody(request([encoder.encode("a")], { "content-length": "129" }), 128);
    assert.equal(declared.ok, false); if (!declared.ok) assert.equal(declared.response.status, 413);
    console.log("Security password truncation, lockout, atomic failures, rate limiting and bounded streamed bodies passed (PGlite).");
  } finally { await closeDb(); await rm(temp, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
