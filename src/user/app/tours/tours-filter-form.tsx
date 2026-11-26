"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, MapPin, Search, X } from "lucide-react";
import type { LocationRow } from "@/lib/api-types";
import { API_BASE_URL } from "@/lib/env";

type Initial = {
  departureLocationId?: string;
  destinationLocationId?: string;
  tagId?: string;
  budget?: string;
  departureDate?: string;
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
  { value: "", label: "Mọi mức" },
  { value: "under_5m", label: "Dưới 5 triệu" },
  { value: "5_10m", label: "5 — 10 triệu" },
  { value: "10_20m", label: "10 — 20 triệu" },
  { value: "over_20m", label: "Trên 20 triệu" },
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
    return found?.name ?? `Location #${selectedId}`;
  }, [selectedId, locations]);

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((l) => (l.name ?? "").toLowerCase().includes(q));
  }, [locations, query]);

  return (
    <div ref={wrapRef} className="relative">
      <label className="mb-1 block text-xs font-medium text-stone-500">
        {label}
      </label>
      <input type="hidden" name={name} value={selectedId} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-left text-sm text-stone-900 hover:border-teal-500"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa điểm (API bản đồ)..."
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

          <div className="max-h-56 overflow-y-auto text-sm">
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
              Tất cả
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
                <span className="truncate">{l.name ?? `Location #${l.id}`}</span>
              </button>
            ))}

            {loading ? (
              <p className="px-2.5 py-2 text-xs text-stone-400">
                Đang tìm địa điểm từ bản đồ...
              </p>
            ) : null}

            {!loading && suggestions.length > 0 ? (
              <div className="mt-1 border-t border-stone-100 pt-1">
                <p className="px-2.5 py-1 text-[11px] font-medium text-stone-400">
                  Gợi ý từ bản đồ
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
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <form method="get" className="space-y-4">
        <p className="text-sm font-semibold text-stone-800">Bộ lọc</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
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
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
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
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="search"
            name="q"
            defaultValue={initial.q ?? ""}
            placeholder="Từ khóa tên tour..."
            className="min-w-[200px] flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Áp dụng
          </button>
        </div>
      </form>
    </section>
  );
}
