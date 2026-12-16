"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  MoonStar,
  Sun,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

type WeatherState = {
  temperature: number;
  code: number;
  isDay: boolean;
};

function weatherIcon(code: number, isDay: boolean) {
  const props = { className: "h-4 w-4", strokeWidth: 1.6, "aria-hidden": true } as const;
  if (code === 0 || code === 1) return isDay ? <Sun {...props} /> : <MoonStar {...props} />;
  if (code === 2) return isDay ? <CloudSun {...props} /> : <CloudMoon {...props} />;
  if (code === 3) return <Cloud {...props} />;
  if (code === 45 || code === 48) return <CloudFog {...props} />;
  if ((code >= 51 && code <= 57) || (code >= 80 && code <= 82)) {
    return code >= 80 ? <CloudRain {...props} /> : <CloudDrizzle {...props} />;
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain {...props} />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <CloudSnow {...props} />;
  }
  if (code >= 95) return <CloudLightning {...props} />;
  return <Cloud {...props} />;
}

export function HeaderClockWeather() {
  const { t, lang } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  const [weather, setWeather] = useState<WeatherState | null>(null);
  const [weatherUnavailable, setWeatherUnavailable] = useState(false);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let refreshTimer: number | undefined;

    const load = async () => {
      try {
        const response = await fetch("/api/public/weather", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("weather");
        const payload = (await response.json()) as {
          available?: boolean;
          temperature?: number;
          code?: number;
          isDay?: boolean;
        };
        if (
          !payload.available ||
          !Number.isFinite(payload.temperature) ||
          !Number.isFinite(payload.code)
        ) {
          throw new Error("weather");
        }
        setWeather({
          temperature: payload.temperature as number,
          code: payload.code as number,
          isDay: payload.isDay !== false,
        });
        setWeatherUnavailable(false);
        refreshTimer = window.setTimeout(load, 15 * 60 * 1000);
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setWeatherUnavailable(true);
        refreshTimer = window.setTimeout(load, 5 * 60 * 1000);
      }
    };

    void load();
    return () => {
      controller.abort();
      if (refreshTimer) window.clearTimeout(refreshTimer);
    };
  }, []);

  const locale = lang === "fa" ? "fa-AF" : lang === "ps" ? "ps-AF" : "en-GB";
  const time = now
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "Asia/Kabul",
      }).format(now)
    : "--:--:--";
  const date = now
    ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kabul",
      }).format(now)
    : "";
  const weatherLabel = useMemo(() => {
    if (!weather) {
      return weatherUnavailable ? t("weather.unavailable") : t("weather.now");
    }
    if (weather.code === 0 || weather.code === 1) return t("weather.clear");
    if (weather.code === 2) return t("weather.partlyCloudy");
    if (weather.code === 3) return t("weather.cloudy");
    if (weather.code === 45 || weather.code === 48) return t("weather.fog");
    if (weather.code >= 51 && weather.code <= 57) return t("weather.drizzle");
    if (weather.code >= 71 && weather.code <= 77) return t("weather.snow");
    if (weather.code === 85 || weather.code === 86) return t("weather.snow");
    if (weather.code >= 95) return t("weather.storm");
    if (weather.code >= 80) return t("weather.showers");
    return t("weather.rain");
  }, [t, weather, weatherUnavailable]);

  return (
    <div className="kp-live-strip" aria-label={t("weather.now")}>
      <div className="kp-live-strip__time">
        <span className="kp-live-strip__pulse" aria-hidden />
        <time className="nums-latin" dateTime={now?.toISOString()} suppressHydrationWarning>
          {time}
        </time>
        <span className="kp-live-strip__date" suppressHydrationWarning>
          {date}
        </span>
      </div>
      <span className="kp-live-strip__divider" aria-hidden />
      <div
        className="kp-live-strip__weather"
        title={
          weatherUnavailable ? t("weather.unavailable") : `${t("weather.now")}: ${weatherLabel}`
        }
      >
        {weather ? (
          weatherIcon(weather.code, weather.isDay)
        ) : (
          <Cloud className="h-4 w-4" strokeWidth={1.6} aria-hidden />
        )}
        <span className="nums-latin">
          {weather ? `${weather.temperature}°` : "—°"}
        </span>
        <span className="kp-live-strip__condition">{weatherLabel}</span>
      </div>
    </div>
  );
}
