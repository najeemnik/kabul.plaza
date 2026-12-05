"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import {
  api,
  logout as apiLogout,
  refreshSession,
  type AdminUser,
} from "@/lib/admin/client";
import { AdminI18nProvider, useAdminI18n } from "@/lib/admin/i18n";
import {
  DEFAULT_SETTINGS,
  formatCurrencyAmount,
  safeCurrency,
  type CurrencySettings,
} from "@/lib/settings-config";
import { cn } from "./ui";

type ToastTone = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface AdminContextValue {
  user: AdminUser;
  ready: boolean;
  currency: CurrencySettings;
  formatMoney: (value: number) => string;
  logout: () => Promise<void>;
  notify: (message: string, tone?: ToastTone) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  const { t } = useAdminI18n();
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-center gap-2 sm:inset-x-auto sm:end-5 sm:items-end">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            "pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-white p-4 text-sm shadow-xl sm:w-[380px]",
            toast.tone === "success" && "border-sage-border",
            toast.tone === "error" && "border-red-200",
            toast.tone === "info" && "border-sky-200",
          )}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-brand" aria-hidden />
          ) : toast.tone === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden />
          )}
          <p className="min-w-0 flex-1 leading-6 text-ink-secondary">{toast.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-ink-muted hover:text-slate-brand"
            aria-label={t("common.close")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}

function AdminProviderInner({
  user: initialUser,
  children,
}: {
  user: AdminUser;
  children: ReactNode;
}) {
  const { t, locale } = useAdminI18n();
  const [user, setUser] = useState<AdminUser>(initialUser);
  const [ready, setReady] = useState(false);
  const [currency, setCurrency] = useState<CurrencySettings>(
    DEFAULT_SETTINGS.currency,
  );
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public/content?locale=en", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          settings?: { currency?: unknown };
        };
      })
      .then((payload) => {
        if (payload?.settings?.currency) {
          setCurrency(safeCurrency(payload.settings.currency));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const formatMoney = useCallback(
    (value: number) => formatCurrencyAmount(value, locale, currency),
    [currency, locale],
  );

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((current) => [...current.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 5200);
    },
    [dismiss],
  );

  useEffect(() => {
    let active = true;
    refreshSession()
      .then((session) => {
        if (!active) return;
        setUser(session.user);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        window.location.replace("/admin/login");
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // The local session is cleared even if the network is unavailable.
    }
    window.location.replace("/admin/login");
  }, []);

  const value = useMemo(
    () => ({ user, ready, currency, formatMoney, logout, notify }),
    [user, ready, currency, formatMoney, logout, notify],
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-sage-brand border-t-transparent" aria-hidden />
          {t("common.loadingSession")}
        </div>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </AdminContext.Provider>
  );
}

export function AdminProvider({
  user,
  children,
}: {
  user: AdminUser;
  children: ReactNode;
}) {
  return (
    <AdminI18nProvider>
      <AdminProviderInner user={user}>{children}</AdminProviderInner>
    </AdminI18nProvider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error("useAdmin must be used within AdminProvider");
  return context;
}

export { api };

// Silence a lint rule about a value used only through typed API helpers.
export type { AdminUser };