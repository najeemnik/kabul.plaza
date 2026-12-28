import { connection, NextResponse } from "next/server";


const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=34.5553&longitude=69.2075&current=temperature_2m,weather_code,is_day&timezone=Asia%2FKabul&forecast_days=1";

export async function GET() {
  await connection();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(WEATHER_URL, {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("weather");
    const payload = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        is_day?: number;
      };
    };
    const current = payload.current;
    if (
      !current ||
      !Number.isFinite(current.temperature_2m) ||
      !Number.isFinite(current.weather_code)
    ) {
      throw new Error("weather");
    }
    return NextResponse.json(
      {
        available: true,
        temperature: Math.round(current.temperature_2m as number),
        code: current.weather_code,
        isDay: current.is_day !== 0,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=300, s-maxage=900",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { available: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
