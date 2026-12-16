"use client";

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: string;
}

export class ApiError extends Error {
  status: number;
  fields?: { path: string; message: string }[];

  constructor(
    message: string,
    status: number,
    fields?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  skipAuthRedirect?: boolean;
}

export async function api<T = Record<string, unknown>>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers = new Headers({ Accept: "application/json" });
  let body: BodyInit | undefined;

  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  if (method !== "GET" && csrfToken) headers.set("x-csrf-token", csrfToken);

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body,
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", 0);
  }

  if (response.status === 401 && !options.skipAuthRedirect) {
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/admin/login")) {
      window.location.replace(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`);
    }
    throw new ApiError("UNAUTHORIZED", 401);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new ApiError("REQUEST_FAILED", response.status);
    return {} as T;
  }

  const payload = (await response.json()) as T & {
    ok?: boolean;
    error?: string;
    fields?: { path: string; message: string }[];
  };
  if (!response.ok || payload.ok === false) {
    throw new ApiError(payload.error || "REQUEST_FAILED", response.status, payload.fields);
  }
  return payload;
}

export async function refreshSession(): Promise<{
  user: AdminUser;
  csrfToken: string;
  expiresAt: string;
}> {
  const result = await api<{
    user: AdminUser;
    csrfToken: string;
    expiresAt: string;
  }>("/api/admin/auth/session", { method: "POST", body: {}, skipAuthRedirect: true });
  setCsrfToken(result.csrfToken);
  return result;
}

export async function login(
  email: string,
  password: string,
): Promise<{ user: AdminUser; csrfToken: string }> {
  const result = await api<{
    user: AdminUser;
    csrfToken: string;
    expiresAt: string;
  }>("/api/admin/auth/login", {
    method: "POST",
    body: { email, password },
    skipAuthRedirect: true,
  });
  setCsrfToken(result.csrfToken);
  return result;
}

export async function logout(): Promise<void> {
  await api("/api/admin/auth/logout", { method: "POST", body: {} });
  setCsrfToken(null);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.message === "NETWORK_ERROR") return "network";
    if (error.status === 401) return "unauthorized";
    return error.message;
  }
  return "error";
}

export function formatAdminDate(
  value: string | Date | null | undefined,
  locale: string,
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    if (locale === "en") {
      return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kabul" }).format(date);
    }
    // Chromium may not support ps-AF and silently fall back to English month
    // names. A numeric Kabul-local date avoids mixed-language output.
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kabul", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}/${part("month")}/${part("day")} ${part("hour")}:${part("minute")}`
      .replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
  } catch {
    return date.toISOString();
  }
}

export function formatNumber(
  value: number | null | undefined,
  locale: string,
): string {
  if (value === null || value === undefined) return "—";
  try {
    return new Intl.NumberFormat(
      locale === "en" ? "en-US" : locale === "ps" ? "ps-AF" : "fa-AF",
    ).format(value);
  } catch {
    return String(value);
  }
}

export function slugifyClient(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

export function localizedEmpty() {
  return { fa: "", en: "", ps: "" };
}

export function ensureLocalized(value: unknown): { fa: string; en: string; ps: string } {
  if (!value || typeof value !== "object") return localizedEmpty();
  const record = value as Record<string, unknown>;
  return {
    fa: typeof record.fa === "string" ? record.fa : "",
    en: typeof record.en === "string" ? record.en : "",
    ps: typeof record.ps === "string" ? record.ps : "",
  };
}

export function tError(error: unknown, t: (key: never) => string): string {
  const mapped = errorMessage(error);
  if (mapped === "network") return t("common.networkError" as never);
  if (mapped === "unauthorized") return t("common.unauthorized" as never);
  if (mapped === "error") return t("common.error" as never);
  if (error instanceof ApiError && error.status === 403) return t("common.noAccess" as never);
  if (error instanceof ApiError && error.status === 400) return t("common.invalid" as never);
  return t("common.error" as never);
}

export const statusOrder = [
  "new",
  "contacted",
  "in_progress",
  "completed",
  "rejected",
] as const;