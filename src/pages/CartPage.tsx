import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCartStore } from '../stores/cartStore';
import { useAuthStore } from '../stores/authStore';
import { useToastStore } from '../stores/toastStore';
import { confirmAction } from '../stores/confirmStore';
import { useStorefrontRevalidate } from '../hooks/useStorefrontRevalidate';
import { formatVND } from '../components/common/PriceDisplay';
import { getEffectiveCartStock, isCartItemOutOfStock, isCartItemPurchasable } from '../types/cart';
import { promotionService } from '../services/promotionService';
import {
  calcCheckoutSubtotal,
  calcVoucherPercentageDiscount,
  resolveCheckoutItems,
} from '../utils/orderFormatters';
import { 
  Trash2, 
  Plus, 
  Minus, 
  ArrowLeft, 
  ShieldCheck, 
  Ticket, 
  ArrowRight,
  AlertCircle,
  Check
} from 'lucide-react';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const { 
    items, 
    isLoading,
    fetchCart,
    updateQuantity, 
    removeItem, 
    clearCart, 
    selectedItemIds, 
    toggleSelectItem, 
    selectAllItems, 
    deselectAllItems, 
    getSelectedItems,
    getSelectedTotalAmount,
    getSelectedCount,
    setBuyNowItem
  } = useCartStore();
  const { showToast } = useToastStore();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // Kiểm tra xác thực: Nếu là khách vãng lai hoặc phiên vừa hết hạn khi vào giỏ hàng thì chuyển hướng sang đăng nhập
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token || !isAuthenticated) {
      showToast('Vui lòng đăng nhập hoặc đăng ký tài khoản để quản lý giỏ hàng!', 'info');
      navigate('/auth?redirect=/cart', { replace: true });
      return;
    }
    fetchCart();
  }, [isAuthenticated, fetchCart, navigate, showToast]);

  // Reset any direct buy now session when visiting regular cart
  useEffect(() => {
    setBuyNowItem(null);
  }, [setBuyNowItem]);

  const [voucherCode, setVoucherCode] = useState('');
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [appliedVoucher, setAppliedVoucher] = useState('');
  const [isApplyingVoucher, setIsApplyingVoucher] = useState(false);
  const lastValidatedVoucherRef = useRef<{ code: string; subtotal: number } | null>(null);
  const [vouchers, setVouchers] = useState<Array<{
    voucherId: number;
    code: string;
    discountType: 'PERCENT' | 'FIXED';
    discountValue: number;
    maxDiscount?: number;
    minOrderValue: number;
    usageLimit: number;
    usedCount: number;
    startAt: string;
    expiredAt: string;
    isActive: boolean;
  }>>([]);

  const refreshValidVouchers = async () => {
    try {
      const res = await promotionService.getValidVouchers();
      const nowMs = Date.now();
      const validList = (res || [])
        .filter((v) => {
          const startMs = v.startAt ? new Date(v.startAt).getTime() : NaN;
          const endMs = v.expiredAt ? new Date(v.expiredAt).getTime() : NaN;
          if (Number.isFinite(startMs) && nowMs < startMs) return false;
          if (Number.isFinite(endMs) && nowMs >= endMs) return false;
          return true;
        })
        .map(v => ({
          voucherId: v.voucherId,
          code: v.code,
          discountType: ((v.discountType === 'PERCENT' || (v.discountType as any) === 'PERCENTAGE') ? 'PERCENT' : 'FIXED') as 'PERCENT' | 'FIXED',
          discountValue: v.discountValue,
          maxDiscount: v.maxDiscount || undefined,
          minOrderValue: v.minOrderValue,
          usageLimit: v.usageLimit,
          usedCount: v.usedCount,
          startAt: v.startAt || '',
          expiredAt: v.expiredAt,
          isActive: true,
        }));
      setVouchers(validList);
    } catch {
      setVouchers([]);
    }
  };

  // API 6.5: GET /api/v1/vouchers/valid
  useEffect(() => {
    refreshValidVouchers();
  }, []);

  // Tự đồng bộ lại giỏ hàng, tồn kho & voucher khi khách quay lại tab
  useStorefrontRevalidate({
    enabled: Boolean(isAuthenticated && localStorage.getItem('access_token')),
    cooldownMs: 5000,
    onRevalidate: () => Promise.all([fetchCart(), refreshValidVouchers()]),
  });

  const selectableItems = items.filter(isCartItemPurchasable);
  const selectedPurchasableItems = resolveCheckoutItems({
    isBuyNow: false,
    buyNowItem: null,
    cartItems: selectableItems,
    selectedItemIds,
  });
  const subtotal = calcCheckoutSubtotal(
    selectedPurchasableItems.map((item) => ({ unitPrice: item.price, quantity: item.quantity }))
  );
  const selectedCount = getSelectedCount();
  const finalTotal = Math.max(0, subtotal - voucherDiscount);
  const isAllSelected =
    selectableItems.length > 0 && selectableItems.every(i => selectedItemIds.includes(i.id));

  // Tự động kiểm tra và tính lại voucher đã áp khi tổng tiền sản phẩm được chọn thay đổi
  useEffect(() => {
    if (!appliedVoucher) {
      lastValidatedVoucherRef.current = null;
      return;
    }

    if (subtotal <= 0) {
      const removedCode = appliedVoucher;
      lastValidatedVoucherRef.current = null;
      setVoucherDiscount(0);
      setAppliedVoucher('');
      setVoucherCode('');
      showToast(`Đã gỡ mã ${removedCode} do chưa có sản phẩm nào được chọn.`, 'warning');
      return;
    }

    if (
      lastValidatedVoucherRef.current &&
      lastValidatedVoucherRef.current.code === appliedVoucher &&
      lastValidatedVoucherRef.current.subtotal === subtotal
    ) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await promotionService.applyVoucher(appliedVoucher, subtotal);
        if (cancelled) return;
        if (!res.success) {
          const removedCode = appliedVoucher;
          lastValidatedVoucherRef.current = null;
          setVoucherDiscount(0);
          setAppliedVoucher('');
          setVoucherCode('');
          showToast(
            res.message || `Mã ${removedCode} không còn đủ điều kiện áp dụng cho đơn hàng hiện tại.`,
            'warning'
          );
          return;
        }
        const nextDiscount = res.data?.discountAmount || 0;
        lastValidatedVoucherRef.current = { code: appliedVoucher, subtotal };
        setVoucherDiscount(nextDiscount);
      } catch {
        // Bỏ qua lỗi mạng tạm thời; bước tiến hành thanh toán vẫn sẽ kiểm tra lại lần cuối
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [appliedVoucher, subtotal, showToast]);

  // API 6.6: POST /api/v1/vouchers/apply
  const applyVoucherByCode = async (codeToApply: string) => {
    const cleanCode = codeToApply.trim().toUpperCase();
    setIsApplyingVoucher(true);
    try {
      const res = await promotionService.applyVoucher(cleanCode, subtotal);

      if (!res.success) {
        showToast(res.message, 'error');
        return;
      }

      const discount = res.data?.discountAmount || 0;
      lastValidatedVoucherRef.current = { code: cleanCode, subtotal };
      setVoucherDiscount(discount);
      setAppliedVoucher(cleanCode);
      setVoucherCode(cleanCode);
      showToast(`Áp dụng thành công mã ${cleanCode}: Giảm ${formatVND(discount)}!`, 'success');
    } finally {
      setIsApplyingVoucher(false);
    }
  };

  const handleApplyVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim()) return;
    applyVoucherByCode(voucherCode);
  };

  const handleQuantityDelta = async (id: string, delta: number) => {
    const res = await updateQuantity(id, delta);
    if (!res.success && res.message) {
      showToast(res.message, 'warning');
    }
  };

  const handleProceedToCheckout = async () => {
    if (isLoading && items.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-steel">
        Đang tải giỏ hàng...
      </div>
    );
  }

  if (items.length === 0) {
      showToast('Giỏ hàng trống!', 'error');
      return;
    }
    const prevSelected = getSelectedItems();
    if (prevSelected.length === 0) {
      showToast('Vui lòng tích chọn ít nhất 1 sản phẩm còn hàng để tiến hành thanh toán!', 'warning');
      return;
    }

    // Đồng bộ lại giá sản phẩm (Flash Sale) & hiệu lực Voucher mới nhất từ Backend trước khi thanh toán
    const prevPriceMap = new Map(prevSelected.map(i => [i.id, i.price]));
    const prevSubtotal = getSelectedTotalAmount();
    const prevVoucher = appliedVoucher;
    const prevDiscount = voucherDiscount;

    await Promise.all([fetchCart(), refreshValidVouchers()]);

    const freshState = useCartStore.getState();
    const selectedItems = freshState.getSelectedItems();
    if (selectedItems.length === 0) {
      showToast('Các sản phẩm bạn chọn hiện đã hết hàng hoặc ngừng kinh doanh!', 'warning');
      return;
    }

    const latestSubtotal = calcCheckoutSubtotal(
      selectedItems
        .filter(isCartItemPurchasable)
        .map((item) => ({ unitPrice: item.price, quantity: item.quantity }))
    );
    const priceChanged =
      latestSubtotal !== prevSubtotal ||
      selectedItems.some(i => prevPriceMap.get(i.id) !== i.price);

    let voucherChanged = false;
    let voucherNotice = '';
    let activeVoucherForCheckout = prevVoucher;

    if (prevVoucher) {
      const vRes = await promotionService.applyVoucher(prevVoucher, latestSubtotal);
      if (!vRes.success) {
        lastValidatedVoucherRef.current = null;
        setAppliedVoucher('');
        setVoucherCode('');
        setVoucherDiscount(0);
        activeVoucherForCheckout = '';
        voucherChanged = true;
        voucherNotice = vRes.message || `Mã voucher ${prevVoucher} đã hết hạn hoặc tạm dừng.`;
      } else {
        const nextDiscount = vRes.data?.discountAmount || 0;
        lastValidatedVoucherRef.current = { code: prevVoucher, subtotal: latestSubtotal };
        if (nextDiscount !== prevDiscount) {
          setVoucherDiscount(nextDiscount);
          voucherChanged = true;
        }
      }
    }

    if (priceChanged || voucherChanged) {
      showToast(
        voucherNotice
          ? `${voucherNotice} Giỏ hàng đã được cập nhật giá mới nhất, vui lòng kiểm tra lại!`
          : 'Giá sản phẩm hoặc ưu đãi Flash Sale/Voucher vừa thay đổi. Giỏ hàng đã được cập nhật giá mới nhất, vui lòng kiểm tra lại trước khi thanh toán!',
        'warning'
      );
      return;
    }

    if (selectedItems.some(i => i.isAvailable === false)) {
      showToast(
        'Vui lòng bỏ hoặc xóa sản phẩm đã hết hàng hoặc tạm ẩn trước khi thanh toán!',
        'warning'
      );
      return;
    }
    const outOfStockItem = selectedItems.find(i => isCartItemOutOfStock(i));
    if (outOfStockItem) {
      showToast(
        `Sản phẩm "${outOfStockItem.productName}" hiện đã hết hàng! Vui lòng bỏ chọn hoặc xóa khỏi giỏ hàng trước khi thanh toán.`,
        'error'
      );
      return;
    }
    const overStockItem = selectedItems.find(i => i.quantity > getEffectiveCartStock(i));
    if (overStockItem) {
      showToast(
        `Sản phẩm "${overStockItem.productName}" chỉ còn ${getEffectiveCartStock(overStockItem)} sản phẩm trong kho! Vui lòng điều chỉnh số lượng trước khi thanh toán.`,
        'warning'
      );
      return;
    }
    const query = activeVoucherForCheckout ? `?voucher=${activeVoucherForCheckout}` : '';
    navigate(`/checkout${query}`);
  };

  if (isLoading && items.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-steel">
        Đang tải giỏ hàng...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 bg-surface-soft rounded-full flex items-center justify-center mx-auto text-steel border border-hairline-soft">
          <Trash2 size={24} />
        </div>
        <h2 className="text-xl font-medium text-ink-deep">Giỏ hàng của bạn đang trống</h2>
        <p className="text-xs text-steel max-w-sm mx-auto">
          Hãy khám phá các mẫu điện thoại, máy tính bảng và phụ kiện chính hãng để tiến hành mua sắm.
        </p>
        <Link
          to="/"
          className="btn-marketing inline-flex items-center gap-2 text-xs font-bold px-6 py-3 rounded-full transition-colors mt-2"
        >
          <ArrowLeft size={14} />
          <span>Tiếp tục mua sắm</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Top Title & Clear Cart */}
      <div className="flex items-center justify-between pb-4 border-b border-hairline-soft">
        <div>
          <h1 className="text-2xl font-medium text-ink-deep tracking-tight">
            Giỏ hàng của bạn ({items.reduce((s, i) => s + i.quantity, 0)} sản phẩm)
          </h1>
          <p className="text-xs text-steel mt-1">
            Miễn phí vận chuyển toàn quốc cho tất cả đơn hàng thiết bị di động chính hãng
          </p>
        </div>
        <button
          onClick={async () => {
            const confirmed = await confirmAction({
              title: 'Xóa giỏ hàng',
              message: 'Bạn có chắc muốn xóa tất cả sản phẩm khỏi giỏ hàng?',
              confirmText: 'Xóa tất cả',
              variant: 'danger',
            });
            if (confirmed) {
              await clearCart();
              showToast('Đã làm trống giỏ hàng', 'info');
            }
          }}
          className="text-xs text-steel hover:text-critical transition-colors flex items-center gap-1.5 font-semibold"
        >
          <Trash2 size={14} />
          <span>Xóa tất cả</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Items List (8 cols) */}
        <div className="lg:col-span-8 bg-canvas border border-hairline-soft rounded-xxl shadow-none overflow-hidden">
          {/* Select All Bar */}
          <div className="p-4 bg-surface-soft/60 border-b border-hairline-soft flex items-center justify-between text-xs">
            <label className="flex items-center gap-2.5 cursor-pointer font-bold text-ink-deep select-none">
              <input
                type="checkbox"
                checked={isAllSelected}
                disabled={selectableItems.length === 0}
                aria-label="Chọn tất cả sản phẩm"
                onChange={() => {
                  if (isAllSelected) {
                    deselectAllItems();
                  } else {
                    selectAllItems();
                  }
                }}
                className="w-4 h-4 rounded border-hairline text-primary focus:ring-primary accent-[#0064e0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              />
              <span>Chọn tất cả ({items.length} mặt hàng)</span>
            </label>

            <span className="text-steel font-medium">
              Đã chọn: <strong className="text-primary font-bold">{items.filter(i => selectedItemIds.includes(i.id) && isCartItemPurchasable(i)).length}</strong>/{items.length} mặt hàng
            </span>
          </div>

          <div className="divide-y divide-hairline-soft">
            {items.map((item) => {
              const isUnavailable = item.isAvailable === false;
              const effectiveStock = getEffectiveCartStock(item);
              const isOverStock = !isUnavailable && effectiveStock > 0 && item.quantity > effectiveStock;
              const isOutOfStock = !isUnavailable && !isOverStock && isCartItemOutOfStock(item);
              const isBlocked = isUnavailable || isOutOfStock || isOverStock;
              const isSelected = !isBlocked && selectedItemIds.includes(item.id);
              const isMaxReached = item.quantity >= effectiveStock;

              return (
                <div 
                  key={item.id} 
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row gap-3 sm:gap-4 sm:items-center transition-colors ${
                    isBlocked
                      ? 'bg-rose-50/40 opacity-75'
                      : isSelected
                      ? 'bg-canvas'
                      : 'bg-surface-soft/20 opacity-75'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                    {/* Select Checkbox for item */}
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={isBlocked}
                      aria-label={`Chọn sản phẩm ${item.productName || ''}`}
                      onChange={() => toggleSelectItem(item.id)}
                      className="w-4 h-4 mt-1 sm:mt-0 rounded border-hairline text-primary focus:ring-primary accent-[#0064e0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                      title={
                        isUnavailable
                          ? 'Sản phẩm hoặc danh mục hiện tạm ẩn'
                          : isBlocked
                          ? 'Sản phẩm hết hàng hoặc vượt tồn kho khả dụng'
                          : isSelected
                          ? 'Bỏ chọn sản phẩm này'
                          : 'Chọn sản phẩm này để mua'
                      }
                    />

                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-16 sm:w-20 sm:h-20 object-contain rounded-xl bg-surface-soft p-2 flex-shrink-0 border border-hairline-soft"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://placehold.co/200x200/f1f4f7/5d6c7b?text=San+pham';
                      }}
                    />

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Link 
                          to={`/product/${item.productId}`} 
                          className="font-bold text-xs sm:text-sm text-ink-deep hover:text-primary line-clamp-2 sm:line-clamp-1 transition-colors"
                        >
                          {item.productName}
                        </Link>
                        {item.isFlashSale && (
                          <span className="bg-amber-400 text-[#0b0f19] text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0">
                            Flash Sale
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-steel flex flex-wrap gap-2">
                        <span>Màu: <strong className="text-charcoal font-medium">{item.color}</strong></span>
                        <span>•</span>
                        <span>Phiên bản: <strong className="text-charcoal font-medium">{item.storage}</strong></span>
                      </div>

                      <div className="text-[11px] font-mono text-steel flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>Mã sản phẩm: {item.sku}</span>
                        {item.availableStock !== undefined && (
                          <span className="text-[10px] text-steel">
                            (Kho còn {item.availableStock})
                          </span>
                        )}
                      </div>

                      {isUnavailable ? (
                        <div className="text-[11px] text-critical font-bold flex items-center gap-1">
                          <AlertCircle size={12} />
                          {item.unavailableReason || 'Sản phẩm hoặc danh mục hiện tạm ẩn — không thể thanh toán'}
                        </div>
                      ) : isOverStock ? (
                        <div className="text-[11px] text-critical font-bold flex items-center gap-1">
                          <AlertCircle size={12} />
                          {`Kho hiện chỉ còn ${effectiveStock} sản phẩm — vui lòng giảm số lượng để thanh toán`}
                        </div>
                      ) : isOutOfStock ? (
                        <div className="text-[11px] text-critical font-bold flex items-center gap-1">
                          <AlertCircle size={12} />
                          Sản phẩm tạm thời hết hàng — không thể thanh toán
                        </div>
                      ) : null}

                      {isMaxReached && !isBlocked && (
                        <div className="text-[11px] text-attention font-medium flex items-center gap-1">
                          <AlertCircle size={12} />
                          Đã chọn số lượng khả dụng tối đa ({effectiveStock})
                        </div>
                      )}

                      <div className="text-xs font-bold text-ink-deep sm:hidden">
                        {formatVND(item.price)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-7 sm:pl-0">
                    {/* Price Desktop */}
                    <div className="hidden sm:block text-right">
                      <div className="text-sm font-bold text-ink-deep">
                        {formatVND(item.price)}
                      </div>
                      {item.originalPrice > item.price && (
                        <div className="text-xs text-steel line-through">
                          {formatVND(item.originalPrice)}
                        </div>
                      )}
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center border border-hairline-soft rounded-full bg-surface-soft px-1 py-0.5">
                      <button
                        onClick={() => handleQuantityDelta(item.id, -1)}
                        disabled={item.quantity <= 1}
                        className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full flex items-center justify-center hover:bg-canvas disabled:opacity-30 text-charcoal transition"
                        title="Giảm số lượng"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-8 text-center text-xs font-bold text-ink-deep">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => handleQuantityDelta(item.id, 1)}
                        disabled={isMaxReached || isBlocked}
                        className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full flex items-center justify-center hover:bg-canvas disabled:opacity-30 text-charcoal transition"
                        title={
                          isUnavailable
                            ? 'Sản phẩm hoặc danh mục hiện tạm ẩn'
                            : isOutOfStock
                            ? 'Sản phẩm tạm thời hết hàng'
                            : isMaxReached
                            ? 'Đã đạt giới hạn tồn kho khả dụng'
                            : 'Tăng số lượng'
                        }
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    {/* Remove button */}
                    <button
                      onClick={async () => {
                        await removeItem(item.id);
                        showToast(`Đã bỏ "${item.productName}" khỏi giỏ hàng`, 'info');
                      }}
                      className="text-steel hover:text-critical p-2 transition-colors"
                      title="Xóa sản phẩm này"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Summary Right (4 cols) */}
        <div className="lg:col-span-4 bg-canvas border border-hairline-soft rounded-xl p-6 space-y-5 shadow-sticky">
          <h3 className="font-bold text-xs text-ink-deep uppercase tracking-wider pb-3 border-b border-hairline-soft">
            Tóm tắt chi phí đơn hàng
          </h3>

          {/* Nhập mã giảm giá */}
          <form onSubmit={handleApplyVoucher} className="space-y-2">
            <label
              htmlFor="cart-voucher-input"
              className="text-xs font-medium text-charcoal flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <Ticket size={14} className="text-primary" />
                <span>Mã giảm giá:</span>
              </span>
              <span className="text-[11px] text-steel">1 mã/đơn</span>
            </label>
            <div className="flex gap-2">
              <input
                id="cart-voucher-input"
                type="text"
                maxLength={15}
                disabled={isApplyingVoucher}
                placeholder="Nhập mã giảm giá..."
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value.slice(0, 15))}
                className="flex-1 h-10 px-3 bg-canvas border border-hairline rounded-lg text-xs text-ink uppercase focus:outline-none focus:border-2 focus:border-fb-blue font-mono font-bold disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isApplyingVoucher || !voucherCode.trim()}
                aria-busy={isApplyingVoucher}
                className="btn-marketing px-4 py-2 text-xs font-bold rounded-full disabled:opacity-60"
              >
                {isApplyingVoucher ? 'Đang áp dụng...' : 'Áp dụng'}
              </button>
            </div>
            {appliedVoucher && (
              <div className="text-xs text-success font-medium mt-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Check size={13} />
                  <span>Đang áp dụng: <strong>{appliedVoucher}</strong> (-{formatVND(voucherDiscount)})</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setVoucherDiscount(0);
                    setAppliedVoucher('');
                    setVoucherCode('');
                  }}
                  className="text-steel hover:text-alert text-[11px] underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              </div>
            )}
          </form>

          {/* Quick Voucher Selection List */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-semibold text-steel block">
              Mã giảm giá gợi ý có sẵn:
            </span>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1.5">
              {vouchers.filter(v => {
                if (!v.isActive) return false;
                const nowMs = Date.now();
                const startMs = v.startAt ? new Date(v.startAt).getTime() : NaN;
                const endMs = v.expiredAt ? new Date(v.expiredAt).getTime() : NaN;
                if (Number.isFinite(startMs) && nowMs < startMs) return false;
                if (Number.isFinite(endMs) && nowMs >= endMs) return false;
                return true;
              }).map(v => {
                const isSelected = appliedVoucher === v.code;
                const isEligible = subtotal >= v.minOrderValue;
                const isPercentVoucher = v.discountType === 'PERCENT' || (v.discountType as any) === 'PERCENTAGE';
                const estimatedDiscount = isPercentVoucher
                  ? Math.round(calcVoucherPercentageDiscount(subtotal, v.discountValue, v.maxDiscount))
                  : v.discountValue;

                return (
                  <button
                    key={v.voucherId}
                    type="button"
                    title={
                      isEligible && estimatedDiscount > 0
                        ? `Ước tính giảm ${formatVND(estimatedDiscount)}`
                        : undefined
                    }
                    onClick={() => {
                      if (isSelected) {
                        setVoucherDiscount(0);
                        setAppliedVoucher('');
                        setVoucherCode('');
                      } else {
                        applyVoucherByCode(v.code);
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex items-center justify-between ${
                      isSelected 
                        ? 'border-ink-deep bg-surface-soft text-ink-deep font-bold'
                        : isEligible
                        ? 'border-hairline-soft bg-canvas hover:border-charcoal text-ink'
                        : 'border-hairline-soft bg-surface-soft opacity-50 cursor-not-allowed text-steel'
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="font-mono font-bold text-xs text-ink-deep break-all">{v.code}</div>
                      <div className="text-[11px] text-steel">
                        Giảm {(v.discountType === 'PERCENT' || (v.discountType as any) === 'PERCENTAGE') ? `${v.discountValue}%` : formatVND(v.discountValue)} cho đơn từ {formatVND(v.minOrderValue)}
                        {(v.discountType === 'PERCENT' || (v.discountType as any) === 'PERCENTAGE') && v.maxDiscount ? ` (tối đa ${formatVND(v.maxDiscount)})` : ''}
                      </div>
                      {(v.startAt || v.expiredAt) && (
                        <div className="text-[10px] text-steel/80 font-mono mt-0.5">
                          HSD: {v.startAt ? new Date(v.startAt).toLocaleDateString('vi-VN') : 'Nay'} - {v.expiredAt ? new Date(v.expiredAt).toLocaleDateString('vi-VN') : 'KGH'}
                        </div>
                      )}
                    </div>
                    {isSelected ? (
                      <span className="text-[11px] font-bold text-success bg-surface-soft px-2 py-0.5 rounded-full border border-success/30">Đã chọn</span>
                    ) : (
                      <span className="text-[11px] font-bold text-primary">Chọn</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Breakdown */}
          <div className="space-y-2.5 text-xs pt-3 border-t border-hairline-soft text-charcoal">
            <div className="flex justify-between">
              <span>Tạm tính ({selectedCount} món đã chọn):</span>
              <strong className="text-ink-deep font-medium">{formatVND(subtotal)}</strong>
            </div>

            {voucherDiscount > 0 && (
              <div className="flex justify-between text-success">
                <span>Giảm giá từ mã ưu đãi:</span>
                <strong className="font-bold">-{formatVND(voucherDiscount)}</strong>
              </div>
            )}

            <div className="flex justify-between">
              <span>Phí vận chuyển tiêu chuẩn:</span>
              <span className="text-success font-medium">Miễn phí</span>
            </div>

            <div className="flex justify-between text-sm font-medium text-ink-deep pt-3 border-t border-hairline-soft">
              <span>Tổng thanh toán:</span>
              <span className="text-ink-deep text-lg font-bold">{formatVND(finalTotal)}</span>
            </div>
            <p className="text-[11px] text-steel italic">
              (Đã bao gồm thuế GTGT và tem niêm phong chống tráo hàng)
            </p>
          </div>

          {/* Checkout Navigation Button: Cobalt Buy CTA */}
          <button
            onClick={handleProceedToCheckout}
            disabled={selectedCount === 0}
            className="btn-buy w-full py-3.5 rounded-full font-bold text-xs tracking-wider uppercase shadow-sticky transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Tiến hành Thanh toán {selectedCount > 0 ? `(${selectedCount})` : ''}</span>
            <ArrowRight size={15} />
          </button>

          <div className="text-[11px] text-steel flex items-center justify-center gap-1.5 pt-1">
            <ShieldCheck size={14} className="text-primary" />
            <span>Cam kết hàng chính hãng 100% • Bảo hành 12 tháng</span>
          </div>
        </div>

      </div>

    </div>
  );
};
