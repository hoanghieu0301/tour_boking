"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Cloud,
  CloudRain,
  CloudSun,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import type { TourDetail } from "@/lib/api-types";

type WeatherForecast = {
  currentTemp: number;
  windSpeed: number;
  weatherCode: number;
  daily: Array<{
    date: string;
    code: number;
    max: number;
    min: number;
  }>;
};

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function weatherLabel(code: number): { label: string; kind: "sun" | "cloud" | "rain" } {
  if (code === 0 || code === 1) return { label: "Trời quang, nắng đẹp", kind: "sun" };
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return { label: "Có mây / sương nhẹ", kind: "cloud" };
  }
  return { label: "Có mưa rào / ẩm ướt", kind: "rain" };
}

function WeatherIcon({ kind, className }: { kind: "sun" | "cloud" | "rain"; className?: string }) {
  if (kind === "sun") return <Sun className={className} />;
  if (kind === "rain") return <CloudRain className={className} />;
  return <CloudSun className={className} />;
}

function packingAdvice(temp: number, kind: "sun" | "cloud" | "rain"): string {
  const tips: string[] = [];
  if (temp <= 16) {
    tips.push("Thời tiết se lạnh, nên chuẩn bị áo khoác ấm, khăn choàng và giày giữ nhiệt");
  } else if (temp >= 30) {
    tips.push("Trời khá nóng, nên mang trang phục thoáng mát, mũ rộng vành và kem chống nắng");
  } else {
    tips.push("Nhiệt độ dễ chịu, phù hợp trang phục gọn nhẹ và giày thể thao đi bộ");
  }
  if (kind === "rain") {
    tips.push("có khả năng mưa nên mang theo ô gấp hoặc áo mưa mỏng");
  }
  return tips.join("; ") + ".";
}

function shortDayVi(ymd: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3) return ymd;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const days = ["CN", "Th 2", "Th 3", "Th 4", "Th 5", "Th 6", "Th 7"];
  return `${days[d.getDay()]} (${parts[2]}/${parts[1]})`;
}

export function TourRouteWeatherSpotlight({ tour }: { tour: TourDetail }) {
  const dep = tour.departureLocation;
  const dest = tour.destinationLocation;
  const destLat = dest?.latitude ?? null;
  const destLng = dest?.longitude ?? null;
  const depLat = dep?.latitude ?? null;
  const depLng = dep?.longitude ?? null;

  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  useEffect(() => {
    if (destLat == null || destLng == null) return;
    let cancelled = false;
    setWeatherLoading(true);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${destLat}&longitude=${destLng}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&forecast_days=4`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.current || !data?.daily) return;
        const daily = (data.daily.time as string[]).slice(0, 4).map((date, i) => ({
          date,
          code: Number(data.daily.weather_code[i] ?? 2),
          max: Math.round(Number(data.daily.temperature_2m_max[i] ?? 25)),
          min: Math.round(Number(data.daily.temperature_2m_min[i] ?? 18)),
        }));
        setWeather({
          currentTemp: Math.round(Number(data.current.temperature_2m ?? 24)),
          windSpeed: Math.round(Number(data.current.wind_speed_10m ?? 8)),
          weatherCode: Number(data.current.weather_code ?? 2),
          daily,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [destLat, destLng]);

  const distanceKm = useMemo(() => {
    if (depLat == null || depLng == null || destLat == null || destLng == null) {
      return null;
    }
    return haversineKm(depLat, depLng, destLat, destLng);
  }, [depLat, depLng, destLat, destLng]);

  const estimatedTimeLabel = useMemo(() => {
    if (distanceKm == null || distanceKm === 0) return "Di chuyển nội thành";
    if (tour.transportType === "FLIGHT") {
      const hours = Math.max(1, Math.round((distanceKm / 650 + 0.5) * 10) / 10);
      return `~${hours} giờ bay`;
    }
    const roadKm = Math.round(distanceKm * 1.25);
    const hours = Math.max(1, Math.round((roadKm / 55) * 10) / 10);
    return `~${hours} giờ xe (~${roadKm} km đường bộ)`;
  }, [distanceKm, tour.transportType]);

  if (destLat == null || destLng == null) return null;

  const delta = 0.08;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${destLng - delta}%2C${destLat - delta}%2C${destLng + delta}%2C${destLat + delta}&layer=mapnik&marker=${destLat}%2C${destLng}`;
  const googleDirUrl =
    depLat != null && depLng != null
      ? `https://www.google.com/maps/dir/?api=1&origin=${depLat},${depLng}&destination=${destLat},${destLng}`
      : `https://www.google.com/maps/search/?api=1&query=${destLat},${destLng}`;

  const currentMeta = weather ? weatherLabel(weather.weatherCode) : null;

  return (
    <section className="mt-10">
      <div className="mb-5 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-[#0b5ea8]">
          <Compass className="h-3.5 w-3.5" />
          Bản đồ lộ trình &amp; Thời tiết điểm đến
        </span>
        <h2 className="mt-2 text-[22px] font-bold uppercase tracking-wide text-stone-900">
          Trải nghiệm trước hành trình
        </h2>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Bản đồ OpenStreetMap */}
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/70 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <MapPin className="h-4 w-4 text-[#0b5ea8]" />
              <span>
                {dep?.name ?? "Điểm xuất phát"} → {dest?.name ?? "Điểm đến"}
              </span>
            </div>
            <a
              href={googleDirUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#0b5ea8] ring-1 ring-stone-200 hover:bg-sky-50"
            >
              <Navigation className="h-3.5 w-3.5" />
              Chỉ đường Google Maps
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="relative h-64 w-full bg-stone-100 sm:h-72">
            <iframe
              title={`Bản đồ ${dest?.name ?? "điểm đến"}`}
              src={osmEmbedUrl}
              className="h-full w-full border-0"
              loading="lazy"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-stone-600">
            <span>
              Tọa độ điểm đến:{" "}
              <strong className="font-mono text-stone-800">
                {destLat.toFixed(4)}, {destLng.toFixed(4)}
              </strong>
            </span>
            {distanceKm != null ? (
              <span>
                Khoảng cách:{" "}
                <strong className="text-[#0b5ea8]">{distanceKm} km</strong> ·{" "}
                {estimatedTimeLabel}
              </span>
            ) : null}
          </div>
        </div>

        {/* Thời tiết thực tế Open-Meteo */}
        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-white to-teal-50/60 p-5 shadow-sm lg:col-span-2">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#0b5ea8]">
                  Thời tiết thực tế tại
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-stone-900">
                  {dest?.name ?? "Điểm đến"}
                </h3>
              </div>
              {currentMeta ? (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-amber-500 shadow-xs ring-1 ring-sky-100">
                  <WeatherIcon kind={currentMeta.kind} className="h-6 w-6" />
                </div>
              ) : (
                <Cloud className="h-6 w-6 text-sky-400" />
              )}
            </div>

            {weatherLoading ? (
              <p className="mt-6 text-sm text-stone-500">
                Đang tải dự báo thời tiết điểm đến…
              </p>
            ) : weather && currentMeta ? (
              <>
                <div className="mt-4 flex items-baseline gap-4">
                  <span className="text-4xl font-extrabold tracking-tight text-stone-900">
                    {weather.currentTemp}°C
                  </span>
                  <div className="text-xs text-stone-600">
                    <p className="font-semibold text-stone-800">
                      {currentMeta.label}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1">
                      <Wind className="h-3.5 w-3.5 text-sky-600" />
                      Gió {weather.windSpeed} km/h
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2">
                  {weather.daily.map((d) => {
                    const meta = weatherLabel(d.code);
                    return (
                      <div
                        key={d.date}
                        className="rounded-xl border border-white bg-white/85 p-2 text-center shadow-2xs"
                      >
                        <p className="text-[10px] font-semibold text-stone-500">
                          {shortDayVi(d.date)}
                        </p>
                        <WeatherIcon
                          kind={meta.kind}
                          className="mx-auto my-1.5 h-4 w-4 text-sky-600"
                        />
                        <p className="text-xs font-bold text-stone-800">
                          {d.max}°{" "}
                          <span className="font-normal text-stone-400">
                            /{d.min}°
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950">
                  <p className="flex items-center gap-1.5 font-semibold text-amber-900">
                    <Thermometer className="h-3.5 w-3.5 text-amber-600" />
                    Gợi ý chuẩn bị hành lý
                  </p>
                  <p className="mt-1">
                    {packingAdvice(weather.currentTemp, currentMeta.kind)}
                  </p>
                </div>
              </>
            ) : (
              <p className="mt-6 text-xs text-stone-500">
                Hiện chưa lấy được dữ liệu thời tiết trực tuyến.
              </p>
            )}
          </div>

          <p className="mt-4 text-[11px] text-stone-400">
            Nguồn: OpenStreetMap &amp; Open-Meteo (cập nhật theo tọa độ điểm đến)
          </p>
        </div>
      </div>
    </section>
  );
}
