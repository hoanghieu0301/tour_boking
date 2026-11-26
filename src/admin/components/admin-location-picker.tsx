"use client";

import { useEffect, useState } from "react";
import type { LocationRow } from "@/lib/api-types";
import {
  resolveAdminPlace,
  suggestAdminPlaces,
  type PlaceSuggestion,
} from "@/lib/admin-api";

type Props = {
  label: string;
  value: string;
  locations: LocationRow[];
  onChange: (locationId: string) => void;
  onLocationAdded: (loc: LocationRow) => void;
};

export function AdminLocationPicker({
  label,
  value,
  locations,
  onChange,
  onLocationAdded,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await suggestAdminPlaces(q);
      if (res.ok) {
        setResults(res.data);
      }
      setSearching(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  async function handleSelectSuggestion(s: PlaceSuggestion) {
    if (s.locationId) {
      onChange(String(s.locationId));
      setQuery("");
      setResults([]);
      return;
    }

    setResolving(true);
    const res = await resolveAdminPlace({
      name: s.name,
      provinceName: s.provinceName,
      regionName: s.regionName,
      latitude: s.latitude,
      longitude: s.longitude,
    });
    setResolving(false);

    if (res.ok) {
      onLocationAdded(res.data);
      onChange(String(res.data.id));
      setQuery("");
      setResults([]);
    }
  }

  return (
    <div className="relative">
      <label className="mb-1.5 block text-sm text-slate-600">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-900"
      >
        {locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name ?? `#${l.id}`}
          </option>
        ))}
      </select>

      <div className="mt-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={resolving}
          placeholder="Tìm & thêm địa điểm qua API bản đồ..."
          className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-teal-500 focus:bg-white"
        />
      </div>

      {(searching || resolving || results.length > 0) && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          {searching || resolving ? (
            <p className="px-2.5 py-2 text-xs text-slate-500">
              {resolving ? "Đang lưu địa điểm..." : "Đang tìm trên bản đồ..."}
            </p>
          ) : null}
          {!searching &&
            !resolving &&
            results.map((s, idx) => (
              <button
                key={`${s.name}-${idx}`}
                type="button"
                onClick={() => handleSelectSuggestion(s)}
                className="flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-teal-50"
              >
                <span className="font-medium text-slate-800">
                  {s.name}{" "}
                  <span className="text-[11px] font-normal text-teal-600">
                    {s.locationId ? "(đã có)" : "(+ thêm từ bản đồ)"}
                  </span>
                </span>
                <span className="truncate text-[11px] text-slate-500">
                  {s.displayName}
                </span>
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}
