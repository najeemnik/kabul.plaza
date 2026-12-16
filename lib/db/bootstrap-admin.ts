import { loadEnvConfig } from "@next/env";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { writeAuditLog } from "../audit";
import { deleteAllAdminSessions, hashPassword } from "../auth";
import { closeDb, getDb } from "./index";
import { adminUsers } from "./schema";

loadEnvConfig(process.cwd());

const CredentialsSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z
    .string()
    .min(12)
    .max(128)
    .regex(/[A-Za-z]/, "Password must include a letter")
    .regex(/[0-9]/, "Password must include a number")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "Password must be at most 72 UTF-8 bytes"),
});

async function main() {
  const parsed = CredentialsSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    console.error(
      "Set ADMIN_EMAIL and a strong ADMIN_PASSWORD (12+ characters with letters and numbers) before running this command.",
    );
    process.exitCode = 1;
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email))
    .limit(1);

  if (existing && process.env.ADMIN_RESET_PASSWORD !== "true") {
    console.error(
      "An administrator with this email already exists. Set ADMIN_RESET_PASSWORD=true only if you intend to replace its password.",
    );
    process.exitCode = 1;
    return;
  }

  if (existing) {
    await db
      .update(adminUsers)
      .set({
        passwordHash,
        passwordChangedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(adminUsers.id, existing.id));
    await deleteAllAdminSessions(existing.id);
    await writeAuditLog({
      action: "admin.bootstrap.password_reset",
      outcome: "success",
      actorUserId: existing.id,
      actorEmail: email,
    });
    console.log("Administrator password updated and existing sessions revoked.");
    return;
  }

  const [created] = await db
    .insert(adminUsers)
    .values({ email, passwordHash, role: "super_admin", name: email.split("@")[0] })
    .returning({ id: adminUsers.id });

  await writeAuditLog({
    action: "admin.bootstrap.created",
    outcome: "success",
    actorUserId: created?.id ?? null,
    actorEmail: email,
  });
  console.log("Administrator account created successfully.");
}

main()
  .catch(() => {
    console.error(
      "Administrator bootstrap failed. Ensure database migrations have been applied and the environment is configured.",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });