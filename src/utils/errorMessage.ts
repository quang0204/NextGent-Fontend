/**
 * Chuẩn hóa thông báo lỗi trả về từ API/Axios sang tiếng Việt tự nhiên,
 * tránh rò rỉ các chuỗi lỗi kỹ thuật tiếng Anh ("Network Error", "timeout...", "Request failed...").
 */
const ENGLISH_ERROR_PATTERNS = [
  /^network error$/i,
  /^request failed with status code/i,
  /^timeout of \d+ms exceeded/i,
  /^canceled$/i,
  /^err_/i,
  /^failed to fetch/i,
  /^load failed/i,
  /^unexpected token/i,
  /^internal server error$/i,
  /^bad gateway$/i,
  /^service unavailable$/i,
  /^gateway timeout$/i,
  /^unauthorized$/i,
  /^forbidden$/i,
  /^not found$/i,
  /^bad request$/i,
];

export function isRawTechnicalError(msg: string): boolean {
  const trimmed = msg.trim();
  if (!trimmed) return true;
  if (ENGLISH_ERROR_PATTERNS.some((re) => re.test(trimmed))) return true;
  if (/https?:\/\/localhost/i.test(trimmed)) return true;
  return false;
}

export function getVietnameseErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    code?: string;
    message?: string;
    response?: { status?: number; data?: { message?: string; error?: string } };
  } | null;

  if (!err) return fallback;

  const serverMsg = err.response?.data?.message || err.response?.data?.error;
  if (typeof serverMsg === 'string' && serverMsg.trim() && !isRawTechnicalError(serverMsg)) {
    return serverMsg.trim();
  }

  const status = err.response?.status;
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
  if (status && status >= 500) return 'Hệ thống đang bận hoặc gặp sự cố tạm thời. Vui lòng thử lại sau.';

  if (err.code === 'ECONNABORTED' || (typeof err.message === 'string' && /timeout/i.test(err.message))) {
    return 'Kết nối quá thời gian chờ. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (err.code === 'ERR_NETWORK' || (typeof err.message === 'string' && /network error/i.test(err.message))) {
    return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.';
  }

  if (typeof err.message === 'string' && err.message.trim() && !isRawTechnicalError(err.message)) {
    return err.message.trim();
  }

  return fallback;
}
