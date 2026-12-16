"use client";

import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { ProjectStatus } from "@/data/projects";
import { BrandMark } from "./brand-logo";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export type RevealEffect = "rise" | "left" | "right" | "zoom" | "curtain";

export function Reveal({
  children,
  className,
  delay = 0,
  effect = "rise",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  effect?: RevealEffect;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("kp-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div
      ref={ref}
      data-effect={effect}
      style={{ "--kp-reveal-delay": `${delay}ms` } as React.CSSProperties}
      className={cn("kp-fade-up", className)}
    >
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "start",
  className,
  titleId,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "start" | "center";
  className?: string;
  titleId?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      <div
        className={cn(
          "mb-4 flex items-center gap-3",
          align === "center" && "justify-center",
        )}
      >
        <span className="kp-heading-rule h-px w-10 bg-sage-brand" aria-hidden />
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-sage-brand">
          {eyebrow}
        </span>
        <span className="kp-heading-rule h-px w-10 bg-sage-brand" aria-hidden />
      </div>
      <h2 id={titleId} className="font-display text-3xl leading-[1.15] text-slate-brand md:text-[2.6rem]">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-4 text-base leading-8 text-ink-secondary md:text-lg">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function Monogram({ className }: { className?: string }) {
  return <BrandMark className={cn("rounded-xl", className)} priority />;
}

type ButtonVariant = "primary" | "sage" | "outline" | "ghost" | "light";

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: "sm" | "md" | "lg" = "md",
  className?: string,
) {
  const base =
    "group inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50";
  const sizes = {
    sm: "px-4 py-2 text-xs",
    md: "px-6 py-3 text-sm",
    lg: "px-7 py-3.5 text-sm md:text-base",
  };
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-slate-brand text-white shadow-[0_8px_24px_-12px_rgba(35,51,66,0.55)] hover:-translate-y-0.5 hover:bg-slate-hover hover:shadow-[0_14px_30px_-12px_rgba(35,51,66,0.5)] active:translate-y-0",
    sage:
      "bg-sage-brand text-white shadow-[0_8px_24px_-12px_rgba(46,90,80,0.55)] hover:-translate-y-0.5 hover:bg-sage-hover hover:shadow-[0_14px_30px_-12px_rgba(46,90,80,0.45)] active:translate-y-0",
    outline:
      "border border-sage-border bg-white/70 text-sage-dark hover:-translate-y-0.5 hover:border-sage-brand hover:bg-sage-tint active:translate-y-0",
    ghost:
      "border border-transparent text-ink-secondary hover:border-card-border hover:bg-white hover:text-slate-brand",
    light:
      "border border-white/70 bg-white/90 text-slate-brand shadow-sm backdrop-blur hover:-translate-y-0.5 hover:bg-white active:translate-y-0",
  };
  return cn(base, sizes[size], variants[variant], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  arrow = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  arrow?: boolean;
}) {
  const { dir } = useI18n();
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  return (
    <button className={buttonClasses(variant, size, className)} {...props}>
      {children}
      {arrow ? (
        <Arrow
          className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
          aria-hidden
        />
      ) : null}
    </button>
  );
}

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: ProjectStatus;
  label: string;
  className?: string;
}) {
  const styles = {
    active: {
      bg: "bg-[#EAF5F0]",
      text: "text-[#1E6B4B]",
      dot: "bg-[#10B981]",
    },
    pre_sale: {
      bg: "bg-[#FEF6E7]",
      text: "text-[#9A6700]",
      dot: "bg-[#F59E0B]",
    },
    coming_soon: {
      bg: "bg-[#EBF5FF]",
      text: "text-[#1E5B94]",
      dot: "bg-[#0EA5E9]",
    },
    completed: {
      bg: "bg-[#EEF0F3]",
      text: "text-[#374151]",
      dot: "bg-[#64748B]",
    },
  }[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold",
        styles.bg,
        styles.text,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", styles.dot)} aria-hidden />
      {label}
    </span>
  );
}

export function Pill({
  active,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all duration-300",
        active
          ? "border-slate-brand bg-slate-brand text-white shadow-sm"
          : "border-card-border bg-white text-ink-secondary hover:-translate-y-0.5 hover:border-sage-border hover:text-slate-brand",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function FieldLabel({
  children,
  required,
  htmlFor,
}: {
  children: ReactNode;
  required?: boolean;
  htmlFor?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-semibold text-ink-secondary"
    >
      {children}
      {required ? <span className="ms-1 text-[#B45309]">*</span> : null}
    </label>
  );
}

export const inputClasses =
  "w-full rounded-xl border border-card-border bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-sage-brand focus:outline-none focus:ring-2 focus:ring-sage-tint";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-card-border bg-card shadow-[0_1px_0_rgba(30,41,59,0.02)]",
        className,
      )}
    >
      {children}
    </div>
  );
}