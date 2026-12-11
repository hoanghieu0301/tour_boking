"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { AdminHeader } from "@/components/admin-header";
import type { BookingDetail, BookingStatus } from "@/lib/api-types";
import {
  approveBookingCancellation,
  fetchBookingById,
  rejectBookingCancellation,
  updateBookingStatus,
} from "@/lib/admin-api";
import {
  errorMessage,
  formatDateTimeVi,
  formatDateVi,
  formatVnd,
  labelBookingStatus,
} from "@/lib/format";

const STATUS_OPTIONS: BookingStatus[] = [
  "PENDING",
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
];

export default function AdminBookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id;
  const id =
    typeof rawId === "string"
      ? Number(rawId)
      : Array.isArray(rawId)
        ? Number(rawId[0])
        : NaN;

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextStatus, setNextStatus] = useState<BookingStatus | "">("");
  const [saving, setSaving] = useState(false);
  const [cancelAction, setCancelAction] = useState<"approve" | "reject" | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!Number.isFinite(id) || id < 1) {
      setErr("Mã booking không hợp lệ.");
      setLoading(false);
      return;
    }
    setErr(null);
    setLoading(true);
    const res = await fetchBookingById(id);
    setLoading(false);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      setBooking(null);
      return;
    }
    setBooking(res.data);
    setNextStatus(res.data.status);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSaveStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!booking || !nextStatus || nextStatus === booking.status) return;
    setSaving(true);
    setErr(null);
    const res = await updateBookingStatus(booking.id, { status: nextStatus });
    setSaving(false);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    setBooking(res.data);
    router.refresh();
  }

  async function onApproveCancellation(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setCancelAction("approve");
    setErr(null);
    const res = await approveBookingCancellation(booking.id);
    setCancelAction(null);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    setBooking(res.data);
    router.refresh();
  }

  async function onRejectCancellation(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setCancelAction("reject");
    setErr(null);
    const res = await rejectBookingCancellation(booking.id, {});
    setCancelAction(null);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    setBooking(res.data);
    router.refresh();
  }

  return (
    <>
      <AdminHeader
        title="Chi tiết booking"
        subtitle={booking ? `Đơn #${booking.id}` : "Đang tải…"}
      />
      <main className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <Link
            href="/bookings"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-sky-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách booking
          </Link>

          {err ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {err}
            </div>
          ) : null}

          {loading ? (
            <p className="text-slate-500">Đang tải…</p>
          ) : booking ? (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">
                  Trạng thái
                </h2>
                <form
                  onSubmit={onSaveStatus}
                  className="mt-3 flex flex-wrap items-end gap-3"
                >
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">
                      Cập nhật
                    </label>
                    <select
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as BookingStatus)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {labelBookingStatus(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={
                      saving || !nextStatus || nextStatus === booking.status
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Đang lưu…" : "Lưu trạng thái"}
                  </button>
                </form>
              </section>

              {booking.cancellationRequestState === "PENDING" ? (
                <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
                  <h2 className="text-sm font-semibold text-amber-950">
                    Yêu cầu hủy từ khách
                  </h2>
                  <p className="mt-2 text-sm text-amber-950/90">
                    Gửi lúc:{" "}
                    <strong>
                      {formatDateTimeVi(booking.cancellationRequestedAtUtc ?? null)}
                    </strong>
                    . Chỉ chấp nhận hủy có điều kiện hoàn tiền khi thời điểm duyệt vẫn còn ít nhất{" "}
                    <strong>{booking.cancelMinDaysBeforeDeparture} ngày</strong> trước giờ
                    khởi hành.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <form onSubmit={onApproveCancellation}>
                      <button
                        type="submit"
                        disabled={cancelAction !== null}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {cancelAction === "approve"
                          ? "Đang xử lý…"
                          : "Chấp nhận hủy"}
                      </button>
                    </form>
                    <form onSubmit={onRejectCancellation}>
                      <button
                        type="submit"
                        disabled={cancelAction !== null}
                        className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                      >
                        {cancelAction === "reject"
                          ? "Đang xử lý…"
                          : "Từ chối yêu cầu"}
                      </button>
                    </form>
                  </div>
                </section>
              ) : null}

              {booking.status === "CANCELLED" && booking.cancellationApprovedAtUtc ? (
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Hủy &amp; hoàn tiền (theo yêu cầu)
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Admin đã chấp nhận hủy lúc{" "}
                    <strong>
                      {formatDateTimeVi(booking.cancellationApprovedAtUtc)}
                    </strong>
                    . Khách gửi yêu cầu lúc{" "}
                    {formatDateTimeVi(booking.cancellationRequestedAtUtc ?? null)}.
                  </p>
                </section>
              ) : null}

              {booking.cancellationRequestState === "REJECTED" ? (
                <section className="rounded-xl border border-red-100 bg-red-50/60 p-5 shadow-sm">
                  <h2 className="text-sm font-semibold text-red-900">
                    Yêu cầu hủy đã bị từ chối
                  </h2>
                  <p className="mt-2 text-sm text-red-900/85">
                    Thời điểm từ chối:{" "}
                    {formatDateTimeVi(booking.cancellationRejectedAtUtc ?? null)}
                  </p>
                </section>
              ) : null}

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">Tour</h2>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <dt className="text-slate-500">Tên tour</dt>
                  <dd className="text-slate-900">{booking.schedule.tour.name}</dd>
                  <dt className="text-slate-500">Khởi hành</dt>
                  <dd>{formatDateVi(booking.schedule.startDate)}</dd>
                  <dt className="text-slate-500">Kết thúc</dt>
                  <dd>{formatDateVi(booking.schedule.endDate)}</dd>
                  <dt className="text-slate-500">Chỗ còn (lịch)</dt>
                  <dd>
                    {booking.schedule.remainingSeats != null
                      ? String(booking.schedule.remainingSeats)
                      : "—"}
                  </dd>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">
                  Liên hệ
                </h2>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <dt className="text-slate-500">Họ tên</dt>
                  <dd className="font-medium text-slate-900">{booking.contact.fullName}</dd>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="break-all text-slate-800">{booking.contact.email}</dd>
                  <dt className="text-slate-500">Điện thoại</dt>
                  <dd className="text-slate-800">{booking.contact.phone}</dd>
                  <dt className="text-slate-500">Địa chỉ</dt>
                  <dd className="text-slate-700">{booking.contact.address?.trim() || "—"}</dd>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">
                  Thanh toán &amp; số lượng
                </h2>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <dt className="text-slate-500">Mã booking</dt>
                  <dd className="font-mono font-semibold text-sky-700">
                    TBK{String(booking.id).padStart(6, "0")}
                  </dd>
                  <dt className="text-slate-500">Giá gốc (tạm tính)</dt>
                  <dd className="font-medium text-slate-800">
                    {booking.totalAmount != null
                      ? formatVnd(booking.totalAmount + (booking.discountAmount ?? 0))
                      : "—"}
                  </dd>
                  <dt className="text-slate-500">Mã giảm giá</dt>
                  <dd className="text-slate-800">
                    {booking.discountCode ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800">
                          {booking.discountCode}
                        </span>
                        {booking.discountAmount != null && booking.discountAmount > 0 ? (
                          <span className="text-xs text-red-600">
                            (-{formatVnd(booking.discountAmount)})
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      "—"
                    )}
                  </dd>
                  <dt className="text-slate-500">Phụ thu phòng đơn</dt>
                  <dd className="text-slate-800">
                    {booking.singleRoomCount && booking.singleRoomCount > 0
                      ? `${booking.singleRoomCount} phòng (${formatVnd(booking.singleRoomSupplementAmount ?? 0)})`
                      : "Không"}
                  </dd>
                  <dt className="text-slate-500">Tổng tiền thanh toán</dt>
                  <dd className="font-semibold text-emerald-700">
                    {formatVnd(booking.totalAmount ?? null)}
                  </dd>
                  <dt className="text-slate-500">Số khách (tổng)</dt>
                  <dd>{booking.numberOfPeople}</dd>
                  <dt className="text-slate-500">Người lớn / Trẻ em / Em bé</dt>
                  <dd>
                    {booking.passengerCounts.adults} /{" "}
                    {booking.passengerCounts.children} /{" "}
                    {booking.passengerCounts.infants}
                  </dd>
                  <dt className="text-slate-500">Đặt lúc</dt>
                  <dd>{formatDateTimeVi(booking.bookingDateUtc ?? null)}</dd>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">Ghi chú của khách</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                  {booking.notes?.trim() || "Không có ghi chú."}
                </p>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800">
                  Danh sách hành khách ({booking.passengers.length})
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-3 font-medium">Họ tên</th>
                        <th className="py-2 pr-3 font-medium">Nhóm tuổi</th>
                        <th className="py-2 pr-3 font-medium">Ngày sinh</th>
                        <th className="py-2 pr-3 font-medium">Giới tính</th>
                        <th className="py-2 font-medium">Hộ chiếu / CCCD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {booking.passengers.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 pr-3 font-medium text-slate-900">
                            {p.fullName}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {p.ageCategory === "ADULT"
                              ? "Người lớn (12+)"
                              : p.ageCategory === "CHILD"
                                ? "Trẻ em (5–11)"
                                : "Em bé (<2t)"}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {p.dateOfBirth ? formatDateVi(p.dateOfBirth) : "—"}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {p.gender?.trim() || "—"}
                          </td>
                          <td className="py-2 text-slate-600">
                            {p.passportNumber?.trim() || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : !err ? (
            <p className="text-slate-500">Không tìm thấy booking.</p>
          ) : null}
        </div>
      </main>
    </>
  );
}
