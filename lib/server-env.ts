const MIN_SECRET_LENGTH = 32;
const LOCAL_DEVELOPMENT_SECRET =
  "kabul-plaza-local-development-secret-not-for-production";

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getSecuritySecret(): string {
  const configured = process.env.SECURITY_SECRET?.trim();
  if (configured && configured.length >= MIN_SECRET_LENGTH) return configured;

  if (isProduction()) {
    throw new Error("SECURITY_SECRET must contain at least 32 characters");
  }

  return LOCAL_DEVELOPMENT_SECRET;
}

export function getSessionTtlSeconds(): number {
  const configured = Number(process.env.ADMIN_SESSION_TTL_HOURS ?? 8);
  const hours = Number.isFinite(configured)
    ? Math.min(24, Math.max(1, configured))
    : 8;
  return Math.round(hours * 60 * 60);
}

export function getSessionIdleMinutes(): number {
  const configured = Number(process.env.ADMIN_SESSION_IDLE_MINUTES ?? 60);
  return Number.isFinite(configured)
    ? Math.min(24 * 60, Math.max(5, Math.round(configured)))
    : 60;
}

export function trustsProxyHeaders(): boolean {
  return process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";
}