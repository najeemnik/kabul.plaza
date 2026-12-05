import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { closeDb } from "../lib/db";
import { expireDueReservations } from "../lib/sales/workflow";

// This worker must run as a supervised singleton or replicated worker service;
// row locks make concurrent instances safe. Never share a PGlite directory with
// another process. The interval is deliberately bounded to prevent busy loops.
const interval = Number(process.env.EXPIRY_WORKER_INTERVAL_SECONDS || "30");
if (!process.env.DATABASE_URL || !Number.isInteger(interval) || interval < 5 || interval > 3600) {
  console.error("Expiry worker requires PostgreSQL DATABASE_URL and an interval from 5 to 3600 seconds.");
  process.exit(1);
}
let stopping = false;
let wake: (() => void) | undefined;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { stopping = true; wake?.(); });
async function run() {
  while (!stopping) {
    try {
      const result = await expireDueReservations();
      if (result.batchSize && !result.expired) console.error("Expired reservation batch made no progress; inspect inventory consistency.");
      if (result.expired) console.log(`Expired ${result.expired} reservations`);
      if (result.batchSize === 100 && result.expired > 0) continue;
    } catch {
      // Do not print driver errors: they may include connection credentials.
      console.error("Reservation expiry batch failed; retrying.");
    }
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, interval * 1000);
      wake = () => { clearTimeout(timer); resolve(); };
    });
    wake = undefined;
  }
  await closeDb();
}
run().catch(async () => { console.error("Expiry worker stopped unexpectedly."); await closeDb(); process.exitCode = 1; });
