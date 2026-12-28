import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { siteContent } from "@/lib/db/schema";
import { getPublicSettings } from "@/lib/public-settings";
import {
  clientIp,
  errorResponse,
  okResponse,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security";

export async function GET(request: NextRequest) {
  const limit = await rateLimit(`public-content:${clientIp(request)}`, {
    max: 120,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) return rateLimitResponse(limit);

  try {
    const settings = await getPublicSettings();
    const requestedLocale = request.nextUrl.searchParams.get("locale");
    const locale = requestedLocale ?? settings.localization.defaultLocale;
    if (!["fa", "en", "ps"].includes(locale)) {
      return errorResponse("Invalid locale", 400);
    }
    const db = await getDb();
    const contentRows = await db
      .select({ key: siteContent.key, value: siteContent.value })
      .from(siteContent)
      .where(and(eq(siteContent.locale, locale), eq(siteContent.published, true)));
    const content = Object.fromEntries(contentRows.map((row) => [row.key, row.value]));
    return okResponse({ locale, content, settings });
  } catch {
    return errorResponse("Unable to load content", 500);
  }
}