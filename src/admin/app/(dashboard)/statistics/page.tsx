"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as XLSX from "xlsx";
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Percent,
  TicketPercent,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { AdminHeader } from "@/components/admin-header";
import {
  fetchDashboardReport,
  type AdminDashboardReport,
} from "@/lib/admin-api";
import { errorMessage, formatVnd } from "@/lib/format";

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const GATEWAY_LABELS: Record<string, string> = {
  VNPAY: "VNPay",
  MOMO: "Ví MoMo",
  BANK_TRANSFER: "Chuyển khoản",
  CASH: "Tiền mặt",
  CARD: "Thẻ quốc tế",
  OTHER: "Khác",
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ xử lý",
  CONFIRMED: "Đã xác nhận",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

const PIE_COLORS = ["#0284c7", "#6366f1", "#10b981", "#f59e0b", "#ec4899"];

export default function AdminStatisticsPage() {
  const now = new Date();
  const curYear = now.getUTCFullYear();

  const [granularity, setGranularity] = useState<"day" | "month" | "year">("month");
  const [year, setYear] = useState(String(curYear));
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - 29);
    return ymd(d);
  });
  const [endDate, setEndDate] = useState(() => ymd(now));
  const [yearFrom, setYearFrom] = useState(String(curYear - 3));
  const [yearTo, setYearTo] = useState(String(curYear));

  const [report, setReport] = useState<AdminDashboardReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setErr(null);
    const params: Record<string, string | undefined> = { granularity };
    if (granularity === "day") {
      params.start = startDate;
      params.end = endDate;
    } else if (granularity === "month") {
      params.year = year;
    } else {
      params.yearFrom = yearFrom;
      params.yearTo = yearTo;
    }

    const res = await fetchDashboardReport(params);
    setLoading(false);
    if (!res.ok) {
      setErr(errorMessage(res.body, res.status));
      return;
    }
    setReport(res.data);
  }, [granularity, startDate, endDate, year, yearFrom, yearTo]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  function applyDayPreset(days: number) {
    const end = new Date();
    const start = new Date();
    start.setUTCDate(end.getUTCDate() - (days - 1));
    setGranularity("day");
    setStartDate(ymd(start));
    setEndDate(ymd(end));
  }

  function handleExportCsv() {
    if (!report) return;
    const lines: string[] = [];
    lines.push("BAO CAO THONG KE DOANH THU & HOAT DONG");
    lines.push(
      `Ky bao cao,${report.range.startUtc.slice(0, 10)} den ${report.range.endUtc.slice(0, 10)}`,
    );
    lines.push("");
    lines.push("CHI SO TONG QUAN");
    lines.push(`Tong doanh thu (VND),${report.kpi.totalRevenueVnd}`);
    lines.push(`Tong so booking,${report.kpi.totalBookings}`);
    lines.push(`Giao dich thanh toan thanh cong,${report.kpi.paidTransactionsCount}`);
    lines.push(`Gia tri don trung binh (VND),${report.kpi.avgOrderValueVnd}`);
    lines.push(`Tong so hanh khach,${report.kpi.totalPassengers}`);
    lines.push(`So don da huy,${report.kpi.cancelledCount}`);
    lines.push(`Ty le huy (%),${report.kpi.cancellationRatePercent}`);
    lines.push(`Tong giam gia Voucher (VND),${report.kpi.totalDiscountGrantedVnd}`);
    lines.push("");
    lines.push("DOANH THU THEO MOC THOI GIAN");
    lines.push("Moc,Doanh thu (VND),So booking,Thanh toan thanh cong,Ty le chuyen doi (%)");
    for (const p of report.revenueSeries) {
      lines.push(
        `${p.label},${p.revenueVnd},${p.bookingCount},${p.paymentSuccessCount},${p.conversionRatePercent}`,
      );
    }
    lines.push("");
    lines.push("TOP TOUR THEO DOANH THU");
    lines.push("ID Tour,Ten Tour,So don,So khach,Doanh thu (VND),Gia tri TB/don (VND)");
    for (const t of report.topToursByRevenue) {
      const safeName = `"${t.tourName.replace(/"/g, '""')}"`;
      lines.push(
        `${t.tourId},${safeName},${t.bookingCount},${t.passengerCount},${t.revenueVnd},${t.avgOrderValueVnd}`,
      );
    }

    const csv = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-thong-ke-${ymd(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportExcel() {
    if (!report) return;
    const wb = XLSX.utils.book_new();
    const overviewRows = [
      { "Chỉ tiêu": "Kỳ báo cáo", "Giá trị": `${report.range.startUtc.slice(0, 10)} → ${report.range.endUtc.slice(0, 10)}` },
      { "Chỉ tiêu": "Tổng doanh thu thực thu (VNĐ)", "Giá trị": report.kpi.totalRevenueVnd },
      { "Chỉ tiêu": "Tổng số đơn đặt tour", "Giá trị": report.kpi.totalBookings },
      { "Chỉ tiêu": "Số giao dịch thanh toán thành công", "Giá trị": report.kpi.paidTransactionsCount },
      { "Chỉ tiêu": "Giá trị đơn trung bình AOV (VNĐ)", "Giá trị": report.kpi.avgOrderValueVnd },
      { "Chỉ tiêu": "Tổng lượt hành khách", "Giá trị": report.kpi.totalPassengers },
      { "Chỉ tiêu": "Số đơn hủy", "Giá trị": report.kpi.cancelledCount },
      { "Chỉ tiêu": "Tỷ lệ hủy (%)", "Giá trị": report.kpi.cancellationRatePercent },
      { "Chỉ tiêu": "Tổng tiền giảm giá Voucher (VNĐ)", "Giá trị": report.kpi.totalDiscountGrantedVnd },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overviewRows), "Tong_quan");

    const seriesRows = report.revenueSeries.map((r) => ({
      "Mốc thời gian": r.label,
      "Đơn mới": r.bookingCount,
      "Thanh toán thành công": r.paymentSuccessCount,
      "Tỷ lệ chuyển đổi (%)": r.conversionRatePercent,
      "Doanh thu (VNĐ)": r.revenueVnd,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(seriesRows), "Theo_moc_thoi_gian");

    const topRows = report.topToursByRevenue.map((t, i) => ({
      "Hạng": i + 1,
      "Mã Tour": t.tourId,
      "Tên Tour": t.tourName,
      "Số đơn": t.bookingCount,
      "Số khách": t.passengerCount,
      "Trung bình/đơn (VNĐ)": t.avgOrderValueVnd,
      "Doanh thu thực thu (VNĐ)": t.revenueVnd,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(topRows), "Top_Tour");

    XLSX.writeFile(wb, `bao-cao-thong-ke-${ymd(new Date())}.xlsx`);
  }

  const conversionRate =
    report && report.kpi.totalBookings > 0
      ? Math.min(
          100,
          Math.round((report.kpi.paidTransactionsCount / report.kpi.totalBookings) * 1000) / 10,
        )
      : 0;

  const seriesChartData =
    report?.revenueSeries.map((p) => ({
      label: p.label,
      revenueTrieu: Math.round((p.revenueVnd / 1_000_000) * 100) / 100,
      revenueVnd: p.revenueVnd,
      bookingCount: p.bookingCount,
      paymentSuccessCount: p.paymentSuccessCount,
    })) ?? [];

  const gatewayPieData =
    report?.revenueByGateway.map((g) => ({
      name: GATEWAY_LABELS[g.gateway] ?? g.gateway,
      value: g.revenueVnd,
      count: g.count,
    })) ?? [];

  const topTourChartData =
    report?.topToursByRevenue.slice(0, 6).map((t) => ({
      name: t.tourName.length > 26 ? `${t.tourName.slice(0, 26)}…` : t.tourName,
      revenueTrieu: Math.round((t.revenueVnd / 1_000_000) * 100) / 100,
      revenueVnd: t.revenueVnd,
    })) ?? [];

  const totalPax = Math.max(
    1,
    report?.passengerBreakdown.reduce((s, p) => s + p.count, 0) ?? 1,
  );

  return (
    <>
      <AdminHeader
        title="Thống kê & Báo cáo"
        subtitle="Phân tích doanh thu thực thu, tỷ lệ chuyển đổi, cổng thanh toán, top tour và voucher"
      />
      <main className="min-w-0 flex-1 space-y-6 overflow-auto p-5 sm:p-6">
        {/* Thanh công cụ lọc kỳ & xuất báo cáo */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: "day", label: "Theo ngày" },
                  { id: "month", label: "Theo tháng" },
                  { id: "year", label: "Theo năm" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGranularity(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    granularity === tab.id
                      ? "bg-white text-sky-700 shadow-sm dark:bg-slate-700 dark:text-sky-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => applyDayPreset(7)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              7 ngày qua
            </button>
            <button
              type="button"
              onClick={() => applyDayPreset(30)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              30 ngày qua
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {granularity === "day" ? (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <span className="text-xs text-slate-400">→</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            ) : granularity === "month" ? (
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {[curYear - 2, curYear - 1, curYear, curYear + 1].map((y) => (
                  <option key={y} value={String(y)}>
                    Năm {y}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={yearFrom}
                  onChange={(e) => setYearFrom(e.target.value)}
                  className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="number"
                  value={yearTo}
                  onChange={(e) => setYearTo(e.target.value)}
                  className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            )}

            <button
              type="button"
              disabled={!report || loading}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-sky-700 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Xuất Excel
            </button>

            <button
              type="button"
              disabled={!report || loading}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất CSV
            </button>
          </div>
        </section>

        {err ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {err}
          </div>
        ) : null}

        {loading && !report ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : report ? (
          <>
            {/* 5 Thẻ KPI Tài chính & Vận hành */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Doanh thu thực thu
                  </p>
                  <Wallet className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 truncate text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatVnd(report.kpi.totalRevenueVnd)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {report.kpi.paidTransactionsCount} giao dịch thành công
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Giá trị đơn TB (AOV)
                  </p>
                  <TrendingUp className="h-4 w-4 text-sky-600" />
                </div>
                <p className="mt-2 truncate text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatVnd(report.kpi.avgOrderValueVnd)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Trên {report.kpi.totalBookings} đơn đặt tour
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tỷ lệ chuyển đổi TT
                  </p>
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {conversionRate}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Thanh toán thành công / đơn
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng lượt hành khách
                  </p>
                  <Users className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {report.kpi.totalPassengers.toLocaleString("vi-VN")} khách
                </p>
                <p className="mt-1 truncate text-xs text-slate-500">
                  Ưu đãi: {formatVnd(report.kpi.totalDiscountGrantedVnd)}
                </p>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tỷ lệ hủy đơn
                  </p>
                  <Percent className="h-4 w-4 text-rose-500" />
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {report.kpi.cancellationRatePercent}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {report.kpi.cancelledCount} đơn đã hủy trong kỳ
                </p>
              </div>
            </section>

            {/* Biểu đồ chính: Doanh thu & Đơn đặt + Cơ cấu cổng thanh toán */}
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Biểu đồ Doanh thu (triệu VNĐ) & Số lượng đơn đặt tour
                    </h2>
                    <p className="text-xs text-slate-500">
                      Theo dõi tương quan giữa số đơn tạo mới, thanh toán thành công và doanh thu thực thu
                    </p>
                  </div>
                </div>
                <div className="h-[300px] w-full min-w-0">
                  {seriesChartData.length === 0 ? (
                    <p className="flex h-full items-center justify-center text-xs text-slate-400">
                      Không có dữ liệu trong kỳ đã chọn.
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={seriesChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" fontSize={12} stroke="#64748b" tickLine={false} />
                        <YAxis yAxisId="left" fontSize={12} stroke="#0284c7" tickLine={false} />
                        <YAxis yAxisId="right" orientation="right" fontSize={12} stroke="#10b981" tickLine={false} />
                        <Tooltip
                          formatter={(value: unknown, name: unknown) => {
                            if (name === "Doanh thu (triệu đ)") {
                              return [`${Number(value).toLocaleString("vi-VN")} tr đ`, String(name)];
                            }
                            return [String(value), String(name)];
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          yAxisId="left"
                          dataKey="revenueTrieu"
                          name="Doanh thu (triệu đ)"
                          fill="#0284c7"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={36}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="bookingCount"
                          name="Đơn mới"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="paymentSuccessCount"
                          name="TT thành công"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-3 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-sky-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Tỷ trọng theo cổng thanh toán
                  </h2>
                </div>
                <div className="h-[210px] w-full min-w-0">
                  {gatewayPieData.length === 0 ? (
                    <p className="flex h-full items-center justify-center text-xs text-slate-400">
                      Chưa có giao dịch thành công trong kỳ.
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={gatewayPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                        >
                          {gatewayPieData.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: unknown) => formatVnd(Number(val))} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div className="mt-2 space-y-1.5">
                  {gatewayPieData.map((g, idx) => (
                    <div key={g.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        {g.name} ({g.count} GD)
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatVnd(g.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Hàng 3: Biểu đồ Top Tour doanh thu & Cơ cấu hành khách / Trạng thái đơn */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Biểu đồ Top Tour doanh thu cao nhất (triệu VNĐ)
                </h2>
                <div className="h-[260px] w-full min-w-0">
                  {topTourChartData.length === 0 ? (
                    <p className="flex h-full items-center justify-center text-xs text-slate-400">
                      Chưa có dữ liệu tour phát sinh doanh thu.
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topTourChartData}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" fontSize={12} stroke="#64748b" />
                        <YAxis type="category" dataKey="name" width={150} fontSize={11} stroke="#475569" />
                        <Tooltip formatter={(val: unknown) => `${Number(val).toLocaleString("vi-VN")} tr đ`} />
                        <Bar dataKey="revenueTrieu" name="Doanh thu (triệu đ)" fill="#6366f1" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-4 flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Cơ cấu hành khách & Trạng thái đơn đặt tour
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {report.passengerBreakdown.map((p) => {
                    const pct =
                      report.kpi.totalPassengers > 0
                        ? Math.round((p.count / totalPax) * 1000) / 10
                        : 0;
                    return (
                      <div
                        key={p.ageType}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {p.label}
                        </p>
                        <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                          {p.count}
                        </p>
                        <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                          {pct}% tổng khách
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="mb-2.5 text-xs font-medium text-slate-500">
                    Phân bổ trạng thái booking trong kỳ
                  </p>
                  {report.bookingStatusBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400">Chưa có booking nào trong kỳ.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {report.bookingStatusBreakdown.map((s) => (
                        <span
                          key={s.status}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {STATUS_LABELS[s.status] ?? s.status}:{" "}
                          <strong className="tabular-nums">{s.count}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Bảng Top 10 Tour doanh thu cao nhất */}
            <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
              <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
                Chi tiết Top 10 Tour doanh thu cao nhất trong kỳ
              </h2>
              {report.topToursByRevenue.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Chưa có dữ liệu tour phát sinh doanh thu trong kỳ.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                        <th className="py-2.5 pr-3">#</th>
                        <th className="py-2.5 pr-3">Tên Tour</th>
                        <th className="py-2.5 pr-3 text-right">Số đơn</th>
                        <th className="py-2.5 pr-3 text-right">Số khách</th>
                        <th className="py-2.5 pr-3 text-right">TB / đơn</th>
                        <th className="py-2.5 text-right">Doanh thu thực thu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {report.topToursByRevenue.map((t, idx) => (
                        <tr key={t.tourId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 pr-3 font-semibold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-100">
                            <Link
                              href={`/tours/${t.tourId}/edit`}
                              className="hover:text-sky-600 hover:underline"
                            >
                              {t.tourName}
                            </Link>
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">
                            {t.bookingCount}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">
                            {t.passengerCount}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-slate-500">
                            {formatVnd(t.avgOrderValueVnd)}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatVnd(t.revenueVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Hàng cuối: Hiệu quả Voucher & Bảng đối soát theo mốc thời gian */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-4 flex items-center gap-2">
                  <TicketPercent className="h-4 w-4 text-amber-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hiệu quả mã giảm giá (Voucher)
                  </h2>
                </div>
                {report.voucherPerformance.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Chưa có đơn nào áp dụng mã giảm giá trong kỳ.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                          <th className="py-2 pr-3">Mã Voucher</th>
                          <th className="py-2 pr-3 text-right">Lượt dùng</th>
                          <th className="py-2 pr-3 text-right">Tổng tiền giảm</th>
                          <th className="py-2 text-right">Doanh số đơn</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {report.voucherPerformance.map((v) => (
                          <tr key={v.code}>
                            <td className="py-2 pr-3 font-mono font-semibold text-amber-700 dark:text-amber-400">
                              {v.code}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {v.usedCount}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums text-rose-600">
                              -{formatVnd(v.totalDiscountVnd)}
                            </td>
                            <td className="py-2 text-right font-semibold tabular-nums">
                              {formatVnd(v.revenueAfterDiscountVnd)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
                  Chi tiết đối soát theo mốc thời gian
                </h2>
                <div className="max-h-72 overflow-x-auto overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-white dark:bg-slate-900">
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                        <th className="py-2 pr-3">Mốc</th>
                        <th className="py-2 pr-3 text-right">Đơn mới</th>
                        <th className="py-2 pr-3 text-right">TT thành công</th>
                        <th className="py-2 pr-3 text-right">Chuyển đổi</th>
                        <th className="py-2 text-right">Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {report.revenueSeries.map((row) => (
                        <tr key={row.label}>
                          <td className="py-2 pr-3 font-medium">{row.label}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {row.bookingCount}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {row.paymentSuccessCount}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums text-slate-500">
                            {row.conversionRatePercent}%
                          </td>
                          <td className="py-2 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatVnd(row.revenueVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </>
  );
}
