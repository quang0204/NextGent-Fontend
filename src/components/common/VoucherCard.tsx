import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  Clock,
  Calendar,
  Power,
  PauseCircle,
  Ban,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { formatVND } from './PriceDisplay';
import {
  VoucherLike,
  VoucherLifecycleStatus,
  normalizeDiscountType,
  resolveVoucherStatus,
  getVoucherStatusMeta,
  formatVoucherHeadline,
  formatVoucherCompactStub,
  getVoucherUsageInfo,
  formatVoucherDateTime,
  formatVoucherShortDate,
} from '../../utils/voucherHelpers';

export interface VoucherCardProps {
  voucher: VoucherLike;
  variant?: 'portal' | 'selectable' | 'mini';
  nowMs?: number;
  /** Cho variant="selectable" (Cart / Checkout) */
  orderSubtotal?: number;
  isSelected?: boolean;
  onSelect?: (voucher: VoucherLike) => void;
  onDeselect?: (voucher: VoucherLike) => void;
  /** Cho variant="portal" (Admin / Staff) */
  onToggleActive?: (voucherId: number) => void;
  isToggling?: boolean;
  /** Callback tùy chọn khi người dùng sao chép mã */
  onCopyCode?: (code: string) => void;
  /** Class nền của vùng chứa xung quanh để vết cắt bán nguyệt hòa khớp */
  notchBgClass?: string;
  className?: string;
}

const STATUS_STYLE_MAP: Record<
  VoucherLifecycleStatus,
  {
    badge: string;
    stubBg: string;
    cardBorder: string;
    cardBg: string;
    progressBar: string;
  }
> = {
  ACTIVE: {
    badge: 'bg-success/10 text-success border-success/30',
    stubBg: 'bg-primary text-on-primary',
    cardBorder: 'border-hairline-soft hover:border-primary/50',
    cardBg: 'bg-canvas',
    progressBar: 'bg-primary',
  },
  UPCOMING: {
    badge: 'bg-fb-blue/10 text-fb-blue border-fb-blue/30',
    stubBg: 'bg-fb-blue text-on-primary',
    cardBorder: 'border-hairline-soft',
    cardBg: 'bg-canvas',
    progressBar: 'bg-fb-blue',
  },
  INACTIVE: {
    badge: 'bg-charcoal/10 text-charcoal border-charcoal/20',
    stubBg: 'bg-charcoal text-white',
    cardBorder: 'border-hairline-soft',
    cardBg: 'bg-surface-soft/75',
    progressBar: 'bg-stone',
  },
  EXHAUSTED: {
    badge: 'bg-critical/10 text-critical border-critical/30',
    stubBg: 'bg-critical text-white',
    cardBorder: 'border-hairline-soft',
    cardBg: 'bg-surface-soft/75',
    progressBar: 'bg-critical/80',
  },
  EXPIRED: {
    badge: 'bg-stone/15 text-steel border-hairline',
    stubBg: 'bg-stone text-white',
    cardBorder: 'border-hairline-soft',
    cardBg: 'bg-surface-soft/65 opacity-80',
    progressBar: 'bg-stone/60',
  },
};

const StatusIcon: React.FC<{ status: VoucherLifecycleStatus; size?: number }> = ({
  status,
  size = 10,
}) => {
  switch (status) {
    case 'ACTIVE':
      return <Sparkles size={size} className="shrink-0" />;
    case 'UPCOMING':
      return <Clock size={size} className="shrink-0" />;
    case 'INACTIVE':
      return <PauseCircle size={size} className="shrink-0" />;
    case 'EXHAUSTED':
      return <AlertCircle size={size} className="shrink-0" />;
    case 'EXPIRED':
      return <Ban size={size} className="shrink-0" />;
  }
};

/** Họa tiết răng cưa đục lỗ tem vé bên mép trái cuống voucher (hòa màu nền canvas) */
const ScallopedLeftEdge: React.FC = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute left-0 top-1 bottom-1 w-[6px] z-10"
    style={{
      backgroundImage:
        'radial-gradient(circle at 0 6px, rgb(var(--color-canvas-rgb, 255 255 255)) 3.5px, transparent 4px)',
      backgroundSize: '6px 12px',
      backgroundRepeat: 'repeat-y',
    }}
  />
);

export const VoucherCard: React.FC<VoucherCardProps> = ({
  voucher,
  variant = 'portal',
  nowMs,
  orderSubtotal,
  isSelected = false,
  onSelect,
  onDeselect,
  onToggleActive,
  isToggling = false,
  onCopyCode,
  notchBgClass = 'bg-canvas',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const status = resolveVoucherStatus(voucher, nowMs);
  const statusMeta = getVoucherStatusMeta(status);
  const styles = STATUS_STYLE_MAP[status];
  const discountType = normalizeDiscountType(voucher.discountType);
  const isPercent = discountType === 'PERCENT';
  const headline = formatVoucherHeadline(voucher);
  const compactStub = formatVoucherCompactStub(voucher);
  const usage = getVoucherUsageInfo(voucher);

  const minOrder = Math.max(0, Number(voucher.minOrderValue ?? 0) || 0);
  const maxDiscount =
    voucher.maxDiscount != null && Number(voucher.maxDiscount) > 0
      ? Number(voucher.maxDiscount)
      : null;

  const voucherTitle = voucher.voucherName?.trim() || '';
  const canCopy = status === 'ACTIVE';

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canCopy) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(voucher.code);
      }
      setCopied(true);
      onCopyCode?.(voucher.code);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = voucher.code;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        onCopyCode?.(voucher.code);
      } catch {
        // Ignore clipboard failure silently
      }
    }
  };

  // ============================================================================
  // VARIANT: MINI (Mega Menu / Quick Showcase)
  // ============================================================================
  if (variant === 'mini') {
    return (
      <div
        className={`group relative rounded-xl border transition-all overflow-hidden flex items-stretch min-w-0 ${styles.cardBorder} ${styles.cardBg} ${className}`}
      >
        {/* Left coupon stub with scalloped edge & NextGen logo */}
        <div
          className={`relative w-20 shrink-0 pl-2.5 pr-1.5 py-2 flex flex-col items-center justify-center text-center border-r border-dashed border-white/35 ${styles.stubBg}`}
        >
          <ScallopedLeftEdge />
          <div className="w-6 h-6 rounded-md bg-white/95 p-0.5 shadow-xs flex items-center justify-center mb-1">
            <img src="/logo.png" alt="NextGen" className="w-full h-full object-contain" />
          </div>
          <span className="text-xs font-extrabold tracking-tight leading-none tabular-nums">
            {compactStub}
          </span>
        </div>

        {/* Right info */}
        <div className="flex-1 min-w-0 p-2.5 flex flex-col justify-between gap-1">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              {voucherTitle && (
                <div className="text-[11px] font-semibold text-ink-deep truncate" title={voucherTitle}>
                  {voucherTitle}
                </div>
              )}
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span className="font-mono text-[11px] font-bold text-ink-deep bg-surface-soft px-1.5 py-0.5 rounded border border-hairline-soft">
                  {voucher.code}
                </span>
                <span className="text-[10px] font-bold text-primary">{headline}</span>
              </div>
            </div>

            {canCopy && (
              <button
                type="button"
                onClick={handleCopy}
                className={`shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition border ${
                  copied
                    ? 'bg-success/10 text-success border-success/30'
                    : 'bg-primary text-on-primary border-primary hover:bg-primary-deep'
                }`}
                title="Sao chép mã giảm giá"
              >
                {copied ? <Check size={11} /> : <Copy size={11} />}
                <span>{copied ? 'Đã chép' : 'Chép'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] text-steel">
            <span className="truncate">
              Đơn từ <strong className="text-charcoal">{formatVND(minOrder)}</strong>
              {isPercent && maxDiscount ? ` • Tối đa ${formatVND(maxDiscount)}` : ''}
            </span>
            <span className="font-mono shrink-0">
              HSD {formatVoucherShortDate(voucher.expiredAt)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VARIANT: SELECTABLE (CartPage & CheckoutPage)
  // ============================================================================
  if (variant === 'selectable') {
    const hasSubtotal = typeof orderSubtotal === 'number' && Number.isFinite(orderSubtotal);
    const isEligibleByOrder = !hasSubtotal || orderSubtotal >= minOrder;
    const isSelectable = statusMeta.isUsable && (isEligibleByOrder || isSelected);
    const missingAmount = hasSubtotal ? Math.max(0, minOrder - orderSubtotal) : 0;

    return (
      <div
        role="button"
        tabIndex={isSelectable ? 0 : -1}
        aria-disabled={!isSelectable}
        aria-pressed={isSelected}
        onClick={() => {
          if (isSelected) {
            onDeselect?.(voucher);
          } else if (statusMeta.isUsable) {
            onSelect?.(voucher);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isSelected) {
              onDeselect?.(voucher);
            } else if (statusMeta.isUsable) {
              onSelect?.(voucher);
            }
          }
        }}
        className={`group relative rounded-xl border transition-all overflow-hidden flex items-stretch text-left select-none ${
          isSelected
            ? 'border-primary bg-primary/[0.04] ring-1 ring-primary/30 shadow-xs cursor-pointer'
            : statusMeta.isUsable && isEligibleByOrder
              ? 'border-hairline-soft bg-canvas hover:border-primary/60 hover:shadow-xs cursor-pointer'
              : 'border-hairline-soft bg-surface-soft/70 opacity-65 cursor-not-allowed'
        } ${className}`}
      >
        {/* Left Ticket Stub with Scalloped Edge & NextGen Logo */}
        <div
          className={`w-24 sm:w-28 shrink-0 pl-3 pr-2 py-2.5 flex flex-col items-center justify-center text-center relative border-r border-dashed border-white/35 ${
            isSelected ? 'bg-primary-deep text-on-primary' : styles.stubBg
          }`}
        >
          <ScallopedLeftEdge />

          {/* Top & bottom coupon notches */}
          <span
            aria-hidden="true"
            className={`absolute -top-2 -right-2 w-4 h-4 rounded-full border border-hairline-soft ${notchBgClass}`}
          />
          <span
            aria-hidden="true"
            className={`absolute -bottom-2 -right-2 w-4 h-4 rounded-full border border-hairline-soft ${notchBgClass}`}
          />

          <div className="w-7 h-7 rounded-lg bg-white/95 p-1 shadow-xs flex items-center justify-center mb-1">
            <img src="/logo.png" alt="NextGen" className="w-full h-full object-contain" />
          </div>
          <span className="text-sm sm:text-base font-extrabold tracking-tight leading-none tabular-nums">
            {compactStub}
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wider mt-1 opacity-90">
            {isPercent ? 'Giảm %' : 'Giảm tiền'}
          </span>
        </div>

        {/* Right Details */}
        <div className="flex-1 min-w-0 p-2.5 sm:p-3 flex flex-col justify-between gap-1">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              {voucherTitle && (
                <div className="text-[11px] font-semibold text-charcoal truncate" title={voucherTitle}>
                  {voucherTitle}
                </div>
              )}
              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                <span className="font-mono font-bold text-xs text-ink-deep bg-surface-soft px-1.5 py-0.5 rounded border border-hairline-soft">
                  {voucher.code}
                </span>
                {canCopy && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Sao chép mã"
                    className="p-1 rounded text-steel hover:text-primary hover:bg-surface-soft transition"
                  >
                    {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
                  </button>
                )}
              </div>
            </div>

            {isSelected ? (
              <span className="shrink-0 text-[10px] font-bold text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/30 flex items-center gap-1">
                <Check size={10} />
                <span>Đã chọn</span>
              </span>
            ) : !statusMeta.isUsable ? (
              <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${styles.badge}`}>
                {statusMeta.label}
              </span>
            ) : isEligibleByOrder ? (
              <span className="shrink-0 text-[11px] font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full group-hover:bg-primary group-hover:text-on-primary transition-colors">
                Áp dụng
              </span>
            ) : (
              <span className="shrink-0 text-[10px] font-semibold text-steel bg-surface-soft px-2 py-0.5 rounded-full border border-hairline-soft">
                Chưa đủ ĐK
              </span>
            )}
          </div>

          <div className="text-[11px] text-charcoal leading-snug">
            <span className="font-semibold text-ink-deep">{headline}</span>
            {isPercent && maxDiscount ? (
              <span className="text-steel"> (tối đa {formatVND(maxDiscount)})</span>
            ) : null}
            <span className="text-steel"> • Đơn từ {formatVND(minOrder)}</span>
          </div>

          {!isEligibleByOrder && statusMeta.isUsable && missingAmount > 0 && (
            <div className="text-[10px] font-medium text-attention">
              Mua thêm {formatVND(missingAmount)} để áp dụng mã này
            </div>
          )}

          {/* HSD */}
          <div className="flex items-center justify-end gap-2 text-[10px] text-steel pt-0.5">
            <span className="font-mono shrink-0">
              HSD: {formatVoucherShortDate(voucher.expiredAt)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VARIANT: PORTAL (Compact Horizontal Coupon matching Client Coupon Style)
  // ============================================================================
  const isExpired = status === 'EXPIRED';
  const progressBarTone =
    status === 'ACTIVE' && !usage.isUnlimited && usage.percent >= 80
      ? 'bg-attention'
      : styles.progressBar;

  return (
    <article
      className={`relative rounded-xl border transition-all flex items-stretch h-full min-w-0 overflow-hidden shadow-xs ${styles.cardBorder} ${styles.cardBg} ${className}`}
    >
      {/* Left Ticket Stub with Scalloped Edge & NextGen Logo */}
      <div
        className={`w-28 sm:w-32 shrink-0 pl-3.5 pr-2 py-3 flex flex-col items-center justify-center text-center relative border-r border-dashed border-white/35 ${styles.stubBg}`}
      >
        <ScallopedLeftEdge />

        {/* Top & bottom coupon notches */}
        <span
          aria-hidden="true"
          className={`absolute -top-2 -right-2 w-4 h-4 rounded-full border border-hairline-soft ${notchBgClass}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -bottom-2 -right-2 w-4 h-4 rounded-full border border-hairline-soft ${notchBgClass}`}
        />

        <div className="w-8 h-8 rounded-lg bg-white/95 p-1 shadow-xs flex items-center justify-center mb-1.5">
          <img src="/logo.png" alt="NextGen" className="w-full h-full object-contain" />
        </div>

        <span className="text-base sm:text-lg font-extrabold tracking-tight leading-none tabular-nums">
          {compactStub}
        </span>

        <span className="text-[9px] font-bold uppercase tracking-wider mt-1 opacity-90">
          {isPercent ? 'Giảm %' : 'Giảm tiền'}
        </span>
      </div>

      {/* Right Body: Compact, scannable layout */}
      <div className="flex-1 min-w-0 p-3 flex flex-col justify-between gap-2">
        {/* Top Row: Voucher Name + Status Pill */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div
              className={`text-xs font-bold leading-snug truncate ${
                voucherTitle ? 'text-ink-deep' : 'text-steel italic font-medium'
              }`}
              title={voucherTitle || 'Chưa đặt tên voucher'}
            >
              {voucherTitle || 'Chưa đặt tên voucher'}
            </div>
            <div className="text-sm font-extrabold text-primary leading-tight mt-0.5 tabular-nums">
              {headline}
              {isPercent && (
                <span className="text-[11px] font-medium text-steel ml-1">
                  {maxDiscount ? `(Tối đa ${formatVND(maxDiscount)})` : '(Không giới hạn tối đa)'}
                </span>
              )}
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 tracking-wide ${styles.badge}`}
          >
            <StatusIcon status={status} size={10} />
            <span>{statusMeta.label}</span>
          </span>
        </div>

        {/* Code + Copy + Min Order */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface-soft border border-dashed border-hairline min-w-0">
            <span
              title={voucher.code}
              className="font-mono text-xs font-extrabold tracking-wider text-ink-deep truncate"
            >
              {voucher.code}
            </span>
            <button
              type="button"
              disabled={!canCopy}
              onClick={handleCopy}
              title={
                canCopy
                  ? 'Sao chép mã voucher'
                  : `Không thể sao chép khi voucher đang ${statusMeta.label.toLowerCase()}`
              }
              className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                copied
                  ? 'bg-success text-on-primary'
                  : canCopy
                    ? 'bg-canvas text-primary border border-primary/30 hover:bg-primary hover:text-on-primary'
                    : 'text-disabled-text cursor-not-allowed'
              }`}
            >
              {copied ? <Check size={10} /> : <Copy size={10} />}
              <span>{copied ? 'Đã chép' : 'Chép'}</span>
            </button>
          </div>

          <span className="text-[11px] text-steel">
            Đơn tối thiểu:{' '}
            <strong className="text-ink-deep tabular-nums">
              {minOrder > 0 ? formatVND(minOrder) : '0 ₫'}
            </strong>
          </span>
        </div>

        {/* Time Window */}
        <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap text-[10px] text-steel font-mono">
          <span
            className={`inline-flex items-center gap-1 ${
              status === 'UPCOMING' ? 'text-fb-blue font-semibold' : ''
            }`}
          >
            <Calendar size={10} className="text-primary shrink-0" />
            <span>{formatVoucherDateTime(voucher.startAt, 'Ngay lập tức')}</span>
          </span>
          <span>→</span>
          <span
            className={`inline-flex items-center gap-1 ${
              status === 'EXPIRED' ? 'text-critical font-semibold' : ''
            }`}
          >
            <Clock size={10} className="text-attention shrink-0" />
            <span>{formatVoucherDateTime(voucher.expiredAt, 'Không giới hạn')}</span>
          </span>
        </div>

        {/* Bottom Row: Usage Progress + Admin Toggle */}
        <div className="pt-1.5 border-t border-hairline-soft/70 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="text-charcoal font-medium truncate">{usage.text}</span>
              <span
                className={`font-bold shrink-0 ${
                  usage.isExhausted
                    ? 'text-critical'
                    : usage.isUnlimited
                      ? 'text-primary'
                      : 'text-steel'
                }`}
              >
                {usage.isUnlimited ? '∞ KGH' : `${usage.percent}%`}
              </span>
            </div>

            {!usage.isUnlimited ? (
              <div
                className="w-full h-1.5 rounded-full bg-surface-soft overflow-hidden"
                role="progressbar"
                aria-valuenow={usage.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={usage.text}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${progressBarTone}`}
                  style={{ width: `${usage.percent}%` }}
                />
              </div>
            ) : (
              <div className="w-full h-1.5 rounded-full bg-primary/15 overflow-hidden">
                <div className="h-full w-full bg-primary/35 rounded-full" />
              </div>
            )}
          </div>

          {onToggleActive && voucher.voucherId !== undefined && (
            <button
              type="button"
              disabled={isExpired || isToggling}
              onClick={() => !isExpired && onToggleActive(voucher.voucherId!)}
              title={
                isExpired
                  ? 'Voucher đã hết hạn sử dụng'
                  : voucher.isActive
                    ? 'Tạm ngưng voucher này'
                    : 'Kích hoạt lại voucher này'
              }
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition min-h-[26px] ${
                isExpired
                  ? 'bg-surface-soft text-disabled-text border border-hairline-soft cursor-not-allowed'
                  : voucher.isActive
                    ? 'bg-canvas text-charcoal border border-hairline hover:border-critical hover:text-critical hover:bg-critical/5'
                    : 'bg-success text-on-primary hover:bg-success/90 shadow-xs'
              }`}
            >
              <Power size={10} />
              <span>
                {isExpired
                  ? 'Hết hạn'
                  : isToggling
                    ? 'Đang lưu...'
                    : voucher.isActive
                      ? 'Tạm ngưng'
                      : 'Kích hoạt'}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
