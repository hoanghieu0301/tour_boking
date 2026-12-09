"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { LocationRow } from "@/lib/api-types";
import { API_BASE_URL } from "@/lib/env";

type Initial = {
  departureLocationId?: string;
  destinationLocationId?: string;
  tagId?: string;
  budget?: string;
  departureDate?: string;
  tourLine?: string;
  transportType?: string;
  duration?: string;
  minRating?: string;
  sort?: string;
  q?: string;
};

type TagOption = { id: number; name: string };

type Props = {
  locations: LocationRow[];
  tags: TagOption[];
  initial: Initial;
};

type PlaceSuggestion = {
  name: string;
  displayName: string;
  provinceName: string | null;
  regionName: string | null;
  latitude: number | null;
  longitude: number | null;
  source: "db" | "nominatim";
  locationId?: number;
};

const budgets = [
  { value: "", label: "Mọi mức giá" },
  { value: "under_5m", label: "Dưới 5 triệu" },
  { value: "5_10m", label: "5 — 10 triệu" },
  { value: "10_20m", label: "10 — 20 triệu" },
  { value: "over_20m", label: "Trên 20 triệu" },
];

const tourLines = [
  { value: "", label: "Tất cả dòng tour" },
  { value: "PREMIUM", label: "Cao cấp (Premium)" },
  { value: "STANDARD", label: "Tiêu chuẩn" },
  { value: "GOOD_VALUE", label: "Giá tốt" },
  { value: "ECONOMY", label: "Tiết kiệm" },
];

const transportTypes = [
  { value: "", label: "Mọi phương tiện" },
  { value: "FLIGHT", label: "Máy bay" },
  { value: "BUS", label: "Xe du lịch" },
  { value: "MIXED", label: "Kết hợp (Máy bay + Xe)" },
];

const durations = [
  { value: "", label: "Mọi thời lượng" },
  { value: "1", label: "Trong ngày (1 ngày)" },
  { value: "2_3", label: "Ngắn ngày (2 – 3 ngày)" },
  { value: "4_5", label: "Trung bình (4 – 5 ngày)" },
  { value: "6_plus", label: "Dài ngày (từ 6 ngày)" },
];

const ratings = [
  { value: "", label: "Mọi đánh giá" },
  { value: "4.5", label: "Từ 4.5 ★ trở lên" },
  { value: "4", label: "Từ 4.0 ★ trở lên" },
  { value: "3", label: "Từ 3.0 ★ trở lên" },
];

const sorts = [
  { value: "newest", label: "Mới nhất" },
  { value: "popular", label: "Phổ biến nhất" },
  { value: "rating_desc", label: "Đánh giá cao nhất" },
  { value: "price_asc", label: "Giá: Thấp đến cao" },
  { value: "price_desc", label: "Giá: Cao đến thấp" },
];

function LocationFilterField({
  label,
  name,
  locations,
  initialValue,
}: {
  label: string;
  name: string;
  locations: LocationRow[];
  initialValue: string;
}) {
  const [selectedId, setSelectedId] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedId(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/locations/places/suggest?q=${encodeURIComponent(trimmed)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as PlaceSuggestion[];
          setSuggestions(data);
        }
      } catch {
        // Bỏ qua lỗi mạng, vẫn giữ danh sách địa điểm nội bộ
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, open]);

  const selectedLabel = useMemo(() => {
    if (!selectedId) return "Tất cả";
    const found = locations.find((l) => String(l.id) === selectedId);
    return found?.name ?? `Địa điểm #${selectedId}`;
  }, [selectedId, locations]);

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    const seen = new Set<string>();
    const unique: LocationRow[] = [];
    for (const l of locations) {
      const name = (l.name ?? `Địa điểm #${l.id}`).trim();
      const key = name.toLowerCase();
      if (seen.has(key) && String(l.id) !== selectedId) continue;
      if (q && !key.includes(q)) continue;
      seen.add(key);
      unique.push(l);
    }
    return unique;
  }, [locations, query, selectedId]);

  return (
    <div ref={wrapRef} className={`relative ${open ? "z-50" : "z-10"}`}>
      <label className="mb-1 block text-xs font-medium text-stone-500">
        {label}
      </label>
      <input type="hidden" name={name} value={selectedId} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm text-stone-900 transition-colors ${
          open ? "border-teal-600 ring-2 ring-teal-500/20" : "border-stone-300 hover:border-teal-500"
        }`}
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${
            open ? "rotate-180 text-teal-600" : ""
          }`}
        />
      </button>

      {open ? (
        <div className="absolute left-0 z-50 mt-1.5 w-full min-w-[260px] rounded-xl border border-stone-200 bg-white p-2.5 shadow-xl ring-1 ring-black/5">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tỉnh, thành phố..."
              autoFocus
              className="w-full rounded-lg border border-stone-200 py-1.5 pl-8 pr-7 text-xs text-stone-800 outline-none focus:border-teal-500"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-2 text-stone-400 hover:text-stone-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="max-h-60 overflow-y-auto text-sm">
            <button
              type="button"
              onClick={() => {
                setSelectedId("");
                setOpen(false);
              }}
              className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs ${
                selectedId === ""
                  ? "bg-teal-50 font-semibold text-teal-700"
                  : "text-stone-700 hover:bg-stone-100"
              }`}
            >
              Tất cả địa điểm
            </button>

            {filteredLocal.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setSelectedId(String(l.id));
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  selectedId === String(l.id)
                    ? "bg-teal-50 font-semibold text-teal-700"
                    : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                <span className="truncate">{l.name ?? `Địa điểm #${l.id}`}</span>
              </button>
            ))}

            {loading ? (
              <p className="px-2.5 py-2 text-xs text-stone-400">
                Đang tìm địa điểm...
              </p>
            ) : null}

            {!loading && suggestions.length > 0 ? (
              <div className="mt-1 border-t border-stone-100 pt-1">
                <p className="px-2.5 py-1 text-[11px] font-medium text-stone-400">
                  Gợi ý địa danh
                </p>
                {suggestions
                  .filter((s) => s.source === "nominatim" || s.locationId)
                  .map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      disabled={!s.locationId}
                      onClick={() => {
                        if (s.locationId) {
                          setSelectedId(String(s.locationId));
                          setOpen(false);
                        }
                      }}
                      className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        s.locationId
                          ? "text-stone-700 hover:bg-teal-50"
                          : "cursor-not-allowed text-stone-400"
                      }`}
                    >
                      <span className="font-medium">{s.name}</span>
                      <span className="truncate text-[11px] text-stone-400">
                        {s.locationId
                          ? s.displayName
                          : `${s.displayName} (chưa có tour)`}
                      </span>
                    </button>
                  ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ToursFilterForm({ locations, tags, initial }: Props) {
  const router = useRouter();
  const activeFilterCount = [
    initial.departureLocationId,
    initial.destinationLocationId,
    initial.tagId,
    initial.budget,
    initial.departureDate,
    initial.tourLine,
    initial.transportType,
    initial.duration,
    initial.minRating,
    initial.q,
    initial.sort && initial.sort !== "newest" ? initial.sort : "",
  ].filter(Boolean).length;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const qs = new URLSearchParams();
    for (const [k, v] of fd.entries()) {
      const val = String(v).trim();
      if (!val) continue;
      if (k === "sort" && val === "newest") continue;
      qs.set(k, val);
    }
    const queryStr = qs.toString();
    router.push(queryStr ? `/tours?${queryStr}` : "/tours");
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <form method="get" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-teal-600" />
            <p className="text-sm font-semibold text-stone-800">
              Bộ lọc tìm kiếm nâng cao
            </p>
            {activeFilterCount > 0 ? (
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 ring-1 ring-teal-200">
                Đang lọc ({activeFilterCount})
              </span>
            ) : null}
          </div>

          {activeFilterCount > 0 ? (
            <Link
              href="/tours"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Xóa bộ lọc
            </Link>
          ) : null}
        </div>

        {/* Hàng 1: Điểm đi, điểm đến, danh mục, ngân sách, ngày */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <LocationFilterField
            label="Điểm khởi hành"
            name="departureLocationId"
            locations={locations}
            initialValue={initial.departureLocationId ?? ""}
          />
          <LocationFilterField
            label="Điểm đến"
            name="destinationLocationId"
            locations={locations}
            initialValue={initial.destinationLocationId ?? ""}
          />
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Danh mục nhãn
            </label>
            <select
              name="tagId"
              defaultValue={initial.tagId ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              <option value="">Tất cả</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Ngân sách
            </label>
            <select
              name="budget"
              defaultValue={initial.budget ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {budgets.map((b) => (
                <option key={b.value || "all"} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Ngày khởi hành
            </label>
            <input
              type="date"
              name="departureDate"
              defaultValue={initial.departureDate ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Hàng 2: Dòng tour, Phương tiện, Thời lượng, Đánh giá */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Dòng tour
            </label>
            <select
              name="tourLine"
              defaultValue={initial.tourLine ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {tourLines.map((item) => (
                <option key={item.value || "all"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Phương tiện
            </label>
            <select
              name="transportType"
              defaultValue={initial.transportType ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {transportTypes.map((item) => (
                <option key={item.value || "all"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Thời lượng
            </label>
            <select
              name="duration"
              defaultValue={initial.duration ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {durations.map((item) => (
                <option key={item.value || "all"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">
              Đánh giá
            </label>
            <select
              name="minRating"
              defaultValue={initial.minRating ?? ""}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {ratings.map((item) => (
                <option key={item.value || "all"} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Hàng 3: Tìm từ khóa, Sắp xếp, Áp dụng */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              name="q"
              defaultValue={initial.q ?? ""}
              placeholder="Tìm theo tên tour, điểm đến..."
              className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="tours-sort"
              className="whitespace-nowrap text-xs font-medium text-stone-500"
            >
              Sắp xếp:
            </label>
            <select
              id="tours-sort"
              name="sort"
              defaultValue={initial.sort ?? "newest"}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:outline-none"
            >
              {sorts.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-teal-600 px-6 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
          >
            Áp dụng
          </button>
        </div>
      </form>
    </section>
  );
}
