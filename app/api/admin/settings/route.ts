import { NextRequest } from "next/server";
import { actor, guardApi } from "@/lib/admin/guard";
import { SettingsInputSchema } from "@/lib/admin/validators";
import { writeAuditLog } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";
import { DEFAULT_SETTINGS } from "@/lib/settings-config";
import { errorResponse, okResponse, parseJsonBody } from "@/lib/security";

export { DEFAULT_SETTINGS };

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "settings:read");
  if (!guard.ok) return guard.response;
  try {
    const db = await getDb();
    const rows = await db.select().from(siteSettings);
    const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    return okResponse({
      settings: { ...DEFAULT_SETTINGS, ...stored },
      defaults: DEFAULT_SETTINGS,
    });
  } catch {
    return errorResponse("Unable to load settings", 500);
  }
}

export async function PUT(request: NextRequest) {
  const guard = await guardApi(request, "settings:write", { mutation: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBody(request, 20_000);
  if (!body.ok) return body.response;
  const parsed = SettingsInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Validation failed", 400, {
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (
    parsed.data.key === "localization" &&
    !parsed.data.value.enabledLocales.includes(parsed.data.value.defaultLocale)
  ) {
    return errorResponse("Default language must be enabled", 400);
  }

  try {
    const db = await getDb();
    await db
      .insert(siteSettings)
      .values({
        key: parsed.data.key,
        value: parsed.data.value,
        updatedBy: guard.session.userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: parsed.data.value,
          updatedBy: guard.session.userId,
          updatedAt: new Date(),
        },
      });
    await writeAuditLog({
      action: "admin.settings.update",
      outcome: "success",
      ...actor(guard.session),
      entityType: "settings",
      entityId: parsed.data.key,
      request,
    });
    return okResponse({ saved: true });
  } catch {
    return errorResponse("Unable to save settings", 500);
  }
}