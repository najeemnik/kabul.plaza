"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { KeyRound, Pencil, Plus, ShieldCheck, UserRound, UserX } from "lucide-react";
import { api, formatAdminDate, tError } from "@/lib/admin/client";
import { useAdminI18n } from "@/lib/admin/i18n";
import { hasPermission, ROLES } from "@/lib/rbac";
import { useAdmin } from "./admin-provider";
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
} from "./ui";

interface StaffRow {
  id: number;
  email: string;
  name: string;
  role: string;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

type FormState = {
  name: string;
  email: string;
  password: string;
  role: (typeof ROLES)[number];
  active: boolean;
};

const emptyForm = (): FormState => ({
  name: "",
  email: "",
  password: "",
  role: "viewer",
  active: true,
});

export function UsersClient() {
  const { t, locale } = useAdminI18n();
  const { notify, user } = useAdmin();
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const canManage = hasPermission(user.role, "users:manage");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ users: StaffRow[] }>("/api/admin/users");
      setUsers(result.users);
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

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setOpen(true);
  }

  function openEdit(row: StaffRow) {
    setEditing(row);
    setForm({
      name: row.name,
      email: row.email,
      password: "",
      role: row.role as FormState["role"],
      active: row.active,
    });
    setOpen(true);
  }

  function close() {
    if (!saving) setOpen(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const body: Record<string, unknown> = {
          name: form.name,
          role: form.role,
          active: form.active,
        };
        if (form.password) body.password = form.password;
        await api(`/api/admin/users/${editing.id}`, { method: "PATCH", body });
        notify(t("common.updated"), "success");
      } else {
        await api("/api/admin/users", {
          method: "POST",
          body: {
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role,
            active: form.active,
          },
        });
        notify(t("common.created"), "success");
      }
      setOpen(false);
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(row: StaffRow) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    try {
      await api(`/api/admin/users/${row.id}`, { method: "DELETE", body: {} });
      notify(t("common.updated"), "success");
      await load();
    } catch (error) {
      notify(tError(error, t as never), "error");
    }
  }

  return (
    <div>
      <PageHeader
        title={t("users.title")}
        subtitle={t("users.subtitle")}
        actions={canManage ? <Button onClick={openCreate}><Plus className="h-4 w-4" />{t("users.new")}</Button> : null}
      />

      <div className="mb-5 rounded-2xl border border-sage-border bg-sage-tint p-4 text-xs leading-6 text-sage-dark">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>{t("users.roleHelp")}</p>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label={t("common.loading")} />
      ) : users.length === 0 ? (
        <EmptyState title={t("users.noUsers")} icon={<UserRound className="h-7 w-7" />} />
      ) : (
        <Table minWidth={900}>
          <thead>
            <tr>
              <Th>{t("users.name")}</Th>
              <Th>{t("common.email")}</Th>
              <Th>{t("common.role")}</Th>
              <Th>{t("common.status")}</Th>
              <Th>{t("users.lastLogin")}</Th>
              {canManage ? <Th>{t("common.actions")}</Th> : null}
            </tr>
          </thead>
          <tbody>
            {users.map((row) => (
              <tr key={row.id} className="hover:bg-panel/60">
                <Td>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage-tint text-sage-dark">
                      <UserRound className="h-4 w-4" />
                    </span>
                    <span className="font-bold text-slate-brand">{row.name}</span>
                  </div>
                </Td>
                <Td dir="ltr" className="nums-latin">{row.email}</Td>
                <Td><Badge tone={row.role === "super_admin" ? "sage" : "slate"}>{t(`users.role.${row.role}` as never)}</Badge></Td>
                <Td>
                  <Badge tone={row.active ? "green" : "rose"}>
                    {row.active ? t("common.active") : t("common.inactive")}
                  </Badge>
                </Td>
                <Td className="text-xs">{formatAdminDate(row.lastLoginAt, locale)}</Td>
                {canManage ? (
                  <Td>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-card-border text-ink-muted hover:border-sage-brand hover:text-sage-brand"
                        aria-label={t("common.edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {row.id !== user.id && row.active ? (
                        <button
                          type="button"
                          onClick={() => void deactivate(row)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label={t("users.deactivate")}
                        >
                          <UserX className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </Td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal open={open} onClose={close} title={editing ? t("users.edit") : t("users.new")} size="md">
        <form onSubmit={submit} className="space-y-5">
          <Field label={t("users.name")} required>
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={160} />
          </Field>
          <Field label={t("common.email")} required>
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
              maxLength={200}
              dir="ltr"
              disabled={Boolean(editing)}
            />
          </Field>
          <Field label={editing ? t("users.newPassword") : t("users.password")} required={!editing} hint="12+ · A–Z · 0–9">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
              <Input
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                required={!editing}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                className="ps-10"
                dir="ltr"
              />
            </div>
          </Field>
          <Field label={t("common.role")} required>
            <Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as FormState["role"] })}>
              {ROLES.map((role) => <option key={role} value={role}>{t(`users.role.${role}` as never)}</option>)}
            </Select>
          </Field>
          <Checkbox label={t("common.active")} checked={form.active} onChange={(active) => setForm({ ...form, active })} />
          {editing?.id === user.id ? (
            <p className="rounded-xl bg-limestone p-3 text-[11px] leading-6 text-ink-muted">
              {t("common.noAccess")}
            </p>
          ) : null}
          <div className="flex justify-end gap-3 border-t border-divider pt-5">
            <Button type="button" variant="outline" onClick={close} disabled={saving}>{t("common.cancel")}</Button>
            <Button type="submit" variant="sage" disabled={saving}>{saving ? t("common.saving") : t("common.save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}