import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveVoucherStatus,
  getVoucherStatusMeta,
  getVoucherUsageInfo,
  formatVoucherHeadline,
  formatVoucherCompactStub,
  normalizeDiscountType,
  formatVoucherDateTime,
} from '../src/utils/voucherHelpers.ts';

const NOW = new Date('2026-12-03T10:00:00Z').getTime();

test('resolveVoucherStatus: detects all 5 lifecycle states accurately', () => {
  assert.equal(
    resolveVoucherStatus(
      {
        code: 'ACT10',
        isActive: true,
        startAt: '2026-12-01T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 10,
        usageLimit: 100,
      },
      NOW
    ),
    'ACTIVE'
  );

  assert.equal(
    resolveVoucherStatus(
      {
        code: 'UP10',
        isActive: true,
        startAt: '2026-12-05T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 0,
        usageLimit: 100,
      },
      NOW
    ),
    'UPCOMING'
  );

  assert.equal(
    resolveVoucherStatus(
      {
        code: 'PAUSED',
        isActive: false,
        startAt: '2026-12-01T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 0,
        usageLimit: 100,
      },
      NOW
    ),
    'INACTIVE'
  );

  assert.equal(
    resolveVoucherStatus(
      {
        code: 'FULL',
        isActive: true,
        startAt: '2026-12-01T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 50,
        usageLimit: 50,
      },
      NOW
    ),
    'EXHAUSTED'
  );

  assert.equal(
    resolveVoucherStatus(
      {
        code: 'OLD',
        isActive: true,
        startAt: '2026-11-01T00:00:00Z',
        expiredAt: '2026-12-03T10:00:00Z', // exact boundary >= endDate is expired
        usedCount: 0,
        usageLimit: 50,
      },
      NOW
    ),
    'EXPIRED'
  );
});

test('resolveVoucherStatus: enforces strict priority so disabled vouchers never show active or upcoming', () => {
  // Deactivated even though startAt is in the future -> INACTIVE, not UPCOMING
  assert.equal(
    resolveVoucherStatus(
      {
        code: 'DEACTIVATED_FUTURE',
        isActive: false,
        startAt: '2026-12-05T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 0,
        usageLimit: 100,
      },
      NOW
    ),
    'INACTIVE'
  );

  // Expired overrides active/exhausted
  assert.equal(
    resolveVoucherStatus(
      {
        code: 'EXPIRED_FULL',
        isActive: true,
        startAt: '2026-11-01T00:00:00Z',
        expiredAt: '2026-12-01T00:00:00Z',
        usedCount: 100,
        usageLimit: 100,
      },
      NOW
    ),
    'EXPIRED'
  );

  // Unlimited usageLimit (null) remains ACTIVE
  assert.equal(
    resolveVoucherStatus(
      {
        code: 'UNLIMITED',
        isActive: true,
        startAt: '2026-12-01T00:00:00Z',
        expiredAt: '2026-12-10T00:00:00Z',
        usedCount: 999,
        usageLimit: null,
      },
      NOW
    ),
    'ACTIVE'
  );
});

test('getVoucherUsageInfo: safely handles NULL usage_limit, zero usage_limit, used_count = 0, and exhausted', () => {
  const unlimited = getVoucherUsageInfo({ code: 'U', usedCount: 12, usageLimit: null });
  assert.equal(unlimited.isUnlimited, true);
  assert.equal(unlimited.isExhausted, false);
  assert.equal(unlimited.percent, 0);
  assert.equal(unlimited.text, 'Đã sử dụng 12 lượt');
  assert.equal(unlimited.summaryText, 'Không giới hạn');

  const zeroLimit = getVoucherUsageInfo({ code: 'Z', usedCount: 0, usageLimit: 0 });
  assert.equal(zeroLimit.isUnlimited, false);
  assert.equal(zeroLimit.isExhausted, true);
  assert.equal(zeroLimit.percent, 100);
  assert.equal(zeroLimit.text, 'Đã sử dụng 0/0 lượt');

  const unused = getVoucherUsageInfo({ code: 'N', usedCount: 0, usageLimit: 200 });
  assert.equal(unused.percent, 0);
  assert.equal(unused.isExhausted, false);
  assert.equal(unused.text, 'Đã sử dụng 0/200 lượt');
  assert.equal(unused.summaryText, 'Còn 200 lượt');

  const partial = getVoucherUsageInfo({ code: 'P', usedCount: 120, usageLimit: 200 });
  assert.equal(partial.percent, 60);
  assert.equal(partial.isExhausted, false);
  assert.equal(partial.text, 'Đã sử dụng 120/200 lượt');

  const overUsed = getVoucherUsageInfo({ code: 'O', usedCount: 205, usageLimit: 200 });
  assert.equal(overUsed.percent, 100);
  assert.equal(overUsed.isExhausted, true);
  assert.equal(overUsed.summaryText, 'Đã hết lượt');
});

test('discount formatting & status labels: never confuse percent vs fixed', () => {
  assert.equal(normalizeDiscountType('PERCENTAGE'), 'PERCENT');
  assert.equal(normalizeDiscountType('FIXED_AMOUNT'), 'FIXED');

  assert.equal(
    formatVoucherHeadline({ code: 'P10', discountType: 'PERCENT', discountValue: 10 }),
    'Giảm 10%'
  );
  assert.match(
    formatVoucherHeadline({ code: 'F100', discountType: 'FIXED', discountValue: 100000 }),
    /^Giảm 100\.000/
  );
  assert.equal(
    formatVoucherCompactStub({ code: 'F100', discountType: 'FIXED', discountValue: 100000 }),
    '-100K'
  );
  assert.equal(
    formatVoucherCompactStub({ code: 'P15', discountType: 'PERCENT', discountValue: 15 }),
    '-15%'
  );

  assert.equal(getVoucherStatusMeta('ACTIVE').label, 'ĐANG ÁP DỤNG');
  assert.equal(getVoucherStatusMeta('UPCOMING').label, 'SẮP DIỄN RA');
  assert.equal(getVoucherStatusMeta('INACTIVE').label, 'TẠM NGƯNG');
  assert.equal(getVoucherStatusMeta('EXHAUSTED').label, 'HẾT LƯỢT');
  assert.equal(getVoucherStatusMeta('EXPIRED').label, 'HẾT HẠN');
  assert.equal(formatVoucherDateTime(null), 'Không giới hạn');
});
