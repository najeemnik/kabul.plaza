"use client";

import {
  useEffect,
  useId,
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TdHTMLAttributes,
  type TextareaHTMLAttributes,
  type ThHTMLAttributes,
} from "react";
import { Loader2, X } from "lucide-react";
import { useAdminI18n } from "@/lib/admin/i18n";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "sage" | "outline" | "ghost" | "danger";

export function adminButton(
  variant: ButtonVariant = "primary",
  size: "sm" | "md" = "md",
  className?: string,
) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-55";
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm" };
  const variants = {
    primary: "bg-slate-brand text-white hover:bg-slate-hover shadow-sm",
    sage: "bg-sage-brand text-white hover:bg-sage-hover shadow-sm",
    outline: "border border-card-border bg-white text-ink-secondary hover:border-sage-brand hover:text-slate-brand",
    ghost: "text-ink-secondary hover:bg-limestone hover:text-slate-brand",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
  };
  return cn(base, sizes[size], variants[variant], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  return (
    <button className={adminButton(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

export const inputClass =
  "w-full rounded-xl border border-card-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/65 transition-colors focus:border-sage-brand focus:outline-none focus:ring-2 focus:ring-sage-tint disabled:bg-limestone";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, "min-h-24 leading-7", props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, "appearance-none", props.className)} />;
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const generatedId = useId();
  let targetId = htmlFor;
  // Existing callers often supply a single input without an id. Associate its
  // visible label automatically, including inputs inside a simple wrapper.
  const attachLabel = (nodes: ReactNode): ReactNode => Children.map(nodes, (node) => {
    if (!isValidElement(node) || targetId) return node;
    const element = node as ReactElement<{ id?: string; children?: ReactNode }>;
    if (element.type === Input || element.type === Select || element.type === Textarea ||
        element.type === "input" || element.type === "select" || element.type === "textarea") {
      targetId = element.props.id || generatedId;
      return cloneElement(element, { id: targetId });
    }
    if (typeof element.type === "string" && element.props.children) {
      return cloneElement(element, { children: attachLabel(element.props.children) });
    }
    return node;
  });
  const content = htmlFor ? children : attachLabel(children);
  return (
    <div className={className}>
      <label htmlFor={targetId} className="mb-1.5 block text-xs font-semibold text-ink-secondary">
        {label}
        {required ? <span className="ms-1 text-[#B45309]">*</span> : null}
      </label>
      {content}
      {hint ? <p className="mt-1.5 text-[11px] leading-5 text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink-secondary">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-card-border text-sage-brand focus:ring-sage-tint"
      />
      <span>{label}</span>
    </label>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-card-border bg-white shadow-[0_1px_0_rgba(30,41,59,0.02)]", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-brand md:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-3xl text-sm leading-7 text-ink-secondary">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "sage",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "sage" | "slate" | "amber" | "sky" | "rose";
}) {
  const tones = {
    sage: "bg-sage-tint text-sage-dark",
    slate: "bg-slate-brand/10 text-slate-brand",
    amber: "bg-[#FEF6E7] text-[#9A6700]",
    sky: "bg-[#EBF5FF] text-[#1E5B94]",
    rose: "bg-[#FFF1F2] text-[#BE123C]",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-muted">{label}</p>
          <p className="nums-latin mt-2 text-2xl font-bold text-slate-brand md:text-3xl">{value}</p>
          {hint ? <p className="mt-1.5 text-[11px] text-ink-muted">{hint}</p> : null}
        </div>
        {icon ? <span className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tones[tone])}>{icon}</span> : null}
      </div>
    </Card>
  );
}

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: ReactNode;
  tone?: "sage" | "amber" | "sky" | "slate" | "rose" | "green";
  className?: string;
}) {
  const tones = {
    sage: "bg-sage-tint text-sage-dark",
    amber: "bg-[#FEF6E7] text-[#9A6700]",
    sky: "bg-[#EBF5FF] text-[#1E5B94]",
    slate: "bg-[#EEF0F3] text-[#475569]",
    rose: "bg-[#FFF1F2] text-[#BE123C]",
    green: "bg-[#EAF5F0] text-[#1E6B4B]",
  };
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold", tones[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const tone =
    status === "active" || status === "available" || status === "success" || status === "completed" || status === "published"
      ? "green"
      : status === "presale" || status === "reserved" || status === "contacted" || status === "in_progress" || status === "pending"
        ? "amber"
        : status === "soon" || status === "new"
          ? "sky"
          : status === "rejected" || status === "failure" || status === "denied" || status === "archived"
            ? "rose"
            : "slate";
  return <Badge tone={tone}>{label}</Badge>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} aria-hidden />;
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-ink-muted">
      <Spinner className="h-5 w-5" />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  action,
  icon,
}: {
  title: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-sage-border bg-sage-surface p-8 text-center">
      {icon ? <div className="mb-3 text-sage-brand">{icon}</div> : null}
      <p className="text-sm font-semibold text-ink-secondary">{title}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = "lg",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg" | "xl";
}) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-brand/45 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn("max-h-[94vh] w-full overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl", widths[size])}
      >
        <div className="flex items-center justify-between gap-4 border-b border-divider px-5 py-4">
          <h2 id={titleId} className="text-base font-bold text-slate-brand">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-limestone hover:text-slate-brand"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="kp-scrollbar max-h-[calc(94vh-65px)] overflow-y-auto p-5 md:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Table({
  children,
  minWidth = 760,
}: {
  children: ReactNode;
  minWidth?: number;
}) {
  return (
    <div className="kp-scrollbar overflow-x-auto rounded-2xl border border-card-border bg-white">
      <table className="w-full border-collapse text-start text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  className,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      {...props}
      className={cn("border-b border-divider bg-panel px-4 py-3 text-start text-[11px] font-bold uppercase tracking-wide text-ink-muted", className)}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      {...props}
      className={cn("border-b border-divider px-4 py-3 align-middle text-ink-secondary last:border-b-0", className)}
    >
      {children}
    </td>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const { t } = useAdminI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-xs text-ink-muted">
      <span className="nums-latin">
        {page + 1} / {pages} · {total}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          {t("common.previous")}
        </Button>
        <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}