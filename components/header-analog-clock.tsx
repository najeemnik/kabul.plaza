"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

/** A separate, mobile-only dial; the hands use Kabul time, not local time. */
export function HeaderAnalogClock() {
  const { lang, t } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const parts = now ? new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kabul", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(now) : [];
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const hours = value("hour"), minutes = value("minute"), seconds = value("second");
  const spokenTime = now ? new Intl.DateTimeFormat(lang === "fa" ? "fa-AF" : lang === "ps" ? "ps-AF" : "en-GB", {
    timeZone: "Asia/Kabul", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(now) : "";
  return (
    <div className="kp-mobile-clock" role="img" aria-label={`${t("weather.location")} ${spokenTime}`}>
      <span className="kp-mobile-clock__dial" aria-hidden="true">
        <span className="kp-mobile-clock__marks" />
        {now && <>
          <span className="kp-mobile-clock__hand kp-mobile-clock__hand--hour" style={{ transform: `translateX(-50%) rotate(${(hours % 12) * 30 + minutes / 2}deg)` }} />
          <span className="kp-mobile-clock__hand kp-mobile-clock__hand--minute" style={{ transform: `translateX(-50%) rotate(${minutes * 6 + seconds / 10}deg)` }} />
          <span className="kp-mobile-clock__hand kp-mobile-clock__hand--second" style={{ transform: `translateX(-50%) rotate(${seconds * 6}deg)` }} />
        </>}
        <span className="kp-mobile-clock__pin" />
      </span>
    </div>
  );
}
