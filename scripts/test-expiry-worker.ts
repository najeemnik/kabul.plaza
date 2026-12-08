import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../lib/db";
import { adminUsers, customers, projects, reservations, unitEvents, units } from "../lib/db/schema";
import { expireDueReservations } from "../lib/sales/workflow";

async function main() {
const temp = await mkdtemp(path.join(tmpdir(), "kp-expiry-"));
process.env.DATABASE_URL = "";
process.env.PGLITE_DATA_DIR = temp;
process.env.DB_AUTO_MIGRATE = "true";
try {
  const db = await getDb();
  const [project] = await db.select().from(projects).where(eq(projects.code, "KP-101"));
  const [user] = await db.insert(adminUsers).values({ email: "expiry@test.invalid", passwordHash: "test" }).returning();
  const [customer] = await db.insert(customers).values({ name: "Test", phone: "123456" }).returning();
  const inserted = await db.insert(units).values(Array.from({ length: 101 }, (_, index) => ({ projectId: project.id, code: `EXPIRY-${index}`, floor: 1, areaSqm: 100, status: "reserved" }))).returning();
  await db.insert(reservations).values(inserted.map(unit => ({ unitId: unit.id, customerId: customer.id, assignedTo: user.id, expiresAt: new Date("2000-01-01T00:00:00Z") })));
  const first = await expireDueReservations();
  const second = await expireDueReservations();
  const third = await expireDueReservations();
  assert.deepEqual([first.expired, second.expired, third.expired], [100, 1, 0]);
  const events = await db.select().from(unitEvents).where(eq(unitEvents.kind, "reservation.expired"));
  assert.equal(events.length, 101);
  assert.ok(events.every(event => event.actorId === null));
  assert.equal((await db.select().from(units).where(eq(units.status, "reserved"))).length, 0);
  console.log("Automatic expiry batch logic, actor and idempotence passed (PGlite).");
} finally {
  await closeDb();
  await rm(temp, { recursive: true, force: true });
}

}
main().catch(error => { console.error(error); process.exitCode = 1; });
