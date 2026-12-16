"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudOff,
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

const DIRECT_WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=34.5553&longitude=69.2075&current=temperature_2m,weather_code,is_day&timezone=Asia%2FKabul&forecast_days=1";

async function requestWeather(
  url: string,
  signal: AbortSignal,
): Promise<WeatherState> {
  const response = await fetch(url, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("weather");
  const payload = (await response.json()) as {
    available?: boolean;
    temperature?: number;
    code?: number;
    isDay?: boolean;
    current?: {
      temperature_2m?: number;
      weather_code?: number;
      is_day?: number;
    };
  };
  const temperature = payload.available
    ? payload.temperature
    : payload.current?.temperature_2m;
  const code = payload.available ? payload.code : payload.current?.weather_code;
  const isDay = payload.available
    ? payload.isDay !== false
    : payload.current?.is_day !== 0;
  if (!Number.isFinite(temperature) || !Number.isFinite(code)) {
    throw new Error("weather");
  }
  return {
    temperature: Math.round(temperature as number),
    code: code as number,
    isDay,
  };
}

function weatherIcon(code: number, isDay: boolean) {
  const props = { className: "h-4 w-4", strokeWidth: 1.6, "aria-hidden": true } as const;
  if (code === 0 || code === 1) return isDay ? <Sun {...props} /> : <MoonStar {...props} />;
  if (code === 2) return isDay ? <CloudSun {...props} /> : <CloudMoon {...props} />;
  if (code === 3) return <Cloud {...props} />;
  if (code === 45 || code === 48) return <CloudFog {...props} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle {...props} />;
  if (code >= 61 && code <= 67) return <CloudRain {...props} />;
  if (code >= 80 && code <= 82) return <CloudRain {...props} />;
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
      let nextWeather: WeatherState | null = null;
      try {
        nextWeather = await requestWeather(
          "/api/public/weather",
          controller.signal,
        );
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        // The deployed server may not have outbound weather access. The
        // browser can still read the same fixed-Kabul public endpoint.
        try {
          nextWeather = await requestWeather(
            DIRECT_WEATHER_URL,
            controller.signal,
          );
        } catch (fallbackError) {
          if ((fallbackError as Error).name === "AbortError") return;
        }
      }

      if (nextWeather) {
        setWeather(nextWeather);
        setWeatherUnavailable(false);
        refreshTimer = window.setTimeout(load, 15 * 60 * 1000);
      } else {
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
    <div className="kp-brand-clock" aria-label={t("weather.location")}>
      <time dir="ltr" dateTime={now?.toISOString()}>{time}</time>
      <span className="kp-brand-clock__weather" role="img" aria-label={weatherLabel} title={weatherLabel}>
        {weather ? weatherIcon(weather.code, weather.isDay) : <CloudOff className="h-4 w-4" aria-hidden />}
      </span>
      <span className="kp-brand-clock__temperature" dir="ltr" aria-label={weather ? `${weather.temperature}°C` : t("weather.unavailable")}>
        {weather ? `${weather.temperature}°` : "—°"}
      </span>
    </div>
  );
}
