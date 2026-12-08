"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Building2,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  FileBarChart2,
  FolderKanban,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAdmin } from "./admin-provider";
import { BrandLockup } from "@/components/brand-logo";
import { adminRoleLabel, useAdminI18n, type AdminLocale } from "@/lib/admin/i18n";
import { hasPermission, type Permission } from "@/lib/rbac";
import { cn } from "./ui";

const NAV: {
  href: string;
  key: string;
  icon: typeof LayoutDashboard;
  permission: Permission;
}[] = [
  { href: "/admin/dashboard", key: "nav.dashboard", icon: LayoutDashboard, permission: "dashboard:view" },
  { href: "/admin/projects", key: "nav.projects", icon: FolderKanban, permission: "projects:read" },
  { href: "/admin/units", key: "nav.units", icon: Building2, permission: "units:read" },
  { href: "/admin/media", key: "nav.media", icon: Images, permission: "media:read" },
  { href: "/admin/content", key: "nav.content", icon: ScrollText, permission: "content:read" },
  { href: "/admin/visits", key: "nav.visits", icon: CalendarDays, permission: "inquiries:read" },
  { href: "/admin/inquiries", key: "nav.inquiries", icon: Inbox, permission: "inquiries:read" },
  { href: "/admin/reports", key: "nav.reports", icon: FileBarChart2, permission: "reports:view" },
  { href: "/admin/users", key: "nav.users", icon: Users, permission: "users:read" },
  { href: "/admin/audit", key: "nav.audit", icon: ClipboardList, permission: "audit:read" },
  { href: "/admin/settings", key: "nav.settings", icon: Settings, permission: "settings:read" },
  { href: "/admin/profile", key: "nav.profile", icon: UserCircle2, permission: "profile:write" },
];

const LOCALES: { code: AdminLocale; label: string }[] = [
  { code: "fa", label: "دری" },
  { code: "en", label: "EN" },
  { code: "ps", label: "پښتو" },
];

function Navigation({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { t } = useAdminI18n();
  const { user } = useAdmin();
  const items = NAV.filter((item) => hasPermission(user.role, item.permission));

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
              active
                ? "bg-sage-tint text-sage-dark"
                : "text-ink-secondary hover:bg-limestone hover:text-slate-brand",
            )}
          >
            <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-sage-brand" : "text-ink-muted")} aria-hidden />
            <span className="truncate">{t(item.key as never)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useAdminI18n();
  const { user, logout } = useAdmin();
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-divider px-5 py-5">
        <Link href="/admin/dashboard" onClick={onNavigate} className="block">
          <BrandLockup name={t("brand.name")} subtitle={t("brand.console")} />
        </Link>
      </div>
      <Navigation onNavigate={onNavigate} />
      <div className="border-t border-divider p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-panel p-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage-tint text-sage-dark">
            <ShieldCheck className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold text-slate-brand">
              {user.name || user.email}
            </span>
            <span className="block truncate text-[10px] text-ink-muted">
              {adminRoleLabel(user.role, t)}
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-secondary transition-colors hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          {t("common.logout")}
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);
  const { t, locale, setLocale } = useAdminI18n();
  const { user } = useAdmin();
  const pathname = usePathname();
  const current = NAV.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-72 border-e border-divider lg:block">
        <SidebarContent />
      </aside>

      {open ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label={t("common.closeMenu")}
            className="absolute inset-0 bg-slate-brand/45 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 w-[min(86vw,320px)] shadow-2xl">
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="lg:ps-72">
        <header className="sticky top-0 z-30 border-b border-divider bg-white/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-card-border text-ink-secondary lg:hidden"
                aria-label={t("common.openMenu")}
              >
                <Menu className="h-5 w-5" aria-hidden />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-brand">
                  {current ? t(current.key as never) : t("brand.console")}
                </p>
                <p className="hidden truncate text-[11px] text-ink-muted sm:block">
                  {user.name || user.email} · {adminRoleLabel(user.role, t)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="flex items-center rounded-full border border-card-border bg-white p-0.5" role="group" aria-label={t("common.language")}>
                {LOCALES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLocale(item.code)}
                    aria-pressed={locale === item.code}
                    className={cn(
                      "rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-colors",
                      locale === item.code
                        ? "bg-slate-brand text-white"
                        : "text-ink-muted hover:text-slate-brand",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <Link
                href="/"
                target="_blank"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-card-border bg-white px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-sage-brand hover:text-sage-brand sm:inline-flex"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                {t("login.backSite")}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] p-4 md:p-7">{children}</main>
      </div>

      {open ? (
        <button
          type="button"
          className="fixed end-4 top-4 z-[80] inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-brand shadow-lg lg:hidden"
          onClick={() => setOpen(false)}
          aria-label={t("common.closeMenu")}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

// Keep tree-shaking deterministic for icon imports used by navigation.
export { Building2, ClipboardList, FileBarChart2, FolderKanban, Images, Inbox, ScrollText, Settings, Users };