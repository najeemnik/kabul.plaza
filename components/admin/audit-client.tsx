"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, RefreshCw } from "lucide-react";
import { api, formatAdminDate, tError } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import { useAdmin } from "./admin-provider";
import {
  Button,
  EmptyState,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  Table,
  Td,
  Th,
} from "./ui";

interface AuditEvent {
  id: number;
  actorEmail: string | null;
  action: string;
  outcome: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export function AuditClient() {
  const { t, locale } = useAdminI18n();
  const { notify } = useAdmin();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ events: AuditEvent[] }>("/api/admin/audit-logs?limit=100");
      setEvents(result.events);
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setLoading(false);
    }
  }, [notify, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div>
      <PageHeader
        title={t("audit.title")}
        subtitle={t("audit.subtitle")}
        actions={
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
            {t("common.retry")}
          </Button>
        }
      />
      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : events.length === 0 ? (
        <EmptyState title={t("common.empty")} icon={<ClipboardList className="h-7 w-7" />} />
      ) : (
        <Table minWidth={900}>
          <thead>
            <tr>
              <Th>{t("audit.actor")}</Th>
              <Th>{t("audit.action")}</Th>
              <Th>{t("audit.outcome")}</Th>
              <Th>{t("audit.entity")}</Th>
              <Th>{t("common.date")}</Th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="hover:bg-panel/60">
                <Td className="max-w-56 truncate" dir="ltr">{event.actorEmail || "—"}</Td>
                <Td><code className="rounded-md bg-limestone px-2 py-1 text-[11px] text-slate-brand" dir="ltr">{event.action}</code></Td>
                <Td>
                  <StatusBadge
                    status={event.outcome}
                    label={event.outcome === "success" ? t("audit.success") : event.outcome === "denied" ? t("audit.denied") : t("audit.failure")}
                  />
                </Td>
                <Td className="text-xs" dir="ltr">
                  {event.entityType || "—"}{event.entityId ? ` · ${event.entityId}` : ""}
                </Td>
                <Td className="whitespace-nowrap text-xs">{formatAdminDate(event.createdAt, locale)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}