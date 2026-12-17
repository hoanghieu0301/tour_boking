export function formatVnd(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) {
    return "Liên hệ";
  }
  return `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
}

export function errorMessage(body: unknown, networkError?: boolean): string {
  if (networkError) {
    return "Không kết nối được máy chủ API. Vui lòng kiểm tra kết nối hoặc backend.";
  }
  if (body && typeof body === "object" && "message" in body) {
    const msg = (body as { message: unknown }).message;
    if (typeof msg === "string" && msg.trim()) {
      return msg;
    }
    if (Array.isArray(msg) && msg.length > 0) {
      return msg.map((m) => String(m)).join(". ");
    }
  }
  return "Đã có lỗi xảy ra";
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Mốc 00:00:00 hôm nay theo giờ Việt Nam (UTC+7), đồng nhất giữa SSR và Client. */
export function getVietnamTodayStartMs(): number {
  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  return (
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()) -
    VN_OFFSET_MS
  );
}

export function hasUpcomingAvailableSchedule(
  schedules?: Array<{
    startDate?: string | null;
    remainingSeats?: number | null;
  }> | null,
): boolean {
  const todayMs = getVietnamTodayStartMs();
  return (schedules ?? []).some((s) => {
    if (!s.startDate) return false;
    const start = new Date(s.startDate).getTime();
    if (Number.isNaN(start) || start < todayMs) return false;
    return s.remainingSeats == null || s.remainingSeats > 0;
  });
}
