"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin-header";
import {
  BadgeDollarSign,
  ChevronDown,
  ChevronRight,
  Save,
  Search,
} from "lucide-react";
import type { TourDetail, TourListItem } from "@/lib/api-types";
import {
  fetchTourById,
  fetchTours,
  unwrapTourList,
  updateTour,
  updateTourSchedule,
} from "@/lib/admin-api";
import { AdminPagination } from "@/components/admin-pagination";
import { errorMessage, formatDateVi, formatVnd } from "@/lib/format";

type TourPriceDraft = {
  basePrice: string;
  childPrice: string;
  infantPrice: string;
  singleRoomSupplement: string;
};

export default function AdminPricingPage() {
  const [rows, setRows] = useState<TourListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [detailById, setDetailById] = useState<Record<number, TourDetail>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  const [tourDrafts, setTourDrafts] = useState<Record<number, TourPriceDraft>>({});
  const [scheduleDrafts, setScheduleDrafts] = useState<Record<number, string>>({});
  const [savingTourId, setSavingTourId] = useState<number | null>(null);
  const [savingScheduleId, setSavingScheduleId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    setLoading(true);
    const res = await fetchTours({
      page: String(page),
      pageSize: String(pageSize),
      ...(search.trim() ? { q: search.trim() } : {}),
    });
    if (res.ok) {
      const { items, total: t } = unwrapTourList(res.data);
      setRows(items);
      setTotal(t);
    } else {
      setErr(errorMessage(res.body, res.status));
    }
    setLoading(false);
  }, [page, pageSize, search]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleExpand(tourId: number) {
    if (expandedId === tourId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(tourId);
    setErr(null);
    setLoadingDetailId(tourId);
    const res = await fetchTourById(tourId);
    setLoadingDetailId(null);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    const detail = res.data;
    setDetailById((prev) => ({ ...prev, [tourId]: detail }));
    setTourDrafts((prev) => ({
      ...prev,
      [tourId]: {
        basePrice: detail.basePrice != null ? String(detail.basePrice) : "",
        childPrice: detail.childPrice != null ? String(detail.childPrice) : "",
        infantPrice: detail.infantPrice != null ? String(detail.infantPrice) : "",
        singleRoomSupplement:
          detail.singleRoomSupplement != null
            ? String(detail.singleRoomSupplement)
            : "",
      },
    }));
    const schedPatch: Record<number, string> = {};
    for (const s of detail.schedules) {
      schedPatch[s.id] = s.priceOverride != null ? String(s.priceOverride) : "";
    }
    setScheduleDrafts((prev) => ({ ...prev, ...schedPatch }));
  }

  function parseOptionalPrice(raw: string, label: string): { ok: true; val: number | null } | { ok: false; error: string } {
    const t = raw.trim();
    if (!t) return { ok: true, val: null };
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) {
      return { ok: false, error: `${label} phải là số >= 0.` };
    }
    return { ok: true, val: n };
  }

  async function handleSaveTourPricing(tourId: number) {
    const draft = tourDrafts[tourId];
    if (!draft) return;

    const bp = parseOptionalPrice(draft.basePrice, "Giá Người lớn");
    if (!bp.ok) { setErr(bp.error); return; }
    const cp = parseOptionalPrice(draft.childPrice, "Giá Trẻ em");
    if (!cp.ok) { setErr(cp.error); return; }
    const ip = parseOptionalPrice(draft.infantPrice, "Giá Em bé");
    if (!ip.ok) { setErr(ip.error); return; }
    const sr = parseOptionalPrice(draft.singleRoomSupplement, "Phụ thu phòng đơn");
    if (!sr.ok) { setErr(sr.error); return; }

    setSavingTourId(tourId);
    setErr(null);
    setSuccessMsg(null);
    const res = await updateTour(tourId, {
      basePrice: bp.val,
      childPrice: cp.val,
      infantPrice: ip.val,
      singleRoomSupplement: sr.val,
    });
    setSavingTourId(null);

    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }

    setDetailById((prev) => ({ ...prev, [tourId]: res.data }));
    setRows((prev) =>
      prev.map((r) =>
        r.id === tourId
          ? {
              ...r,
              basePrice: bp.val,
              childPrice: cp.val,
              infantPrice: ip.val,
            }
          : r,
      ),
    );
    setSuccessMsg(`Đã cập nhật bảng giá vé cho tour #${tourId}.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  }

  async function handleSaveSchedulePrice(tourId: number, scheduleId: number) {
    const raw = (scheduleDrafts[scheduleId] ?? "").trim();
    const price = raw ? Number(raw) : undefined;
    if (price !== undefined && (!Number.isFinite(price) || price < 0)) {
      setErr("Giá riêng của lịch khởi hành phải là số >= 0.");
      return;
    }

    setSavingScheduleId(scheduleId);
    setErr(null);
    setSuccessMsg(null);
    const res = await updateTourSchedule(scheduleId, {
      priceOverride: price,
    });
    setSavingScheduleId(null);

    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }

    setDetailById((prev) => {
      const cur = prev[tourId];
      if (!cur) return prev;
      return {
        ...prev,
        [tourId]: {
          ...cur,
          schedules: cur.schedules.map((s) =>
            s.id === scheduleId ? { ...s, priceOverride: price ?? null } : s,
          ),
        },
      };
    });
    setSuccessMsg(`Đã lưu giá riêng cho lịch #${scheduleId}.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  }

  return (
    <>
      <AdminHeader
        title="Quản lý giá vé"
        subtitle="Thiết lập giá Người lớn, Trẻ em, Em bé, Phụ thu phòng đơn và giá riêng từng lịch"
      />
      <main className="flex-1 space-y-4 overflow-auto p-5 sm:p-6">
        <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-950">
          <div className="flex items-center gap-2 font-semibold text-sky-900">
            <BadgeDollarSign className="h-4 w-4 text-sky-600" />
            Thiết lập linh hoạt từng mức giá vé:
          </div>
          <p className="mt-1 text-sky-800">
            Bạn có thể nhập giá cụ thể cho từng đối tượng (<strong>Người lớn</strong>,{" "}
            <strong>Trẻ em</strong>, <strong>Em bé</strong>,{" "}
            <strong>Phụ thu phòng đơn</strong>). Nếu để trống ô Trẻ em / Em bé,
            hệ thống sẽ dùng mặc định <strong>Trẻ em = 50%</strong> và{" "}
            <strong>Em bé = 0đ</strong>.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm tên tour cần chỉnh giá..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-lg bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
          >
            Tìm
          </button>
        </form>

        {err ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {err}
          </div>
        ) : null}
        {successMsg ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {successMsg}
          </div>
        ) : null}

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">Đang tải…</p>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Không có tour nào.
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((tour) => {
              const isOpen = expandedId === tour.id;
              const detail = detailById[tour.id];
              const draft = tourDrafts[tour.id];
              const displayChild =
                tour.childPrice != null
                  ? tour.childPrice
                  : tour.basePrice != null
                    ? Math.round(tour.basePrice * 0.5)
                    : null;
              const displayInfant = tour.infantPrice ?? 0;

              return (
                <div
                  key={tour.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => void toggleExpand(tour.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-400">
                          #{tour.id}
                        </span>
                        <h3 className="truncate font-semibold text-slate-900">
                          {tour.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Người lớn:{" "}
                        <strong className="text-[#ff6600]">
                          {formatVnd(tour.basePrice ?? null)}
                        </strong>{" "}
                        · Trẻ em:{" "}
                        <strong>
                          {displayChild != null ? formatVnd(displayChild) : "—"}
                        </strong>{" "}
                        · Em bé:{" "}
                        <strong className="text-emerald-700">
                          {displayInfant > 0 ? formatVnd(displayInfant) : "0đ"}
                        </strong>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-sky-600">
                      <span>{isOpen ? "Thu gọn" : "Chỉnh giá & lịch"}</span>
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="border-t border-slate-100 bg-slate-50/70 p-5">
                      {loadingDetailId === tour.id || !detail || !draft ? (
                        <p className="text-sm text-slate-500">
                          Đang tải chi tiết giá &amp; lịch khởi hành…
                        </p>
                      ) : (
                        <div className="space-y-5">
                          <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <h4 className="text-sm font-semibold text-slate-800">
                              1. Thiết lập từng mức giá vé của tour
                            </h4>
                            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                  Người lớn (12+ tuổi)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.basePrice}
                                  onChange={(e) =>
                                    setTourDrafts((prev) => ({
                                      ...prev,
                                      [tour.id]: {
                                        ...prev[tour.id],
                                        basePrice: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="VND"
                                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                  Trẻ em (5–11 tuổi)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.childPrice}
                                  onChange={(e) =>
                                    setTourDrafts((prev) => ({
                                      ...prev,
                                      [tour.id]: {
                                        ...prev[tour.id],
                                        childPrice: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder={
                                    draft.basePrice
                                      ? `Mặc định 50%: ${Math.round(Number(draft.basePrice) * 0.5)}`
                                      : "Trống = 50%"
                                  }
                                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                  Em bé (&lt;2 tuổi)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.infantPrice}
                                  onChange={(e) =>
                                    setTourDrafts((prev) => ({
                                      ...prev,
                                      [tour.id]: {
                                        ...prev[tour.id],
                                        infantPrice: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Trống = 0đ (miễn phí)"
                                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-medium text-slate-600">
                                  Phụ thu phòng đơn (VND)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.singleRoomSupplement}
                                  onChange={(e) =>
                                    setTourDrafts((prev) => ({
                                      ...prev,
                                      [tour.id]: {
                                        ...prev[tour.id],
                                        singleRoomSupplement: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Trống = không áp dụng"
                                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                                />
                              </div>
                            </div>

                            <div className="mt-4 flex justify-end">
                              <button
                                type="button"
                                disabled={savingTourId === tour.id}
                                onClick={() => void handleSaveTourPricing(tour.id)}
                                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                              >
                                <Save className="h-4 w-4" />
                                {savingTourId === tour.id
                                  ? "Đang lưu…"
                                  : "Lưu bảng giá"}
                              </button>
                            </div>
                          </div>

                          <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <h4 className="text-sm font-semibold text-slate-800">
                              2. Tăng / giảm giá Người lớn theo từng lịch khởi hành (
                              {detail.schedules.length})
                            </h4>
                            {detail.schedules.length === 0 ? (
                              <p className="mt-2 text-xs text-slate-500">
                                Tour chưa có lịch khởi hành.
                              </p>
                            ) : (
                              <div className="mt-3 overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                                      <th className="py-2 pr-3 font-medium">Lịch</th>
                                      <th className="py-2 pr-3 font-medium">
                                        Ngày đi – Ngày về
                                      </th>
                                      <th className="py-2 pr-3 font-medium">
                                        Trạng thái
                                      </th>
                                      <th className="py-2 pr-3 font-medium">
                                        Giá riêng (VND)
                                      </th>
                                      <th className="py-2 text-right font-medium">
                                        Lưu
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {detail.schedules.map((s) => (
                                      <tr key={s.id}>
                                        <td className="py-2 pr-3 font-mono text-xs text-slate-500">
                                          #{s.id}
                                        </td>
                                        <td className="py-2 pr-3 text-xs text-slate-700">
                                          {formatDateVi(s.startDate)} →{" "}
                                          {formatDateVi(s.endDate)}
                                        </td>
                                        <td className="py-2 pr-3 text-xs text-slate-600">
                                          {s.status ?? "OPEN"}
                                        </td>
                                        <td className="py-2 pr-3">
                                          <input
                                            type="number"
                                            min={0}
                                            value={scheduleDrafts[s.id] ?? ""}
                                            onChange={(e) =>
                                              setScheduleDrafts((prev) => ({
                                                ...prev,
                                                [s.id]: e.target.value,
                                              }))
                                            }
                                            placeholder={`Mặc định: ${detail.basePrice ?? 0}`}
                                            className="w-44 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                                          />
                                        </td>
                                        <td className="py-2 text-right">
                                          <button
                                            type="button"
                                            disabled={savingScheduleId === s.id}
                                            onClick={() =>
                                              void handleSaveSchedulePrice(
                                                tour.id,
                                                s.id,
                                              )
                                            }
                                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                          >
                                            <Save className="h-3.5 w-3.5" />
                                            {savingScheduleId === s.id
                                              ? "…"
                                              : "Lưu"}
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}

            <AdminPagination
              page={page}
              pageSize={pageSize}
              total={total}
              itemsLabel="tour"
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </div>
        )}
      </main>
    </>
  );
}
