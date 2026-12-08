import { inArray } from "drizzle-orm";
import { getDb } from "./db";
import { siteSettings } from "./db/schema";
import {
  DEFAULT_SETTINGS,
  safeCurrency,
  safeLocalization,
  safeInstallmentPolicy,
  type PublicSettings,
} from "./settings-config";

/**
 * Server-side public settings with strict validation. Invalid historical rows
 * never take down the public website; safe built-in defaults are used instead.
 */
export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    const db = await getDb();
    const rows = await db
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(inArray(siteSettings.key, ["company", "localization", "currency", "installments"]));
    const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    const company = stored.company;
    return {
      company:
        company && typeof company === "object"
          ? {
              ...DEFAULT_SETTINGS.company,
              ...Object.fromEntries(
                Object.entries(company).filter(
                  ([key, value]) =>
                    ["companyName", "phone", "whatsapp", "email", "address"].includes(key) &&
                    typeof value === "string" &&
                    value.length <= 500,
                ),
              ),
            }
          : DEFAULT_SETTINGS.company,
      localization: safeLocalization(stored.localization),
      currency: safeCurrency(stored.currency),
      installments: safeInstallmentPolicy(stored.installments),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
