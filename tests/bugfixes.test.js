import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapFeaturedProductPricing,
  formatOrderRom,
  isTicketWaiting,
  isTicketRejected,
  getCountdownParts,
  parseRefundAmount,
  calcSuggestedRefund,
  resolveOrderReturnStatus,
  validateVariantPrices,
  isCartItemOutOfStock,
  canProceedToCheckout,
  resolveReactivatedVariants,
  selectTopActiveVouchers,
  revalidateCartVoucher,
  cleanLogNote,
  normalizeOrderCode,
  getOrderReturnTimeEligibility,
} from '../src/utils/orderFormatters.ts';
import {
  isValidVietnamesePhone,
  isValidEmail,
  isSafeRedirectPath,
  normalizeImageMimeType,
} from '../src/utils/validators.ts';

test('Product mapping: preserves featured originalPrice/salePrice and defaults soldCount to 0', () => {
  const featuredRes = mapFeaturedProductPricing({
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
  assert.equal(formatOrderRom({ romSnapshot: '256GB' }), '256GB');
  assert.equal(formatOrderRom({ romSnapshot: '0GB' }), '');
  assert.equal(formatOrderRom({ romSnapshot: 'undefinedGB', romGb: 128 }), '128GB');
  assert.equal(formatOrderRom({ romGb: 0 }), '');
});

test('Ticket status helpers: treats OPEN/IN_PROGRESS as waiting and CLOSED/REJECTED as rejected', () => {
  assert.equal(isTicketWaiting('OPEN'), true);
  assert.equal(isTicketWaiting('IN_PROGRESS'), true);
  assert.equal(isTicketWaiting('WAITING'), true);
  assert.equal(isTicketWaiting('RESOLVED'), false);
  assert.equal(isTicketRejected('OPEN'), false);
  assert.equal(isTicketRejected('CLOSED'), true);
  assert.equal(isTicketRejected('REJECTED'), true);
});

test('Flash sale countdown: calculates HH:MM:SS accurately and clamps at zero', () => {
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
  assert.equal(parseRefundAmount(null), undefined);
  assert.equal(parseRefundAmount(0), 0);
  assert.equal(parseRefundAmount(34990000), 34990000);

  assert.equal(
    calcSuggestedRefund({ orderTotalAmount: 25100000, items: [{ unitPrice: 25200000, quantity: 1 }] }),
    25100000
  );
  assert.equal(
    calcSuggestedRefund({ items: [{ unitPrice: 3590000, quantity: 1 }] }),
    3590000
  );
});

test('Order return check: REFUNDED/APPROVED/REJECTED/PENDING all surface in return tab with distinct states', () => {
  assert.equal(resolveOrderReturnStatus({ paymentStatus: 'REFUNDED', statusHistory: [] }), 'APPROVED');
  assert.equal(resolveOrderReturnStatus({ returnStatus: 'REJECTED', paymentStatus: 'PAID', statusHistory: [] }), 'REJECTED');
  assert.equal(
    resolveOrderReturnStatus({
      paymentStatus: 'PAID',
      statusHistory: [{ note: 'Yêu cầu đổi trả #RMA-38 bị từ chối: Mất tem' }],
    }),
    'REJECTED'
  );
  assert.equal(resolveOrderReturnStatus({ paymentStatus: 'PAID', statusHistory: [] }), undefined);
});

test('Variant price validation: rejects salePrice > listPrice or <= 0', () => {
  assert.equal(validateVariantPrices(25000000, 23500000), null);
  assert.equal(validateVariantPrices(25000000, 25000000), null);
  assert.equal(validateVariantPrices(25000000, 26000000), 'Giá bán không được lớn hơn giá niêm yết');
  assert.equal(validateVariantPrices(0, 1000000), 'Giá niêm yết phải > 0');
  assert.equal(validateVariantPrices(25000000, 0), 'Giá bán phải > 0');
});

test('Cart checkout guard: blocks out-of-stock or unavailable selected items', () => {
  assert.equal(isCartItemOutOfStock({ inStock: false, availableStock: 5, quantity: 1 }), true);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 5, quantity: 2 }]), true);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: false, availableStock: 0, quantity: 1 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 0, quantity: 1 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: true, inStock: true, availableStock: 1, quantity: 2 }]), false);
  assert.equal(canProceedToCheckout([{ isAvailable: false, inStock: true, availableStock: 5, quantity: 1 }]), false);
});

test('Product reactivation: preserves individually paused variant states unless explicitly enabled', () => {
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

  const top5 = selectTopActiveVouchers(list, nowMs);
  assert.equal(top5.length, 5);
  assert.deepEqual(
    top5.map((v) => v.code),
    ['BEST_PCT', 'BIG_FIXED', 'EASY_500K', 'HARD_500K', 'PCT_CAP_300K']
  );
});

test('Cart voucher auto-revalidation: clears or recalculates voucher when subtotal changes', async () => {
  const mockApply = async (code, subtotal) => {
    if (code === 'NEXTGEN500' && subtotal < 20000000) {
      return { success: false, message: 'Đơn hàng chưa đạt tối thiểu 20.000.000đ' };
    }
    if (code === 'TECHNEW10') {
      return { success: true, data: { discountAmount: Math.min(200000, Math.round(subtotal * 0.1)) } };
    }
    return { success: true, data: { discountAmount: 500000 } };
  };

  assert.deepEqual(await revalidateCartVoucher('NEXTGEN500', 0, null, mockApply), { action: 'clear', discount: 0 });
  const belowMin = await revalidateCartVoucher('NEXTGEN500', 10000000, { code: 'NEXTGEN500', subtotal: 25000000 }, mockApply);
  assert.equal(belowMin.action, 'clear');
  assert.equal(belowMin.discount, 0);
  const recalc = await revalidateCartVoucher('TECHNEW10', 1200000, { code: 'TECHNEW10', subtotal: 3000000 }, mockApply);
  assert.deepEqual(recalc, { action: 'update', discount: 120000 });
  assert.deepEqual(await revalidateCartVoucher('TECHNEW10', 1200000, { code: 'TECHNEW10', subtotal: 1200000 }, mockApply), { action: 'skip' });
});

test('Real orderFormatters and validators utilities', () => {
  assert.equal(normalizeOrderCode('#DH-261201-0001'), 'DH-261201-0001');
  assert.equal(
    cleanLogNote('{"status":"INSPECTING","id":1} [Yêu cầu hoàn trả một phần: 1x]'),
    'Đang thẩm định ngoại quan & chức năng'
  );
  const eligible = getOrderReturnTimeEligibility({
    status: 'COMPLETED',
    completedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  });
  assert.equal(eligible.isEligible, true);
  assert.equal(eligible.expired, false);

  assert.equal(isValidVietnamesePhone('0989801827'), true);
  assert.equal(isValidVietnamesePhone('12345'), false);
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('Auth redirect safety: blocks open redirects and allows relative app paths', () => {
  assert.equal(isSafeRedirectPath('https://evil.com'), '/');
  assert.equal(isSafeRedirectPath('http://evil.com/phish'), '/');
  assert.equal(isSafeRedirectPath('//evil.com'), '/');
  assert.equal(isSafeRedirectPath('/\\evil'), '/');
  assert.equal(isSafeRedirectPath(''), '/');
  assert.equal(isSafeRedirectPath(null), '/');
  assert.equal(isSafeRedirectPath('/checkout?buyNow=true'), '/checkout?buyNow=true');
  assert.equal(isSafeRedirectPath('/cart'), '/cart');
});

test('Image MIME normalization: maps image/jpg, strips params/uppercase, and falls back by extension', () => {
  assert.equal(normalizeImageMimeType('image/jpg'), 'image/jpeg');
  assert.equal(normalizeImageMimeType('IMAGE/JPG; charset=utf-8'), 'image/jpeg');
  assert.equal(normalizeImageMimeType('IMAGE/WEBP; quality=80'), 'image/webp');
  assert.equal(normalizeImageMimeType('', 'photo.JPG'), 'image/jpeg');
  assert.equal(normalizeImageMimeType(undefined, 'banner.webp'), 'image/webp');
  assert.equal(normalizeImageMimeType('application/octet-stream', 'unknown.bin'), 'image/png');
});
