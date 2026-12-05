"use client";
import { useSyncExternalStore } from "react";
const key = "kp-comparison-v1";
const event = "kp-comparison-change";
const empty = "[]";
let fallback = empty;
let storageBlocked = false;
function read() { if (storageBlocked) return fallback; try { return window.localStorage.getItem(key) || empty; } catch { storageBlocked = true; return fallback; } }
function subscribe(callback: () => void) { window.addEventListener("storage", callback); window.addEventListener(event, callback); return () => { window.removeEventListener("storage", callback); window.removeEventListener(event, callback); }; }
export function parseIds(raw: string | null): number[] {
  if (!raw) return [];
  const parts = raw.split(",");
  if (parts.length > 4 || parts.some(x => !/^[1-9]\d{0,9}$/.test(x) || Number(x) > 2147483647)) return [];
  const ids = parts.map(Number); return new Set(ids).size === ids.length ? ids : [];
}
function normalize(value: string) { try { const data: unknown = JSON.parse(value); if (!Array.isArray(data)) return []; return parseIds(data.join(",")); } catch { return []; } }
export function writeIds(ids: number[]) { const normalized = parseIds(ids.join(",")); fallback = JSON.stringify(normalized); try { if (!storageBlocked) window.localStorage.setItem(key, fallback); } catch { storageBlocked = true; } window.dispatchEvent(new Event(event)); }
export function useCompareIds() { const snapshot = useSyncExternalStore(subscribe, read, () => empty); return normalize(snapshot); }
