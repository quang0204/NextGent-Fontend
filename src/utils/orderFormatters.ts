/**
 * Utilities for formatting order-related data across customer & portal views
 */

export const formatVND = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatCurrencyVND = formatVND;

export const cleanLogNote = (note?: string): string => {
  if (!note) return '';
  return note
    .replace(/\{"success":\s*true,\s*"data":\s*\{"status":\s*"INSPECTING"[^}]*\}\}/gi, 'Đang thẩm định ngoại quan & chức năng')
    .replace(/\{"success":\s*true[^}]*\}/gi, '')
    .replace(/\{"status":\s*"INSPECTING"[^}]*\}/gi, 'Đang thẩm định ngoại quan & chức năng')
    .replace(/\[Yêu cầu hoàn trả một phần:[^\]]*\]/gi, '')
    .trim();
};

export const normalizeOrderCode = (orderCode?: string): string => {
  if (!orderCode) return '';
  return orderCode.trim().replace(/^#/, '');
};

export const formatOrderRom = (it: any): string => {
  if (it?.romSnapshot && it.romSnapshot !== 'undefinedGB' && it.romSnapshot !== '0GB') {
    return String(it.romSnapshot);
  }
  const romVal = Number(it?.romGb || 0);
  return romVal > 0 ? `${romVal}GB` : '';
};

export const RETURN_POLICY_DAYS = 7; // Chính sách đổi trả sản phẩm trong vòng 7 ngày kể từ khi nhận hàng

export interface ReturnTimeEligibility {
  isEligible: boolean;
  daysRemaining: number;
  hoursRemaining: number;
  expired: boolean;
  completedTimeFormatted?: string;
}

export const getOrderReturnTimeEligibility = (order: any): ReturnTimeEligibility => {
  if (!order || order.status !== 'COMPLETED') {
    return { isEligible: false, daysRemaining: 0, hoursRemaining: 0, expired: false };
  }

  let completedMs: number | null = null;
  if (order.completedAt) {
    const t = new Date(order.completedAt).getTime();
    if (!isNaN(t)) completedMs = t;
  }
  if (!completedMs && order.statusHistory) {
    const compEvent = order.statusHistory.find((h: { status?: string }) => h.status === 'COMPLETED');
    if (compEvent && compEvent.time) {
      const timeStr = String(compEvent.time);
      const match = timeStr.match(/(\d{1,2}):(\d{1,2}):(\d{1,2})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (match) {
        const [, h, m, s, d, mo, y] = match;
        const parsed = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(m), Number(s)).getTime();
        if (!isNaN(parsed)) completedMs = parsed;
      } else {
        const parsed = new Date(timeStr).getTime();
        if (!isNaN(parsed)) completedMs = parsed;
      }
    }
  }
  if (!completedMs) {
    const parsed = order.updatedAt ? new Date(order.updatedAt).getTime() : (order.createdAt ? new Date(order.createdAt).getTime() : Date.now());
    completedMs = isNaN(parsed) ? Date.now() : parsed;
  }

  const deadlineMs = completedMs + RETURN_POLICY_DAYS * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const diffMs = deadlineMs - now;

  if (diffMs <= 0) {
    return { isEligible: false, daysRemaining: 0, hoursRemaining: 0, expired: true };
  }

  const daysRemaining = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  const hoursRemaining = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return {
    isEligible: true,
    daysRemaining,
    hoursRemaining,
    expired: false,
    completedTimeFormatted: new Date(completedMs).toLocaleDateString('vi-VN'),
  };
};

export interface FeaturedProductPricingInput {
  maxPrice?: number;
  originalPrice?: number;
  minPrice?: number;
  salePrice?: number;
  soldCount?: number;
  isFlashSale?: boolean;
  promotion?: unknown;
  discountPercent?: number;
}

export const mapFeaturedProductPricing = (it: FeaturedProductPricingInput) => ({
  listPrice: Number(it.maxPrice || it.originalPrice || it.minPrice || it.salePrice || 0),
  salePrice: Number(it.salePrice ?? it.minPrice ?? it.originalPrice ?? 0),
  soldCount: it.soldCount ?? 0,
  isFlashSale:
    it.isFlashSale ?? Boolean(it.promotion || (it.discountPercent && it.discountPercent > 0)),
});

export const isTicketWaiting = (st?: string): boolean =>
  st === 'WAITING' || st === 'OPEN' || st === 'IN_PROGRESS';

export const isTicketRejected = (st?: string): boolean =>
  st === 'REJECTED' || st === 'CLOSED';

export const getCountdownParts = (endAt: string | undefined, nowMs: number) => {
  let targetMs = endAt ? new Date(endAt).getTime() : NaN;
  if (!Number.isFinite(targetMs)) {
    const endOfDay = new Date(nowMs);
    endOfDay.setHours(23, 59, 59, 999);
    targetMs = endOfDay.getTime();
  }
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    hours: pad(Math.floor(diffSec / 3600)),
    minutes: pad(Math.floor((diffSec % 3600) / 60)),
    seconds: pad(diffSec % 60),
  };
};

export const parseRefundAmount = (raw: unknown): number | undefined =>
  raw !== null && raw !== undefined ? Number(raw) : undefined;

export const calcSuggestedRefund = (req: {
  orderTotalAmount?: number;
  items?: Array<{ unitPrice?: number; quantity?: number }>;
}): number => {
  const itemsTotal = (req.items || []).reduce(
    (s, i) => s + Number(i.unitPrice || 0) * Number(i.quantity || 1),
    0
  );
  return req.orderTotalAmount && req.orderTotalAmount > 0 ? req.orderTotalAmount : itemsTotal;
};

export const resolveOrderReturnStatus = (ord: {
  returnStatus?: string;
  paymentStatus?: string;
  statusHistory?: Array<{ note?: string }>;
}): string | undefined => {
  const rejectNote = (ord.statusHistory || []).find((h) => {
    const lower = (h.note || '').toLowerCase();
    return lower.includes('đổi trả') && lower.includes('bị từ chối');
  })?.note;
  return (
    ord.returnStatus ||
    (ord.paymentStatus === 'REFUNDED' ? 'APPROVED' : rejectNote ? 'REJECTED' : undefined)
  );
};

export const validateVariantPrices = (listPrice: number, salePrice: number): string | null => {
  if (!Number.isFinite(listPrice) || listPrice <= 0) return 'Giá niêm yết phải > 0';
  if (!Number.isFinite(salePrice) || salePrice <= 0) return 'Giá bán phải > 0';
  if (salePrice > listPrice) return 'Giá bán không được lớn hơn giá niêm yết';
  return null;
};

export interface CartStockCheckItem {
  isAvailable?: boolean;
  inStock?: boolean;
  availableStock?: number;
  availableQty?: number;
  quantity: number;
}

export const isCartItemOutOfStock = (item: CartStockCheckItem): boolean => {
  const effectiveStock =
    item.availableStock !== undefined ? item.availableStock : Number(item.availableQty ?? 0);
  return item.inStock === false || effectiveStock <= 0;
};

export const canProceedToCheckout = (selectedItems: CartStockCheckItem[]): boolean => {
  if (!selectedItems.length) return false;
  return selectedItems.every((i) => {
    const effectiveStock =
      i.availableStock !== undefined ? i.availableStock : Number(i.availableQty ?? 0);
    return i.isAvailable !== false && !isCartItemOutOfStock(i) && i.quantity <= effectiveStock;
  });
};

export const resolveReactivatedVariants = <T extends { variantId: number; isActive?: boolean }>(
  variants: T[],
  savedPausedIds: number[],
  enableAll: boolean
): Array<T & { isActive: boolean }> =>
  variants.map((v) => ({
    ...v,
    isActive: enableAll ? true : !savedPausedIds.includes(v.variantId),
  }));

export interface VoucherDealCandidate {
  voucherId: number;
  code: string;
  isActive?: boolean;
  discountType?: string;
  discountValue?: number;
  maxDiscount?: number;
  minOrderValue?: number;
  startAt?: string;
  expiredAt?: string;
  remainingCount?: number;
  usageLimit?: number;
  usedCount?: number;
}

const parseVoucherBoundaryTime = (raw?: string, isEnd = false): number => {
  if (!raw || !raw.trim()) return NaN;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return isEnd
      ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
      : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }
  return new Date(trimmed).getTime();
};

export const selectTopActiveVouchers = <T extends VoucherDealCandidate>(
  list: T[],
  nowMs: number,
  topN = 5
): T[] => {
  const isValid = (v: T) => {
    if (v.isActive === false) return false;
    if (Number(v.discountValue || 0) <= 0) return false;
    const startMs = parseVoucherBoundaryTime(v.startAt, false);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
    const endMs = parseVoucherBoundaryTime(v.expiredAt, true);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
    if (typeof v.remainingCount === 'number' && v.remainingCount <= 0) return false;
    if (
      typeof v.usageLimit === 'number' &&
      v.usageLimit > 0 &&
      Number(v.usedCount || 0) >= v.usageLimit
    ) {
      return false;
    }
    return true;
  };
  const estimate = (v: T) => {
    const type = String(v.discountType || '').toUpperCase();
    if (type === 'PERCENT' || type === 'PERCENTAGE') {
      const baseOrder = Math.max(Number(v.minOrderValue || 0), 10_000_000);
      let est = Math.round((baseOrder * Number(v.discountValue || 0)) / 100);
      if (v.maxDiscount && Number(v.maxDiscount) > 0) est = Math.min(est, Number(v.maxDiscount));
      return est;
    }
    return Number(v.discountValue || 0);
  };
  return list
    .filter(isValid)
    .sort(
      (a, b) =>
        estimate(b) - estimate(a) || Number(a.minOrderValue || 0) - Number(b.minOrderValue || 0)
    )
    .slice(0, topN);
};

export const revalidateCartVoucher = async (
  appliedVoucher: string | null,
  subtotal: number,
  lastValidated: { code: string; subtotal: number } | null,
  applyFn: (
    code: string,
    subtotal: number
  ) => Promise<{ success: boolean; message?: string; data?: { discountAmount?: number } }>
): Promise<{ action: 'noop' | 'clear' | 'skip' | 'update'; discount?: number; message?: string }> => {
  if (!appliedVoucher) return { action: 'noop' };
  if (subtotal <= 0) return { action: 'clear', discount: 0 };
  if (lastValidated && lastValidated.code === appliedVoucher && lastValidated.subtotal === subtotal) {
    return { action: 'skip' };
  }
  const res = await applyFn(appliedVoucher, subtotal);
  if (!res.success) return { action: 'clear', discount: 0, message: res.message };
  return { action: 'update', discount: res.data?.discountAmount || 0 };
};

export const calcCheckoutSubtotal = (
  items: Array<{ unitPrice: number; quantity: number }>
): number => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

export const calcVoucherPercentageDiscount = (
  subtotal: number,
  discountPercent: number,
  maxDiscountAmount?: number
): number => {
  const raw = (subtotal * discountPercent) / 100;
  return maxDiscountAmount !== undefined && maxDiscountAmount > 0
    ? Math.min(raw, maxDiscountAmount)
    : raw;
};

export const calcAvailableQty = (onHand: number, reserved: number): number =>
  Math.max(0, onHand - reserved);

export const resolveCheckoutItems = <T extends { id: string }>(input: {
  isBuyNow: boolean;
  buyNowItem: T | null;
  cartItems: T[];
  selectedItemIds: string[];
}): T[] => {
  if (input.isBuyNow) return input.buyNowItem ? [input.buyNowItem] : [];
  return input.cartItems.filter((item) => input.selectedItemIds.includes(item.id));
};

export const paginateItems = <T>(items: T[], page: number, pageSize: number) => {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const sliced = items.slice(startIndex, startIndex + pageSize);
  const startItem = totalItems === 0 ? 0 : startIndex + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const pages = Array.from({ length: totalPages }, (_, idx) => idx + 1);
  return { totalItems, totalPages, safePage, startItem, endItem, items: sliced, pages };
};

