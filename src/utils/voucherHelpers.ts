const formatVND = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);

export type VoucherLifecycleStatus =
  | 'ACTIVE'
  | 'UPCOMING'
  | 'INACTIVE'
  | 'EXHAUSTED'
  | 'EXPIRED';

export type NormalizedDiscountType = 'FIXED' | 'PERCENT';

export interface VoucherLike {
  voucherId?: number;
  code: string;
  voucherName?: string | null;
  discountType?: string | null;
  discountValue?: number | null;
  maxDiscount?: number | null;
  minOrderValue?: number | null;
  usageLimit?: number | null;
  usedCount?: number | null;
  remainingCount?: number | null;
  startAt?: string | null;
  expiredAt?: string | null;
  isActive?: boolean | null;
}

export interface VoucherStatusMeta {
  status: VoucherLifecycleStatus;
  label: string;
  shortNote: string;
  isUsable: boolean;
}

export interface VoucherUsageInfo {
  used: number;
  limit: number | null;
  remaining: number | null;
  isUnlimited: boolean;
  isExhausted: boolean;
  percent: number;
  text: string;
  summaryText: string;
}

export const normalizeDiscountType = (rawType?: string | null): NormalizedDiscountType => {
  const upper = String(rawType || '').trim().toUpperCase();
  if (upper === 'PERCENT' || upper === 'PERCENTAGE') {
    return 'PERCENT';
  }
  return 'FIXED';
};

export const parseVoucherDateMs = (raw?: string | null, isEnd = false): number => {
  if (!raw || !String(raw).trim()) return NaN;
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return isEnd
      ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
      : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }
  return new Date(trimmed).getTime();
};

/**
 * Xác định trạng thái voucher theo thứ tự ưu tiên nhất quán với backend:
 * 1. EXPIRED (đã quá hoặc đúng mốc end_date)
 * 2. INACTIVE (is_active = false - không hiển thị như đang hoạt động dù còn hạn)
 * 3. EXHAUSTED (used_count >= usage_limit khi usage_limit có giới hạn)
 * 4. UPCOMING (chưa đến start_date)
 * 5. ACTIVE (đang áp dụng hợp lệ)
 */
export const resolveVoucherStatus = (
  voucher: VoucherLike,
  nowMs = Date.now()
): VoucherLifecycleStatus => {
  const endMs = parseVoucherDateMs(voucher.expiredAt, true);
  if (Number.isFinite(endMs) && nowMs >= endMs) {
    return 'EXPIRED';
  }

  if (voucher.isActive === false) {
    return 'INACTIVE';
  }

  const used = Math.max(0, Number(voucher.usedCount ?? 0) || 0);
  const hasLimit =
    voucher.usageLimit !== null &&
    voucher.usageLimit !== undefined &&
    Number.isFinite(Number(voucher.usageLimit));
  const limit = hasLimit ? Math.max(0, Number(voucher.usageLimit)) : null;

  const hasRemaining =
    voucher.remainingCount !== null &&
    voucher.remainingCount !== undefined &&
    Number.isFinite(Number(voucher.remainingCount));

  if ((limit !== null && used >= limit) || (hasRemaining && Number(voucher.remainingCount) <= 0)) {
    return 'EXHAUSTED';
  }

  const startMs = parseVoucherDateMs(voucher.startAt, false);
  if (Number.isFinite(startMs) && nowMs < startMs) {
    return 'UPCOMING';
  }

  return 'ACTIVE';
};

export const getVoucherStatusMeta = (status: VoucherLifecycleStatus): VoucherStatusMeta => {
  switch (status) {
    case 'ACTIVE':
      return {
        status,
        label: 'ĐANG ÁP DỤNG',
        shortNote: 'Có thể áp dụng ngay',
        isUsable: true,
      };
    case 'UPCOMING':
      return {
        status,
        label: 'SẮP DIỄN RA',
        shortNote: 'Chưa đến thời gian áp dụng',
        isUsable: false,
      };
    case 'INACTIVE':
      return {
        status,
        label: 'TẠM NGƯNG',
        shortNote: 'Voucher đang tạm khóa',
        isUsable: false,
      };
    case 'EXHAUSTED':
      return {
        status,
        label: 'HẾT LƯỢT',
        shortNote: 'Đã hết lượt sử dụng',
        isUsable: false,
      };
    case 'EXPIRED':
      return {
        status,
        label: 'HẾT HẠN',
        shortNote: 'Đã quá thời gian hiệu lực',
        isUsable: false,
      };
  }
};

export const formatVoucherValueShort = (voucher: VoucherLike): string => {
  const type = normalizeDiscountType(voucher.discountType);
  const rawVal = Math.max(0, Number(voucher.discountValue ?? 0) || 0);
  if (type === 'PERCENT') {
    const cleanPct = Number.isInteger(rawVal) ? String(rawVal) : String(Number(rawVal.toFixed(1)));
    return `${cleanPct}%`;
  }
  return formatVND(rawVal);
};

export const formatVoucherHeadline = (voucher: VoucherLike): string => {
  return `Giảm ${formatVoucherValueShort(voucher)}`;
};

export const formatVoucherCompactStub = (voucher: VoucherLike): string => {
  const type = normalizeDiscountType(voucher.discountType);
  const rawVal = Math.max(0, Number(voucher.discountValue ?? 0) || 0);
  if (type === 'PERCENT') {
    const cleanPct = Number.isInteger(rawVal) ? String(rawVal) : String(Number(rawVal.toFixed(1)));
    return `-${cleanPct}%`;
  }
  if (rawVal >= 1_000_000 && rawVal % 1_000_000 === 0) {
    return `-${rawVal / 1_000_000}Tr`;
  }
  if (rawVal >= 1_000 && rawVal % 1_000 === 0 && rawVal < 1_000_000) {
    return `-${rawVal / 1_000}K`;
  }
  return `-${formatVND(rawVal)}`;
};

export const getVoucherUsageInfo = (voucher: VoucherLike): VoucherUsageInfo => {
  const used = Math.max(0, Math.floor(Number(voucher.usedCount ?? 0) || 0));
  const hasLimit =
    voucher.usageLimit !== null &&
    voucher.usageLimit !== undefined &&
    Number.isFinite(Number(voucher.usageLimit));
  const limit = hasLimit ? Math.max(0, Math.floor(Number(voucher.usageLimit))) : null;

  if (limit === null) {
    return {
      used,
      limit: null,
      remaining: null,
      isUnlimited: true,
      isExhausted: false,
      percent: 0,
      text: `Đã sử dụng ${used} lượt`,
      summaryText: 'Không giới hạn',
    };
  }

  if (limit === 0) {
    return {
      used,
      limit: 0,
      remaining: 0,
      isUnlimited: false,
      isExhausted: true,
      percent: 100,
      text: `Đã sử dụng ${used}/0 lượt`,
      summaryText: 'Đã hết lượt',
    };
  }

  const remaining = Math.max(0, limit - used);
  const isExhausted = used >= limit;
  const percent = Math.min(100, Math.max(0, Math.round((used / limit) * 100)));

  return {
    used,
    limit,
    remaining,
    isUnlimited: false,
    isExhausted,
    percent,
    text: `Đã sử dụng ${used}/${limit} lượt`,
    summaryText: isExhausted ? 'Đã hết lượt' : `Còn ${remaining} lượt`,
  };
};

export const formatVoucherDateTime = (
  raw?: string | null,
  fallback = 'Không giới hạn'
): string => {
  if (!raw || !String(raw).trim()) return fallback;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    return String(raw).replace('T', ' ').replace('Z', '');
  }
  const timePart = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const datePart = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return `${timePart} • ${datePart}`;
};

export const formatVoucherShortDate = (
  raw?: string | null,
  fallback = 'Không giới hạn'
): string => {
  if (!raw || !String(raw).trim()) return fallback;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};
