import test from 'node:test';
import assert from 'node:assert/strict';

test('Product mapping: preserves featured originalPrice/salePrice and defaults soldCount to 0', () => {
  const mapFeatured = (it) => ({
    listPrice: Number(it.maxPrice || it.originalPrice || it.minPrice || it.salePrice || 0),
    salePrice: Number(it.salePrice ?? it.minPrice ?? it.originalPrice ?? 0),
    soldCount: it.soldCount ?? 0,
    isFlashSale: it.isFlashSale ?? Boolean(it.promotion || (it.discountPercent && it.discountPercent > 0)),
  });

  const featuredRes = mapFeatured({
    productId: 1,
    originalPrice: 36990000,
    salePrice: 33990000,
    discountPercent: 8,
    promotion: { promotionId: 1 },
  });
  assert.equal(featuredRes.listPrice, 36990000);
  assert.equal(featuredRes.salePrice, 33990000);
  assert.equal(featuredRes.soldCount, 0);
  assert.equal(featuredRes.isFlashSale, true);
});

test('Order item ROM snapshot: ignores undefined/0GB and avoids undefinedGB bug', () => {
  const formatOrderRom = (it) => {
    if (it?.romSnapshot && it.romSnapshot !== 'undefinedGB' && it.romSnapshot !== '0GB') {
      return String(it.romSnapshot);
    }
    const romVal = Number(it?.romGb || 0);
    return romVal > 0 ? `${romVal}GB` : '';
  };

  assert.equal(formatOrderRom({ romSnapshot: '256GB' }), '256GB');
  assert.equal(formatOrderRom({ romSnapshot: '0GB' }), '');
  assert.equal(formatOrderRom({ romSnapshot: 'undefinedGB', romGb: 128 }), '128GB');
  assert.equal(formatOrderRom({ romGb: 0 }), '');
});

test('Ticket status helpers: treats OPEN/IN_PROGRESS as waiting and CLOSED/REJECTED as rejected', () => {
  const isTicketWaiting = (st) => st === 'WAITING' || st === 'OPEN' || st === 'IN_PROGRESS';
  const isTicketRejected = (st) => st === 'REJECTED' || st === 'CLOSED';

  assert.equal(isTicketWaiting('OPEN'), true);
  assert.equal(isTicketWaiting('IN_PROGRESS'), true);
  assert.equal(isTicketWaiting('WAITING'), true);
  assert.equal(isTicketWaiting('RESOLVED'), false);
  assert.equal(isTicketRejected('OPEN'), false);
  assert.equal(isTicketRejected('CLOSED'), true);
  assert.equal(isTicketRejected('REJECTED'), true);
});

test('Flash sale countdown: calculates HH:MM:SS accurately and clamps at zero', () => {
  const getCountdownParts = (endAt, nowMs) => {
    let targetMs = endAt ? new Date(endAt).getTime() : NaN;
    if (!Number.isFinite(targetMs)) {
      const endOfDay = new Date(nowMs);
      endOfDay.setHours(23, 59, 59, 999);
      targetMs = endOfDay.getTime();
    }
    const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
    const pad = (n) => String(n).padStart(2, '0');
    return {
      hours: pad(Math.floor(diffSec / 3600)),
      minutes: pad(Math.floor((diffSec % 3600) / 60)),
      seconds: pad(diffSec % 60),
    };
  };

  const now = new Date('2026-11-10T10:00:00Z').getTime();
  assert.deepEqual(
    getCountdownParts('2026-11-10T13:24:58Z', now),
    { hours: '03', minutes: '24', seconds: '58' }
  );
  assert.deepEqual(
    getCountdownParts('2026-11-10T13:24:58Z', now + 1000),
    { hours: '03', minutes: '24', seconds: '57' }
  );
  assert.deepEqual(
    getCountdownParts('2026-11-10T09:00:00Z', now),
    { hours: '00', minutes: '00', seconds: '00' }
  );
});

test('Return refund amount: prefers orderTotalAmount after voucher and ignores null refundAmount when PENDING', () => {
  const parseRefundAmount = (raw) => (raw !== null && raw !== undefined ? Number(raw) : undefined);
  const calcSuggestedRefund = (req) => {
    const itemsTotal = (req.items || []).reduce((s, i) => s + Number(i.unitPrice || 0) * Number(i.quantity || 1), 0);
    return req.orderTotalAmount && req.orderTotalAmount > 0 ? req.orderTotalAmount : itemsTotal;
  };

  assert.equal(parseRefundAmount(null), undefined);
  assert.equal(parseRefundAmount(0), 0);
  assert.equal(parseRefundAmount(34990000), 34990000);

  // Voucher case: item sum 25.2M, customer actually paid finalAmount 25.1M
  assert.equal(
    calcSuggestedRefund({ orderTotalAmount: 25100000, items: [{ unitPrice: 25200000, quantity: 1 }] }),
    25100000
  );
  // Fallback when orderTotalAmount not present
  assert.equal(
    calcSuggestedRefund({ items: [{ unitPrice: 3590000, quantity: 1 }] }),
    3590000
  );
});

test('Order return check: REFUNDED/APPROVED/REJECTED/PENDING all surface in return tab with distinct states', () => {
  const resolveReturnStatus = (ord) => {
    const rejectNote = (ord.statusHistory || []).find((h) => {
      const lower = (h.note || '').toLowerCase();
      return lower.includes('đổi trả') && lower.includes('bị từ chối');
    })?.note;
    return ord.returnStatus || (ord.paymentStatus === 'REFUNDED' ? 'APPROVED' : rejectNote ? 'REJECTED' : undefined);
  };

  assert.equal(resolveReturnStatus({ paymentStatus: 'REFUNDED', statusHistory: [] }), 'APPROVED');
  assert.equal(resolveReturnStatus({ returnStatus: 'REJECTED', paymentStatus: 'PAID', statusHistory: [] }), 'REJECTED');
  assert.equal(
    resolveReturnStatus({
      paymentStatus: 'PAID',
      statusHistory: [{ note: 'Yêu cầu đổi trả #RMA-38 bị từ chối: Mất tem' }],
    }),
    'REJECTED'
  );
  assert.equal(resolveReturnStatus({ paymentStatus: 'PAID', statusHistory: [] }), undefined);
});

test('Variant price validation: rejects salePrice > listPrice or <= 0', () => {
  const validateVariantPrices = (listPrice, salePrice) => {
    if (!Number.isFinite(listPrice) || listPrice <= 0) return 'Giá niêm yết phải > 0';
    if (!Number.isFinite(salePrice) || salePrice <= 0) return 'Giá bán phải > 0';
    if (salePrice > listPrice) return 'Giá bán không được lớn hơn giá niêm yết';
    return null;
  };

  assert.equal(validateVariantPrices(25000000, 23500000), null);
  assert.equal(validateVariantPrices(25000000, 25000000), null);
  assert.equal(validateVariantPrices(25000000, 26000000), 'Giá bán không được lớn hơn giá niêm yết');
  assert.equal(validateVariantPrices(0, 1000000), 'Giá niêm yết phải > 0');
  assert.equal(validateVariantPrices(25000000, 0), 'Giá bán phải > 0');
});

test('Cart checkout guard: blocks out-of-stock or unavailable selected items', () => {
  const isOutOfStock = (item) => {
    const effectiveStock = item.availableStock !== undefined ? item.availableStock : item.availableQty;
    return item.inStock === false || effectiveStock <= 0;
  };
  const canProceedToCheckout = (selectedItems) => {
    if (!selectedItems.length) return false;
    return selectedItems.every((i) => {
      const effectiveStock = i.availableStock !== undefined ? i.availableStock : i.availableQty;
      return i.isAvailable !== false && !isOutOfStock(i) && i.quantity <= effectiveStock;
    });
  };

  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 5, quantity: 2 }]), true);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: false, availableStock: 0, quantity: 1 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 0, quantity: 1 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 1, quantity: 2 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: false, inStock: true, availableStock: 5, quantity: 1 }]), false);
});

test('Product reactivation: preserves individually paused variant states unless explicitly enabled', () => {
  const resolveReactivatedVariants = (variants, savedPausedIds, enableAll) =>
    variants.map((v) => ({
      ...v,
      isActive: enableAll ? true : !savedPausedIds.includes(v.variantId),
    }));

  const variants = [
    { variantId: 101, sku: 'SKU-1', isActive: false },
    { variantId: 102, sku: 'SKU-2', isActive: false },
  ];

  const preserved = resolveReactivatedVariants(variants, [102], false);
  assert.equal(preserved[0].isActive, true);
  assert.equal(preserved[1].isActive, false);

  const allOn = resolveReactivatedVariants(variants, [102], true);
  assert.equal(allOn[0].isActive, true);
  assert.equal(allOn[1].isActive, true);
});

test('Top vouchers selection: excludes expired/upcoming/exhausted vouchers and returns top 5 best deals', () => {
  const parseTime = (raw, isEnd = false) => {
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

  const isValid = (v, nowMs) => {
    if (v.isActive === false) return false;
    if (Number(v.discountValue || 0) <= 0) return false;
    const startMs = parseTime(v.startAt, false);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
    const endMs = parseTime(v.expiredAt, true);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
    if (typeof v.remainingCount === 'number' && v.remainingCount <= 0) return false;
    if (typeof v.usageLimit === 'number' && v.usageLimit > 0 && v.usedCount >= v.usageLimit) return false;
    return true;
  };

  const estimate = (v) => {
    const type = String(v.discountType || '').toUpperCase();
    if (type === 'PERCENT' || type === 'PERCENTAGE') {
      const baseOrder = Math.max(Number(v.minOrderValue || 0), 10_000_000);
      let est = Math.round((baseOrder * Number(v.discountValue || 0)) / 100);
      if (v.maxDiscount && Number(v.maxDiscount) > 0) est = Math.min(est, Number(v.maxDiscount));
      return est;
    }
    return Number(v.discountValue || 0);
  };

  const selectTop5 = (list, nowMs) =>
    list
      .filter((v) => isValid(v, nowMs))
      .sort((a, b) => estimate(b) - estimate(a) || Number(a.minOrderValue || 0) - Number(b.minOrderValue || 0))
      .slice(0, 5);

  const nowMs = new Date('2026-11-30T14:00:00Z').getTime();
  const list = [
    { voucherId: 1, code: 'EXPIRED_BIG', discountType: 'FIXED', discountValue: 5000000, minOrderValue: 0, remainingCount: 10, expiredAt: '2026-11-29T23:59:59Z' },
    { voucherId: 2, code: 'UPCOMING', discountType: 'FIXED', discountValue: 3000000, minOrderValue: 0, remainingCount: 10, startAt: '2026-12-05T00:00:00Z', expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 3, code: 'EXHAUSTED', discountType: 'FIXED', discountValue: 2000000, minOrderValue: 0, remainingCount: 0, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 4, code: 'BEST_PCT', discountType: 'PERCENT', discountValue: 15, maxDiscount: 2000000, minOrderValue: 5000000, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 5, code: 'BIG_FIXED', discountType: 'FIXED', discountValue: 1000000, minOrderValue: 10000000, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 6, code: 'EASY_500K', discountType: 'FIXED', discountValue: 500000, minOrderValue: 1000000, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 7, code: 'HARD_500K', discountType: 'FIXED', discountValue: 500000, minOrderValue: 8000000, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 8, code: 'PCT_CAP_300K', discountType: 'PERCENT', discountValue: 10, maxDiscount: 300000, minOrderValue: 2000000, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
    { voucherId: 9, code: 'SMALL_100K', discountType: 'FIXED', discountValue: 100000, minOrderValue: 0, remainingCount: 5, expiredAt: '2026-12-31T23:59:59Z' },
  ];

  const top5 = selectTop5(list, nowMs);
  assert.equal(top5.length, 5);
  assert.deepEqual(
    top5.map((v) => v.code),
    ['BEST_PCT', 'BIG_FIXED', 'EASY_500K', 'HARD_500K', 'PCT_CAP_300K']
  );
});

test('Cart voucher auto-revalidation: clears or recalculates voucher when subtotal changes', async () => {
  const revalidateCartVoucher = async (appliedVoucher, subtotal, lastValidated, applyFn) => {
    if (!appliedVoucher) return { action: 'noop' };
    if (subtotal <= 0) return { action: 'clear', discount: 0 };
    if (lastValidated && lastValidated.code === appliedVoucher && lastValidated.subtotal === subtotal) {
      return { action: 'skip' };
    }
    const res = await applyFn(appliedVoucher, subtotal);
    if (!res.success) return { action: 'clear', discount: 0, message: res.message };
    return { action: 'update', discount: res.data?.discountAmount || 0 };
  };

  const mockApply = async (code, subtotal) => {
    if (code === 'NEXTGEN500' && subtotal < 20000000) {
      return { success: false, message: 'Đơn hàng chưa đạt tối thiểu 20.000.000đ' };
    }
    if (code === 'TECHNEW10') {
      return { success: true, data: { discountAmount: Math.min(200000, Math.round(subtotal * 0.1)) } };
    }
    return { success: true, data: { discountAmount: 500000 } };
  };

  // Bỏ chọn hết sản phẩm -> tự gỡ voucher
  assert.deepEqual(await revalidateCartVoucher('NEXTGEN500', 0, null, mockApply), { action: 'clear', discount: 0 });
  // Giảm bớt sản phẩm xuống dưới mức tối thiểu -> tự gỡ voucher
  const belowMin = await revalidateCartVoucher('NEXTGEN500', 10000000, { code: 'NEXTGEN500', subtotal: 25000000 }, mockApply);
  assert.equal(belowMin.action, 'clear');
  assert.equal(belowMin.discount, 0);
  // Giảm số lượng với mã % -> tự tính lại mức giảm mới
  const recalc = await revalidateCartVoucher('TECHNEW10', 1200000, { code: 'TECHNEW10', subtotal: 3000000 }, mockApply);
  assert.deepEqual(recalc, { action: 'update', discount: 120000 });
  // Subtotal không đổi -> bỏ qua không gọi lặp API
  assert.deepEqual(await revalidateCartVoucher('TECHNEW10', 1200000, { code: 'TECHNEW10', subtotal: 1200000 }, mockApply), { action: 'skip' });
});
