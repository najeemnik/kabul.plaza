import type { NextRequest } from "next/server";
import { getDb } from "./db";
import { auditLogs } from "./db/schema";
import { clientIp, hashIdentifier, sanitizeString } from "./security";

const SENSITIVE_KEY =
  /(password|passwd|token|secret|authorization|cookie|credential|api[-_]?key)/i;

export type AuditOutcome = "success" | "failure" | "denied";

export interface AuditEvent {
  action: string;
  outcome: AuditOutcome;
  request?: NextRequest;
  actorUserId?: number | null;
  actorEmail?: string | null;
  entityType?: string | null;
  entityId?: string | number | null;
  metadata?: Record<string, unknown> | null;
}

function cleanMetadata(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return sanitizeString(value).slice(0, 500);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (depth >= 3) return "[truncated]";

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((entry) => cleanMetadata(entry, depth + 1));
  }

  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value).slice(0, 50)) {
      output[key] = SENSITIVE_KEY.test(key)
        ? "[redacted]"
        : cleanMetadata(entry, depth + 1);
    }
    return output;
  }

  return null;
}

export async function writeAuditLog(event: AuditEvent): Promise<void> {
  try {
    const db = await getDb();
    const metadata = event.metadata
      ? (cleanMetadata(event.metadata) as Record<string, unknown>)
      : null;

    await db.insert(auditLogs).values({
      actorUserId: event.actorUserId ?? null,
      actorEmail: event.actorEmail
        ? sanitizeString(event.actorEmail).toLowerCase().slice(0, 200)
        : null,
      action: sanitizeString(event.action).slice(0, 120),
      outcome: event.outcome,
      entityType: event.entityType
        ? sanitizeString(event.entityType).slice(0, 80)
        : null,
      entityId:
        event.entityId === null || event.entityId === undefined
          ? null
          : String(event.entityId).slice(0, 80),
      ipHash: event.request ? hashIdentifier(clientIp(event.request)) : null,
      metadata,
    });
  } catch {
    // Audit logging must not expose internals or break the primary request.
  }
}

export { cleanMetadata as sanitizeAuditMetadata };