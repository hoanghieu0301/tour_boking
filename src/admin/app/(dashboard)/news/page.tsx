"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminHeader } from "@/components/admin-header";
import { AdminPagination } from "@/components/admin-pagination";
import {
  createAdminNews,
  deleteAdminNews,
  fetchAdminNews,
  toggleAdminNews,
  updateAdminNews,
  uploadAdminImage,
  type NewsArticleRow,
} from "@/lib/admin-api";
import { errorMessage, formatDateTimeVi } from "@/lib/format";
import { Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";

const CATEGORIES = [
  "Cẩm nang du lịch",
  "Điểm đến nổi bật",
  "Ẩm thực vùng miền",
  "Khuyến mãi & Sự kiện",
];

export default function AdminNewsPage() {
  const [rows, setRows] = useState<NewsArticleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [pubFilter, setPubFilter] = useState<"" | "true" | "false">("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal Create / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NewsArticleRow | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setErr(null);
    setLoading(true);
    const res = await fetchAdminNews({
      page,
      pageSize,
      ...(pubFilter ? { isPublished: pubFilter } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    });
    if (res.ok) {
      setRows(res.data.items);
      setTotal(res.data.total);
    } else {
      setErr(errorMessage(res.body, res.status));
    }
    setLoading(false);
  }, [page, pageSize, pubFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setSlug("");
    setCategory(CATEGORIES[0]);
    setThumbnailUrl("");
    setSummary("");
    setContent("");
    setIsPublished(true);
    setFormErr(null);
    setModalOpen(true);
  }

  function openEdit(item: NewsArticleRow) {
    setEditing(item);
    setTitle(item.title);
    setSlug(item.slug);
    setCategory(item.category || CATEGORIES[0]);
    setThumbnailUrl(item.thumbnailUrl ?? "");
    setSummary(item.summary ?? "");
    setContent(item.content);
    setIsPublished(item.isPublished);
    setFormErr(null);
    setModalOpen(true);
  }

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFormErr(null);
    const res = await uploadAdminImage(file);
    setUploading(false);
    e.target.value = "";
    if (!res.ok) {
      setFormErr(errorMessage(res.body, res.status));
      return;
    }
    setThumbnailUrl(res.data.url);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormErr(null);
    if (!title.trim()) {
      setFormErr("Vui lòng nhập tiêu đề bài viết.");
      return;
    }
    if (!content.trim()) {
      setFormErr("Vui lòng nhập nội dung bài viết.");
      return;
    }

    setSaving(true);
    const payload = {
      title: title.trim(),
      slug: slug.trim() || undefined,
      category: category.trim() || undefined,
      thumbnailUrl: thumbnailUrl.trim() || undefined,
      summary: summary.trim() || undefined,
      content: content.trim(),
      isPublished,
    };
    const res = editing
      ? await updateAdminNews(editing.id, payload)
      : await createAdminNews(payload);
    setSaving(false);

    if (!res.ok) {
      setFormErr(errorMessage(res.body, res.status));
      return;
    }

    setModalOpen(false);
    setSuccessMsg(
      editing ? "Đã cập nhật bài viết." : "Đã tạo bài viết tin tức mới.",
    );
    setTimeout(() => setSuccessMsg(null), 4000);
    await load();
  }

  async function handleToggle(item: NewsArticleRow) {
    setErr(null);
    const res = await toggleAdminNews(item.id);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    await load();
  }

  async function handleDelete(item: NewsArticleRow) {
    if (!window.confirm(`Xóa bài viết "${item.title}"?`)) return;
    setErr(null);
    const res = await deleteAdminNews(item.id);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    setSuccessMsg("Đã xóa bài viết.");
    setTimeout(() => setSuccessMsg(null), 3000);
    await load();
  }

  return (
    <>
      <AdminHeader
        title="Quản lý tin tức"
        subtitle="Đăng và quản lý bài viết cẩm nang, điểm đến cho trang Tin tức"
      />
      <main className="flex-1 space-y-4 overflow-auto p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearch(searchInput);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm tiêu đề, chuyên mục…"
                  className="h-10 w-64 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
              >
                Tìm
              </button>
            </form>

            <select
              value={pubFilter}
              onChange={(e) => {
                setPage(1);
                setPubFilter(e.target.value as "" | "true" | "false");
              }}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="true">Đã đăng</option>
              <option value="false">Bản nháp (ẩn)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:from-sky-500 hover:to-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Thêm bài viết
          </button>
        </div>

        {err ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {err}
          </div>
        ) : null}
        {successMsg ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {successMsg}
          </div>
        ) : null}

        {loading ? (
          <p className="py-12 text-center text-slate-500">Đang tải…</p>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-slate-500">
            Chưa có bài viết tin tức nào.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-medium">Bài viết</th>
                  <th className="px-4 py-3 font-medium">Chuyên mục</th>
                  <th className="px-4 py-3 font-medium">Trạng thái</th>
                  <th className="px-4 py-3 font-medium">Cập nhật</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {item.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.thumbnailUrl}
                            alt=""
                            className="h-11 w-16 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-100" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 line-clamp-1">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            /{item.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.category ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggle(item)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          item.isPublished
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                        }`}
                      >
                        {item.isPublished ? "Đã đăng" : "Bản nháp"}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateTimeVi(item.updatedAtUtc)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-sky-600"
                          aria-label="Sửa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600"
                          aria-label="Xóa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <AdminPagination
              page={page}
              pageSize={pageSize}
              total={total}
              itemsLabel="bài viết"
              onPageChange={setPage}
              onPageSizeChange={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </div>
        )}
      </main>

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onMouseDown={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? "Chỉnh sửa bài viết" : "Thêm bài viết tin tức"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {formErr ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formErr}
                </p>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Tiêu đề bài viết *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Top 5 địa điểm săn mây đẹp nhất Miền Bắc mùa đông"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Slug (tự tạo nếu để trống)
                  </label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="top-5-dia-diem-san-may-mien-bac"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Chuyên mục
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Ảnh đại diện (URL hoặc tải lên)
                </label>
                <div className="flex gap-2">
                  <input
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadImage(e)}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Đang tải…" : "Tải ảnh"}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Tóm tắt ngắn
                </label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Mô tả ngắn hiển thị ở thẻ tin tức..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Nội dung bài viết *
                </label>
                <textarea
                  required
                  rows={7}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Nhập nội dung chi tiết bài viết..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Xuất bản ngay lên trang Tin tức
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {saving ? "Đang lưu…" : editing ? "Cập nhật" : "Đăng bài"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
