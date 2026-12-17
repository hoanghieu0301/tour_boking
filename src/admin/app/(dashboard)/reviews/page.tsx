"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminHeader } from "@/components/admin-header";
import { FileSpreadsheet, Star, Trash2, Search, AlertCircle, CheckCircle2, Eye, EyeOff, MessageSquareText, X } from "lucide-react";
import type { AdminReviewRow } from "@/lib/api-types";
import { fetchAdminReviews, deleteAdminReview, toggleAdminReview } from "@/lib/admin-api";
import { AdminPagination } from "@/components/admin-pagination";
import { exportToCsv } from "@/lib/export-excel";
import { errorMessage, formatDateTimeVi } from "@/lib/format";

const RATING_FILTERS = [
  { value: 0, label: "Tất cả sao" },
  { value: 5, label: "5 sao (Rất tốt)" },
  { value: 4, label: "4 sao (Tốt)" },
  { value: 3, label: "3 sao (Bình thường)" },
  { value: 2, label: "2 sao (Kém)" },
  { value: 1, label: "1 sao (Rất tệ)" },
];

export default function AdminReviewsPage() {
  const [rows, setRows] = useState<AdminReviewRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [ratingFilter, setRatingFilter] = useState(0);
  const [visibilityFilter, setVisibilityFilter] = useState<"" | "true" | "false">("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [detailReview, setDetailReview] = useState<AdminReviewRow | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    setLoading(true);
    const res = await fetchAdminReviews({
      page,
      pageSize,
      rating: ratingFilter > 0 ? ratingFilter : undefined,
      isVisible: visibilityFilter || undefined,
      search: search.trim() || undefined,
    });
    if (res.ok) {
      setRows(res.data.items);
      setTotal(res.data.total);
    } else {
      setErr(errorMessage(res.body, res.status));
    }
    setLoading(false);
  }, [page, pageSize, ratingFilter, visibilityFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleToggleVisibility = async (review: AdminReviewRow) => {
    setTogglingId(review.id);
    setErr(null);
    const res = await toggleAdminReview(review.id);
    setTogglingId(null);

    if (res.ok) {
      setSuccessMsg(res.data.message);
      setTimeout(() => setSuccessMsg(null), 4000);
      setDetailReview((prev) =>
        prev && prev.id === review.id
          ? { ...prev, isVisible: res.data.isVisible }
          : prev,
      );
      load();
    } else {
      setErr(errorMessage(res.body, res.status));
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa đánh giá này không? Điểm trung bình và tổng số đánh giá của tour sẽ được tự động tính toán lại.")) {
      return;
    }

    setDeletingId(id);
    const res = await deleteAdminReview(id);
    setDeletingId(null);

    if (res.ok) {
      setSuccessMsg("Đã xóa đánh giá thành công.");
      setTimeout(() => setSuccessMsg(null), 4000);
      setDetailReview((prev) => (prev && prev.id === id ? null : prev));
      load();
    } else {
      setErr(errorMessage(res.body, res.status));
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await fetchAdminReviews({
        page: 1,
        pageSize: 1000,
        rating: ratingFilter > 0 ? ratingFilter : undefined,
        isVisible: visibilityFilter || undefined,
        search: search.trim() || undefined,
      });
      const dataRows = res.ok ? res.data.items : rows;

      const headers = [
        "Mã ĐG",
        "Khách hàng",
        "Email",
        "Tour",
        "Số sao",
        "Trạng thái",
        "Nội dung nhận xét",
        "Thời gian gửi",
      ];

      const csvData = dataRows.map((r) => [
        `#${r.id}`,
        r.user.fullName,
        r.user.email,
        r.tour.name,
        `${r.rating} / 5`,
        r.isVisible ? "Đang hiển thị" : "Đang ẩn",
        r.comment ?? "",
        r.createdAtUtc ? formatDateTimeVi(r.createdAtUtc) : "",
      ]);

      exportToCsv("danh-sach-danh-gia", headers, csvData);
    } catch {
      alert("Xuất dữ liệu thất bại.");
    }
  };

  return (
    <>
      <AdminHeader
        title="Quản lý đánh giá & bình luận"
        subtitle="Kiểm duyệt, ẩn/hiện, lọc và xóa các đánh giá tour không phù hợp từ khách hàng."
      />

      <main className="flex-1 space-y-4 overflow-auto p-5 sm:p-6 text-slate-800 dark:text-slate-100">
        {/* Thanh công cụ tìm kiếm và lọc */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 items-center gap-2"
          >
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm theo tên tour, khách hàng, nội dung..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 active:scale-95"
            >
              Tìm kiếm
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span>Lọc sao:</span>
              <select
                value={ratingFilter}
                onChange={(e) => {
                  setRatingFilter(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {RATING_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span>Hiển thị:</span>
              <select
                value={visibilityFilter}
                onChange={(e) => {
                  setVisibilityFilter(e.target.value as "" | "true" | "false");
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">Tất cả</option>
                <option value="true">Đang hiển thị</option>
                <option value="false">Đang ẩn</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700 shadow-sm transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Xuất Excel
            </button>
          </div>
        </div>

        {/* Thông báo */}
        {err && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
            <p>{err}</p>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            <p>{successMsg}</p>
          </div>
        )}

        {/* Bảng danh sách đánh giá */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-3.5 py-3.5">ID</th>
                  <th scope="col" className="px-3.5 py-3.5">Khách hàng</th>
                  <th scope="col" className="px-3.5 py-3.5">Tour</th>
                  <th scope="col" className="px-3.5 py-3.5">Đánh giá</th>
                  <th scope="col" className="px-3.5 py-3.5">Nhận xét</th>
                  <th scope="col" className="px-3.5 py-3.5">Trạng thái</th>
                  <th scope="col" className="px-3.5 py-3.5">Thời gian</th>
                  <th scope="col" className="px-3.5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      Đang tải danh sách đánh giá...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      Không có đánh giá nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr
                      key={r.id}
                      className={`transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                        !r.isVisible ? "bg-slate-50/60 opacity-75 dark:bg-slate-800/30" : ""
                      }`}
                    >
                      <td className="px-3.5 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">
                        #{r.id}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2.5">
                          {r.user.avatar ? (
                            <img
                              src={r.user.avatar}
                              alt=""
                              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 to-indigo-600 text-xs font-semibold text-white">
                              {r.user.fullName ? r.user.fullName.charAt(0).toUpperCase() : "U"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-white truncate max-w-[140px]">
                              {r.user.fullName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                              {r.user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <Link
                          href={`/tours/${r.tour.id}`}
                          className="font-medium text-sky-600 hover:text-sky-700 hover:underline dark:text-sky-400 dark:hover:text-sky-300 max-w-[170px] truncate block"
                          title={r.tour.name}
                        >
                          {r.tour.name}
                        </Link>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <div className="flex text-amber-400">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-3.5 w-3.5 ${
                                  star <= r.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-slate-200 dark:text-slate-700"
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs">
                            ({r.rating}/5)
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3 min-w-[200px] max-w-sm">
                        <button
                          type="button"
                          onClick={() => setDetailReview(r)}
                          className="text-left group block w-full"
                          title="Nhấn để xem toàn bộ nhận xét"
                        >
                          <p className="line-clamp-2 text-slate-700 dark:text-slate-200 text-xs group-hover:text-sky-700 dark:group-hover:text-sky-300">
                            {r.comment || <span className="italic text-slate-400">(Không có lời nhắn)</span>}
                          </p>
                        </button>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {r.isVisible ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400">
                            Đang hiển thị
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Đã ẩn
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        {r.createdAtUtc ? formatDateTimeVi(r.createdAtUtc) : "—"}
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailReview(r)}
                            className="inline-flex rounded-lg p-2 text-slate-500 transition hover:bg-sky-50 hover:text-sky-600 dark:text-slate-400 dark:hover:bg-sky-950/40 dark:hover:text-sky-400"
                            aria-label="Xem chi tiết bình luận"
                            title="Xem chi tiết bình luận"
                          >
                            <MessageSquareText className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleVisibility(r)}
                            disabled={togglingId === r.id}
                            className={`inline-flex rounded-lg p-2 transition disabled:opacity-50 ${
                              r.isVisible
                                ? "text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                                : "text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                            }`}
                            aria-label={r.isVisible ? "Ẩn đánh giá" : "Hiển thị đánh giá"}
                            title={r.isVisible ? "Ẩn đánh giá khỏi trang khách hàng" : "Hiển thị lại đánh giá"}
                          >
                            {r.isVisible ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            disabled={deletingId === r.id}
                            className="inline-flex rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            aria-label="Xóa đánh giá"
                            title="Xóa đánh giá này"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Phân trang */}
          <div className="border-t border-slate-200 dark:border-slate-800 p-4">
            <AdminPagination
              total={total}
              page={page}
              pageSize={pageSize}
              itemsLabel="đánh giá"
              onPageChange={setPage}
              onPageSizeChange={(ps) => {
                setPageSize(ps);
                setPage(1);
              }}
            />
          </div>
        </div>
      </main>

      {/* Modal xem chi tiết bình luận */}
      {detailReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onMouseDown={() => setDetailReview(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Chi tiết đánh giá #{detailReview.id}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {detailReview.createdAtUtc
                    ? formatDateTimeVi(detailReview.createdAtUtc)
                    : "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailReview(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white">
                    {detailReview.user.fullName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {detailReview.user.email}
                  </p>
                </div>
                {detailReview.isVisible ? (
                  <span className="shrink-0 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400">
                    Đang hiển thị
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Đã ẩn
                  </span>
                )}
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Tour
                </p>
                <Link
                  href={`/tours/${detailReview.tour.id}`}
                  className="mt-1 inline-block font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  {detailReview.tour.name}
                </Link>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Số sao
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="flex text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= detailReview.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200 dark:text-slate-700"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    ({detailReview.rating}/5)
                  </span>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Nội dung bình luận
                </p>
                <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                  {detailReview.comment || (
                    <span className="italic text-slate-400">
                      (Khách hàng không để lại lời nhắn)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleToggleVisibility(detailReview)}
                disabled={togglingId === detailReview.id}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  detailReview.isVisible
                    ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300"
                }`}
              >
                {detailReview.isVisible ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>{detailReview.isVisible ? "Ẩn đánh giá" : "Hiển thị lại"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(detailReview.id)}
                disabled={deletingId === detailReview.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailReview(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
