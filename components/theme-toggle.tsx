"use client";

import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "./ui";

/**
 * A small day/night instrument rather than a bulky switch. The fine orbital
 * ring turns slowly while the two luminaries exchange places inside it.
 */
export function ThemeToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const dark = theme === "dark";
  const label = dark ? t("nav.themeLight") : t("nav.themeDark");

  if (compact) {
    return (
      <button type="button" role="switch" aria-checked={dark} onClick={toggleTheme} aria-label={label} title={label} className={cn("kp-theme-mini", className)} data-state={dark ? "night" : "day"} dir="ltr">
        <span className="kp-theme-mini__track" aria-hidden>
          <Sun className="kp-theme-mini__sun" />
          <Moon className="kp-theme-mini__moon" />
          <span className="kp-theme-mini__knob" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn("kp-night-toggle", className)}
      data-state={dark ? "night" : "day"}
    >
      <span className="kp-night-toggle__orbit" aria-hidden />
      <Sun className="kp-night-toggle__icon kp-night-toggle__icon--sun" aria-hidden />
      <Moon className="kp-night-toggle__icon kp-night-toggle__icon--moon" aria-hidden />
    </button>
  );
}