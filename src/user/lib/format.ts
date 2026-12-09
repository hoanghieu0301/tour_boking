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
