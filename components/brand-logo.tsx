import Image from "next/image";
import { cn } from "@/lib/utils-cn";

/** Transparent, high-resolution Kabul Plaza emblem extracted from the client artwork. */
export function BrandMark({
  className,
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden",
        className,
      )}
      aria-hidden
    >
      <Image
        src="/brand/kabul-plaza-v2-mark-512.webp"
        alt=""
        fill
        priority={priority}
        sizes="64px"
        className="object-contain"
      />
    </span>
  );
}

/** Full Kabul Plaza signature, including the wordmark. */
export function BrandFull({
  className,
  priority = false,
  sizes = "(max-width: 768px) 240px, 360px",
}: {
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <span className={cn("relative inline-block", className)}>
      <Image
        src="/brand/kabul-plaza-v2-logo-web.webp"
        alt="Kabul Plaza"
        width={1100}
        height={453}
        priority={priority}
        sizes={sizes}
        className="h-auto w-full object-contain"
      />
    </span>
  );
}

export function BrandLockup({
  name,
  subtitle,
  compact = false,
  tone = "light",
  className,
  markClassName,
  priority = false,
}: {
  name: string;
  subtitle: string;
  compact?: boolean;
  tone?: "light" | "dark";
  className?: string;
  markClassName?: string;
  priority?: boolean;
}) {
  return (
    <span className={cn("flex min-w-0 items-center gap-3", className)}>
      <BrandMark
        priority={priority}
        className={cn(
          compact ? "h-9 w-9 rounded-lg" : "h-11 w-11 rounded-xl",
          tone === "dark" && "bg-white/95 p-1 shadow-sm ring-1 ring-white/30",
          markClassName,
        )}
      />
      <span className="min-w-0">
        <span
          className={cn(
            "block truncate font-display text-base font-bold leading-tight",
            tone === "dark" ? "text-white" : "text-slate-brand",
          )}
        >
          {name}
        </span>
        <span
          className={cn(
            "block truncate text-[9px] font-semibold uppercase tracking-[0.2em]",
            tone === "dark" ? "text-white/60" : "text-ink-muted",
          )}
        >
          {subtitle}
        </span>
      </span>
    </span>
  );
}