import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { useCartStore, isCartItemOutOfStock } from '../stores/cartStore';
import { useAuthStore } from '../stores/authStore';
import { useToastStore } from '../stores/toastStore';
import { orderService } from '../services/orderService';
import { promotionService } from '../services/promotionService';
import { paymentService } from '../services/paymentService';
import { productService } from '../services/productService';
import { userService } from '../services/userService';
import { formatVND } from '../components/common/PriceDisplay';
import { VoucherCard } from '../components/common/VoucherCard';
import { isCartItemPurchasable } from '../types/cart';
import { UserAddress, formatFullAddress } from '../types/user';
import { isValidVietnamesePhone } from '../utils/validators';
import {
  calcCheckoutSubtotal,
  resolveCheckoutItems,
} from '../utils/orderFormatters';
import { resolveVoucherStatus } from '../utils/voucherHelpers';
import { SlideToPayButton } from '../components/ui/slide-to-pay-button';
import { 
  ShieldCheck, 
  MapPin, 
  CreditCard, 
  Truck, 
  Ticket, 
  Clock, 
  QrCode, 
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  FileText,
  Check,
  Plus,
  X
} from 'lucide-react';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBuyNow = searchParams.get('buyNow') === 'true';

  const { 
    items, 
    isLoading: isCartLoading,
    clearCart, 
    removeItems,
    fetchCart,
    buyNowItem, 
    setBuyNowItem,
    clearBuyNowItem, 
    selectedItemIds,
  } = useCartStore();
  const { user, isAuthenticated, fetchAddresses } = useAuthStore();
  const { showToast } = useToastStore();
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // Chỉ thanh toán các sản phẩm đã được chọn trong giỏ hàng (hoặc sản phẩm Mua ngay), không tự chọn hết giỏ
  const checkoutItems = resolveCheckoutItems({
    isBuyNow,
    buyNowItem: buyNowItem && isCartItemPurchasable(buyNowItem) ? buyNowItem : null,
    cartItems: items.filter(isCartItemPurchasable),
    selectedItemIds,
  });

  const addresses = user?.addresses || [];
  const hasAddresses = addresses.length > 0;

  // Selected address state
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(() => {
    const def = addresses.find(a => a.isDefault) || addresses[0];
    return def? def.addressId: null;
  });

  const [isAddingNewAddress, setIsAddingNewAddress] = useState<boolean>(!hasAddresses);

  // Address fields for order submission
  const defaultAddr = addresses.find(a => a.isDefault) || addresses[0];
  const [fullName, setFullName] = useState(defaultAddr?.recipientName || user?.fullName || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || user?.phone || '');
  const [province, setProvince] = useState(defaultAddr?.province || '');
  const [district, setDistrict] = useState(defaultAddr?.district || '');
  const [ward, setWard] = useState(defaultAddr?.ward || '');
  const [addressLine, setAddressLine] = useState(defaultAddr?.addressLine || '');
  const [note, setNote] = useState('');

  // New address form fields
  const [newRecipient, setNewRecipient] = useState(user?.fullName || '');
  const [newPhone, setNewPhone] = useState(user?.phone || '');
  const [newProvince, setNewProvince] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newWard, setNewWard] = useState('');
  const [newAddressLine, setNewAddressLine] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);

  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'SIMULATED_TRANSFER'>('COD');
  const paymentCardRefs = useRef<Record<'COD' | 'SIMULATED_TRANSFER', HTMLLabelElement | null>>({
    COD: null,
    SIMULATED_TRANSFER: null,
  });
  const [paymentRingStyle, setPaymentRingStyle] = useState<{ y: number; h: number }>({ y: 0, h: 88 });

  useEffect(() => {
    const syncRing = () => {
      const el = paymentCardRefs.current[paymentMethod];
      if (!el) return;
      setPaymentRingStyle({ y: el.offsetTop, h: el.offsetHeight });
    };
    syncRing();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncRing);
    if (paymentCardRefs.current.COD) ro.observe(paymentCardRefs.current.COD);
    if (paymentCardRefs.current.SIMULATED_TRANSFER) ro.observe(paymentCardRefs.current.SIMULATED_TRANSFER);
    return () => ro.disconnect();
  }, [paymentMethod]);

  const [voucherCode, setVoucherCode] = useState(searchParams.get('voucher') || '');
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [appliedVoucher, setAppliedVoucher] = useState('');
  const [isPromoOpen, setIsPromoOpen] = useState(true);
  const [isApplyingVoucher, setIsApplyingVoucher] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [voucherShakeKey, setVoucherShakeKey] = useState(0);
  const voucherInputRef = useRef<HTMLInputElement | null>(null);
  const checkoutFormRef = useRef<HTMLFormElement | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCartHydrated, setIsCartHydrated] = useState(isBuyNow);
  const urlVoucherAppliedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');
  const errorAlertRef = useRef<HTMLDivElement | null>(null);
  const checkoutIdempotencyKeyRef = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    if (errorMsg && errorAlertRef.current) {
      errorAlertRef.current.focus({ preventScroll: true });
      errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [errorMsg]);

  const [vouchers, setVouchers] = useState<Array<{
    voucherId: number;
    code: string;
    voucherName?: string | null;
    discountType: 'PERCENT' | 'FIXED';
    discountValue: number;
    maxDiscount?: number;
    minOrderValue: number;
    usageLimit: number | null;
    usedCount: number;
    startAt: string;
    expiredAt: string;
    isActive: boolean;
  }>>([]);
  const subtotal = calcCheckoutSubtotal(
    checkoutItems.map((item) => ({ unitPrice: item.price, quantity: item.quantity }))
  );
  const shippingFee = shippingMethod === 'express'? 30000: 0;
  const totalAmount = Math.max(0, subtotal - voucherDiscount + shippingFee);
  const fullTotalBeforeDiscount = Math.max(0, subtotal + shippingFee);

  // Smooth cubic ease-out number tween for totalAmount when voucher is applied/removed
  const [animatedTotal, setAnimatedTotal] = useState(totalAmount);
  const animatedTotalRef = useRef(totalAmount);
  useEffect(() => {
    const from = animatedTotalRef.current;
    const to = totalAmount;
    if (from === to) return;
    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      animatedTotalRef.current = to;
      setAnimatedTotal(to);
      return;
    }
    let rafId = 0;
    const t0 = performance.now();
    const dur = 680;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      const val = Math.round(from + (to - from) * eased);
      animatedTotalRef.current = val;
      setAnimatedTotal(val);
      if (k < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        animatedTotalRef.current = to;
        setAnimatedTotal(to);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [totalAmount]);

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
          voucherName: v.voucherName ?? null,
          discountType: ((v.discountType === 'PERCENT' || (v.discountType as any) === 'PERCENTAGE') ? 'PERCENT' : 'FIXED') as 'PERCENT' | 'FIXED',
          discountValue: v.discountValue,
          maxDiscount: v.maxDiscount || undefined,
          minOrderValue: v.minOrderValue,
          usageLimit: v.usageLimit != null ? Number(v.usageLimit) : null,
          usedCount: v.usedCount,
          startAt: v.startAt || '',
          expiredAt: v.expiredAt || '',
          isActive: true,
        }));
      setVouchers(validList);
    } catch {
      setVouchers([]);
    }
  };

  // Đồng bộ giá mới nhất (Flash Sale) & kiểm tra lại Voucher trực tiếp với Backend mà không cần F5
  const refreshLatestPricing = async (): Promise<{
    priceChanged: boolean;
    voucherChanged: boolean;
    voucherNotice: string;
    latestItems: typeof checkoutItems;
    latestTotal: number;
    latestVoucher: string;
  }> => {
    const prevPriceMap = new Map(checkoutItems.map(i => [i.id, i.price]));
    const prevSubtotal = subtotal;
    const prevVoucher = appliedVoucher;
    const prevDiscount = voucherDiscount;

    let latestItems = checkoutItems;

    if (isBuyNow && buyNowItem) {
      await refreshValidVouchers();
      try {
        const prod = await productService.getProductById(buyNowItem.productId);
        const matchedVariant = prod?.variants?.find(v => Number(v.variantId) === Number(buyNowItem.variantId));
        if (matchedVariant) {
          const livePrice = Number(matchedVariant.salePrice ?? matchedVariant.price ?? matchedVariant.listPrice);
          const liveOriginalPrice = Number(matchedVariant.listPrice ?? matchedVariant.compareAtPrice ?? livePrice);
          const liveAvail = matchedVariant.availableQty ?? buyNowItem.availableQty;
          const liveIsFlashSale = liveOriginalPrice > livePrice;
          if (
            livePrice !== buyNowItem.price ||
            liveOriginalPrice !== buyNowItem.originalPrice ||
            liveAvail !== buyNowItem.availableQty
          ) {
            const updatedItem = {
              ...buyNowItem,
              price: livePrice,
              originalPrice: liveOriginalPrice,
              isFlashSale: liveIsFlashSale,
              availableQty: liveAvail,
              availableStock: liveAvail,
              inStock: liveAvail > 0,
            };
            setBuyNowItem(updatedItem);
            latestItems = [updatedItem];
          }
        }
      } catch {
        // Giữ nguyên buyNowItem nếu không lấy được chi tiết sản phẩm
      }
    } else {
      await Promise.all([fetchCart(), refreshValidVouchers()]);
      const freshState = useCartStore.getState();
      const freshSelected = freshState.getSelectedItems().filter(isCartItemPurchasable);
      latestItems = freshSelected;
    }

    const latestSubtotal = calcCheckoutSubtotal(
      latestItems.map((item) => ({ unitPrice: item.price, quantity: item.quantity }))
    );
    const priceChanged =
      latestSubtotal !== prevSubtotal ||
      latestItems.length !== checkoutItems.length ||
      latestItems.some(i => prevPriceMap.get(i.id) !== i.price);

    let voucherChanged = false;
    let voucherNotice = '';
    let latestDiscount = prevDiscount;
    let latestVoucher = prevVoucher;

    if (prevVoucher) {
      const vRes = await promotionService.applyVoucher(prevVoucher, latestSubtotal);
      if (!vRes.success) {
        setAppliedVoucher('');
        setVoucherCode('');
        setVoucherDiscount(0);
        latestVoucher = '';
        latestDiscount = 0;
        voucherChanged = true;
        voucherNotice = vRes.message || `Mã voucher ${prevVoucher} đã hết hạn hoặc tạm dừng.`;
      } else {
        const nextDiscount = vRes.data?.discountAmount || 0;
        if (nextDiscount !== prevDiscount) {
          setVoucherDiscount(nextDiscount);
          latestDiscount = nextDiscount;
          voucherChanged = true;
        }
      }
    }

    const latestTotal = Math.max(0, latestSubtotal - latestDiscount + shippingFee);
    return { priceChanged, voucherChanged, voucherNotice, latestItems, latestTotal, latestVoucher };
  };

  // API 6.5: GET /api/v1/vouchers/valid + đồng bộ giá mới nhất khi vào trang thanh toán
  useEffect(() => {
    if (isAuthenticated && user) {
      fetchAddresses().catch(() => {});
    }
    refreshValidVouchers();
    if (!isBuyNow) {
      fetchCart()
        .catch(() => {})
        .finally(() => setIsCartHydrated(true));
    }
  }, []);

  // Sync address selection when addresses or selection changes
  useEffect(() => {
    if (addresses.length > 0) {
      const active = addresses.find(a => a.addressId === selectedAddressId) || addresses.find(a => a.isDefault) || addresses[0];
      if (active) {
        setSelectedAddressId(active.addressId);
        setFullName(active.recipientName);
        setPhone(active.phone);
        setProvince(active.province);
        setDistrict(active.district);
        setWard(active.ward);
        setAddressLine(active.addressLine);
      }
    } else {
      setIsAddingNewAddress(true);
    }
  }, [selectedAddressId, user?.addresses]);

  useEffect(() => {
    if (urlVoucherAppliedRef.current) return;
    const urlVoucher = searchParams.get('voucher');
    if (!urlVoucher) return;
    if (isBuyNow) {
      if (!buyNowItem) return;
    } else if (!isCartHydrated || isCartLoading || items.length === 0) {
      return;
    }
    urlVoucherAppliedRef.current = true;
    applyVoucher(urlVoucher);
  }, [isCartHydrated, isCartLoading, items.length, isBuyNow, buyNowItem, searchParams]);

  const handleSelectAddress = (addr: UserAddress) => {
    setSelectedAddressId(addr.addressId);
    setFullName(addr.recipientName);
    setPhone(addr.phone);
    setProvince(addr.province);
    setDistrict(addr.district);
    setWard(addr.ward);
    setAddressLine(addr.addressLine);
    setIsAddingNewAddress(false);
  };

  const handleSaveNewAddress = async (): Promise<boolean> => {
    if (!newRecipient.trim()) {
      setErrorMsg('Vui lòng nhập họ tên người nhận cho địa chỉ mới.');
      showToast('Vui lòng nhập họ tên người nhận!', 'error');
      return false;
    }
    const cleanPhone = newPhone.trim();
    if (!isValidVietnamesePhone(cleanPhone)) {
      setErrorMsg('Số điện thoại người nhận không đúng định dạng di động Việt Nam (10 chữ số).');
      showToast('Số điện thoại không đúng định dạng (10 chữ số)!', 'error');
      return false;
    }
    if (!newProvince.trim() || !newDistrict.trim() || !newWard.trim() || !newAddressLine.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ Tỉnh/TP, Quận/Huyện, Phường/Xã và địa chỉ chi tiết.');
      showToast('Vui lòng nhập đầy đủ 4 cấp địa chỉ!', 'error');
      return false;
    }

    const isDefaultSetting = addresses.length === 0 ? true : newIsDefault;
    const fullAddr = formatFullAddress(
      newAddressLine.trim(),
      newWard.trim(),
      newDistrict.trim(),
      newProvince.trim()
    );

    setIsSavingAddress(true);
    try {
      // API 2.4: POST /api/v1/users/addresses
      const res = await userService.addAddress({
        recipientName: newRecipient.trim(),
        phone: cleanPhone,
        addressLine: fullAddr,
        province: newProvince.trim(),
        district: newDistrict.trim(),
        ward: newWard.trim(),
        isDefault: isDefaultSetting,
      });

      // Synchronize address list from backend
      await fetchAddresses();

      if (res.data?.addressId) {
        setSelectedAddressId(res.data.addressId);
      }

      setFullName(newRecipient.trim());
      setPhone(cleanPhone);
      setProvince(newProvince.trim());
      setDistrict(newDistrict.trim());
      setWard(newWard.trim());
      setAddressLine(newAddressLine.trim());

      setNewProvince('');
      setNewDistrict('');
      setNewWard('');
      setNewAddressLine('');
      setIsAddingNewAddress(false);
      setErrorMsg('');
      showToast('Đã lưu địa chỉ vào Sổ địa chỉ thành công!', 'success');
      return true;
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể lưu địa chỉ vào hệ thống. Vui lòng thử lại!';
      setErrorMsg(errMsg);
      showToast(errMsg, 'error');
      return false;
    } finally {
      setIsSavingAddress(false);
    }
  };

  // API 6.6: POST /api/v1/vouchers/apply
  const applyVoucher = async (code: string) => {
    if (isApplyingVoucher) return;
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setVoucherError('Vui lòng nhập mã giảm giá.');
      setVoucherShakeKey((k) => k + 1);
      voucherInputRef.current?.focus();
      return;
    }
    setVoucherError('');
    setIsApplyingVoucher(true);
    try {
      const res = await promotionService.applyVoucher(cleanCode, subtotal);

      if (!res.success) {
        setVoucherError(res.message || 'Mã giảm giá không hợp lệ.');
        setVoucherShakeKey((k) => k + 1);
        showToast(res.message, 'error');
        return;
      }

      const discount = res.data?.discountAmount || 0;
      setVoucherDiscount(discount);
      setAppliedVoucher(cleanCode);
      setVoucherCode(cleanCode);
      setVoucherError('');
      showToast(`Áp dụng mã ${cleanCode}: Giảm ${formatVND(discount)}!`, 'success');
    } finally {
      setIsApplyingVoucher(false);
    }
  };

  const handleRemoveVoucher = () => {
    setVoucherDiscount(0);
    setAppliedVoucher('');
    setVoucherCode('');
    setVoucherError('');
    showToast('Đã bỏ chọn mã voucher', 'info');
    window.setTimeout(() => voucherInputRef.current?.focus({ preventScroll: true }), 60);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      // Bắt buộc phải có địa chỉ nhận hàng trong Sổ địa chỉ
      if (!hasAddresses || isAddingNewAddress) {
        const saved = await handleSaveNewAddress();
        if (!saved) return;
      }

      // Form Validation
      if (!fullName.trim()) {
        setErrorMsg('Vui lòng chọn hoặc nhập họ tên người nhận hàng.');
        return;
      }
      const cleanPhone = phone.trim();
      if (!isValidVietnamesePhone(cleanPhone)) {
        setErrorMsg('Số điện thoại không đúng định dạng di động Việt Nam (10 chữ số).');
        return;
      }
      if (!province.trim() || !district.trim() || !ward.trim() || !addressLine.trim()) {
        setErrorMsg('Địa chỉ nhận hàng thiếu thông tin Tỉnh/TP, Quận/Huyện, Phường/Xã hoặc số nhà/đường.');
        return;
      }
      if (checkoutItems.length === 0) {
        setErrorMsg('Không có sản phẩm nào để thanh toán.');
        return;
      }
      const unavailableItem = checkoutItems.find(i => i.isAvailable === false);
      if (unavailableItem) {
        setErrorMsg(`Sản phẩm "${unavailableItem.productName}" hiện đã ngừng kinh doanh hoặc tạm ẩn, không thể đặt hàng.`);
        return;
      }
      const outOfStockItem = checkoutItems.find(i => isCartItemOutOfStock(i));
      if (outOfStockItem) {
        setErrorMsg(`Sản phẩm "${outOfStockItem.productName}" hiện đã hết hàng, không thể đặt hàng.`);
        return;
      }

      // Kiểm tra lại giá Flash Sale & hiệu lực Voucher mới nhất từ Backend trước khi gửi đơn
      const sync = await refreshLatestPricing();
      if (sync.latestItems.length === 0) {
        const msg = 'Sản phẩm trong đơn hiện đã hết hàng hoặc ngừng kinh doanh.';
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }
      if (sync.priceChanged || sync.voucherChanged) {
        const msg = sync.voucherNotice
          ? `${sync.voucherNotice} Tổng tiền thanh toán đã được cập nhật tự động, vui lòng kiểm tra lại rồi bấm Đặt hàng!`
          : 'Giá sản phẩm hoặc ưu đãi Flash Sale/Voucher vừa thay đổi (hết hạn hoặc tạm dừng). Tổng tiền đã được cập nhật tự động, vui lòng kiểm tra lại rồi bấm Đặt hàng!';
        setErrorMsg(msg);
        showToast(msg, 'warning');
        return;
      }

      const fullShippingAddress = formatFullAddress(addressLine, ward, district, province);
      const orderItemsPayload = sync.latestItems.map(i => ({ variantId: i.variantId, quantity: i.quantity }));
      const attemptSignature = JSON.stringify({
        recipientName: fullName.trim(),
        recipientPhone: cleanPhone,
        shippingAddress: fullShippingAddress,
        paymentMethod,
        shippingMethod,
        shippingFee,
        expectedTotalAmount: sync.latestTotal,
        voucherCode: sync.latestVoucher || '',
        note: note.trim(),
        items: [...orderItemsPayload].sort((a, b) => a.variantId - b.variantId),
      });
      if (
        !checkoutIdempotencyKeyRef.current ||
        checkoutIdempotencyKeyRef.current.signature !== attemptSignature
      ) {
        const key =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `order-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        checkoutIdempotencyKeyRef.current = {
          signature: attemptSignature,
          key,
        };
      }
      const idempotencyKey = checkoutIdempotencyKeyRef.current.key;

      const res = await orderService.createOrder(
        {
          recipientName: fullName.trim(),
          recipientPhone: cleanPhone,
          shippingAddress: fullShippingAddress,
          paymentMethod: paymentMethod,
          shippingMethod: shippingMethod,
          shippingFee: shippingFee,
          expectedTotalAmount: sync.latestTotal,
          note: note.trim(),
          voucherCode: sync.latestVoucher || undefined,
          buyNow: isBuyNow,
          items: orderItemsPayload
        },
        user?.role || 'CUSTOMER',
        fullName.trim(),
        idempotencyKey
      );
      checkoutIdempotencyKeyRef.current = null;

      // API 10.1: POST /api/v1/payments/create-intent (Chỉ tạo QR Intent cho hình thức Chuyển khoản ngân hàng)
      if (paymentMethod === 'SIMULATED_TRANSFER' || (paymentMethod as any) === 'BANK_TRANSFER') {
        try {
          await paymentService.createPaymentIntent({
            orderId: res.orderId,
            paymentMethod: 'BANK_TRANSFER',
            note: note.trim() || undefined,
          });
        } catch (intentErr) {
          console.warn('[CheckoutPage] createPaymentIntent error', intentErr);
        }
      }

      // Quản lý dọn dẹp sau khi tạo đơn thành công:
      if (isBuyNow) {
        // Mua ngay: chỉ xóa buyNowItem, giữ nguyên giỏ hàng
        clearBuyNowItem();
      } else {
        // Thanh toán giỏ hàng: chỉ xóa các món đã chọn mua
        await removeItems(checkoutItems.map(i => i.id));
      }

      // Điều hướng đến trang thông báo thành công / tra cứu đơn
      navigate(`/orders?code=${res.orderCode}&created=true`);
    } catch (err: any) {
      // Nếu BE từ chối do giá/voucher vừa hết hạn ở giây cuối, tự động làm mới UI không cần F5
      refreshLatestPricing().catch(() => {});
      setErrorMsg(err.message || 'Có lỗi xảy ra khi tạo đơn hàng. Vui lòng thử lại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user || !isAuthenticated) {
    return <Navigate to="/auth?redirect=/checkout" replace />;
  }

  if (!isBuyNow && (!isCartHydrated || isCartLoading)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-steel">
        Đang tải thông tin giỏ hàng...
      </div>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-medium text-ink-deep">
          {isBuyNow ? 'Phiên mua ngay đã kết thúc hoặc không tìm thấy sản phẩm' : 'Không có sản phẩm nào được chọn để thanh toán'}
        </h2>
        <p className="text-xs text-steel">
          {isBuyNow 
            ? 'Vui lòng quay lại trang chi tiết sản phẩm và nhấn Mua ngay lại.' 
            : 'Vui lòng quay lại giỏ hàng và tích chọn các sản phẩm bạn muốn thanh toán.'}
        </p>
        <Link to={isBuyNow ? '/' : '/cart'} className="btn-marketing inline-block text-xs font-bold px-6 py-3 rounded-full">
          {isBuyNow ? 'Quay lại cửa hàng' : 'Quay lại giỏ hàng'}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Breadcrumb */}
      <nav className="text-xs text-steel flex items-center gap-2 flex-wrap">
        <Link to="/" className="hover:text-primary transition-colors">Trang chủ</Link>
        <span>/</span>
        {isBuyNow ? (
          <span className="text-steel">Mua ngay</span>
        ) : (
          <Link to="/cart" className="hover:text-primary transition-colors">Giỏ hàng</Link>
        )}
        <span>/</span>
        <span className="text-ink font-semibold">Thanh toán & Đặt hàng</span>
      </nav>

      <form ref={checkoutFormRef} onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Delivery & Payment Details (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* 1. Thông tin giao hàng */}
          <div className="bg-canvas border border-hairline-soft rounded-xxl p-6 sm:p-8 space-y-5 shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-hairline-soft gap-2">
              <div>
                <h2 className="text-sm font-bold text-ink-deep uppercase tracking-wider flex items-center gap-2">
                  <MapPin size={16} className="text-primary" />
                  <span>1. Địa chỉ nhận hàng</span>
                </h2>
                <p className="text-[11px] text-steel mt-0.5">
                  Chọn địa chỉ nhận hàng lưu sẵn trong sổ địa chỉ hoặc thêm địa chỉ mới
                </p>
              </div>

              <div className="flex items-center gap-2">
                {hasAddresses &&!isAddingNewAddress && (
                  <button
                    type="button"
                    onClick={() => setIsAddingNewAddress(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline bg-surface-soft px-3 py-1.5 rounded-full border border-hairline-soft hover:border-primary transition-all cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Thêm địa chỉ mới</span>
                  </button>
                )}
                {user && (
                  <Link
                    to="/account"
                    className="text-[11px] text-steel hover:text-primary transition-colors hidden sm:inline-block"
                  >
                    Quản lý sổ địa chỉ ↗
                  </Link>
                )}
              </div>
            </div>

            {errorMsg && (
              <div
                ref={errorAlertRef}
                role="alert"
                tabIndex={-1}
                className="p-3.5 bg-surface-soft border border-critical/30 text-critical text-xs rounded-xl flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-critical/40"
              >
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TRƯỜNG HỢP 1: Chưa có địa chỉ nào trong Sổ địa chỉ */}
            {!hasAddresses && (
              <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertTriangle size={16} className="text-amber-600 flex-shrink-0" />
                  <span>Bạn chưa có địa chỉ nhận hàng nào trong Sổ địa chỉ!</span>
                </div>
                <p className="text-amber-700 leading-relaxed">
                  Để mua hàng, vui lòng nhập thông tin địa chỉ nhận hàng bên dưới. Hệ thống sẽ tự động lưu vào Sổ địa chỉ của bạn để sử dụng cho đơn hàng này và các lần mua tiếp theo.
                </p>
              </div>
            )}

            {/* TRƯỜNG HỢP 2: Đã có danh sách địa chỉ và đang chọn */}
            {hasAddresses &&!isAddingNewAddress && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-steel">Chọn địa chỉ giao tới:</span>
                  <span className="text-[11px] text-steel">Cuộn chuột để xem ({addresses.length} địa chỉ lưu sẵn)</span>
                </div>

                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1.5">
                  {addresses.map((addr) => {
                    const isSelected = selectedAddressId === addr.addressId;
                    const radioId = `checkout-address-${addr.addressId}`;
                    return (
                      <label
                        key={addr.addressId}
                        htmlFor={radioId}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer relative flex items-start gap-3.5 ${
                          isSelected? 'border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20': 'border-hairline-soft bg-canvas hover:border-charcoal/40 hover:bg-surface-soft/40'
                        }`}
                      >
                        <input
                          id={radioId}
                          type="radio"
                          name="shippingAddressRadio"
                          checked={isSelected}
                          onChange={() => handleSelectAddress(addr)}
                          className="mt-1 h-4 w-4 text-primary focus:ring-primary border-hairline cursor-pointer flex-shrink-0"
                        />
                        <div className="flex-1 space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-ink-deep">{addr.recipientName}</span>
                            <span className="text-steel text-xs font-mono font-medium">({addr.phone})</span>
                            {addr.isDefault && (
                              <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full border border-primary/20">
                                Mặc định
                              </span>
                            )}
                            {isSelected && (
                              <span className="text-[10px] bg-success/10 text-success font-bold px-2 py-0.5 rounded-full border border-success/30 flex items-center gap-1 sm:ml-auto">
                                <Check size={11} /> Đang chọn
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-charcoal leading-relaxed line-clamp-2">
                            {formatFullAddress(addr.addressLine, addr.ward, addr.district, addr.province)}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* FORM THÊM ĐỊA CHỈ MỚI VÀO SỔ ĐỊA CHỈ */}
            {(isAddingNewAddress ||!hasAddresses) && (
              <div className="p-5 bg-surface-soft border border-hairline-soft rounded-xl space-y-4 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-hairline-soft">
                  <h3 className="font-bold text-xs text-ink-deep uppercase tracking-wider flex items-center gap-1.5">
                    <Plus size={14} className="text-primary" />
                    <span>Thêm địa chỉ nhận hàng vào Sổ địa chỉ</span>
                  </h3>
                  {hasAddresses && (
                    <button
                      type="button"
                      onClick={() => setIsAddingNewAddress(false)}
                      className="text-[11px] text-steel hover:text-ink flex items-center gap-1 underline cursor-pointer"
                    >
                      <X size={12} /> Hủy bỏ, chọn địa chỉ có sẵn
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-new-recipient" className="block text-charcoal font-medium mb-1.5">
                      Họ tên người nhận <span className="text-critical">*</span>
                    </label>
                    <input
                      id="checkout-new-recipient"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="Ví dụ: Nguyễn Văn A"
                      value={newRecipient}
                      onChange={(e) => setNewRecipient(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-new-phone" className="block text-charcoal font-medium mb-1.5">
                      Số điện thoại nhận hàng <span className="text-critical">*</span>
                    </label>
                    <input
                      id="checkout-new-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      placeholder="Ví dụ: 0987654321"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink font-mono focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-new-province" className="block text-charcoal font-medium mb-1.5">Tỉnh / Thành phố <span className="text-critical">*</span></label>
                    <input
                      id="checkout-new-province"
                      type="text"
                      autoComplete="address-level1"
                      required
                      placeholder="VD: Lâm Đồng"
                      value={newProvince}
                      onChange={(e) => setNewProvince(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-new-district" className="block text-charcoal font-medium mb-1.5">Quận / Huyện <span className="text-critical">*</span></label>
                    <input
                      id="checkout-new-district"
                      type="text"
                      autoComplete="address-level2"
                      required
                      placeholder="VD: TP. Đà Lạt"
                      value={newDistrict}
                      onChange={(e) => setNewDistrict(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-new-ward" className="block text-charcoal font-medium mb-1.5">Phường / Xã <span className="text-critical">*</span></label>
                    <input
                      id="checkout-new-ward"
                      type="text"
                      autoComplete="address-level3"
                      required
                      placeholder="VD: Phường 4"
                      value={newWard}
                      onChange={(e) => setNewWard(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-new-address-line" className="block text-charcoal font-medium mb-1.5">
                      Địa chỉ chi tiết (Số nhà, đường) <span className="text-critical">*</span>
                    </label>
                    <input
                      id="checkout-new-address-line"
                      type="text"
                      autoComplete="street-address"
                      required
                      placeholder="Ví dụ: Số 12, Phố Vọng"
                      value={newAddressLine}
                      onChange={(e) => setNewAddressLine(e.target.value)}
                      className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-charcoal">
                      <input
                        type="checkbox"
                        checked={newIsDefault}
                        onChange={(e) => setNewIsDefault(e.target.checked)}
                        className="rounded text-primary focus:ring-primary h-4 w-4"
                      />
                      <span>Đặt làm địa chỉ mặc định trong Sổ địa chỉ</span>
                    </label>

                    <button
                      type="button"
                      disabled={isSavingAddress}
                      onClick={() => handleSaveNewAddress()}
                      className="btn-marketing px-5 py-2.5 text-xs font-bold rounded-full shadow-xs cursor-pointer self-start sm:self-auto disabled:opacity-50"
                    >
                      {isSavingAddress ? 'Đang lưu...' : 'Lưu vào Sổ & Sử dụng địa chỉ này'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Ghi chú giao hàng */}
            <div className="text-xs pt-3 border-t border-hairline-soft">
              <label htmlFor="checkout-delivery-note" className="block text-charcoal font-medium mb-1.5">Ghi chú giao hàng</label>
              <input
                id="checkout-delivery-note"
                type="text"
                placeholder="Ví dụ: Gọi trước khi giao, giao trong giờ hành chính..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* 2. Phương thức vận chuyển */}
          <div className="bg-canvas border border-hairline-soft rounded-xl p-6 sm:p-8 space-y-4 shadow-none">
            <h2 className="text-sm font-semibold text-ink-deep flex items-center gap-2 pb-3 border-b border-hairline-soft">
              <Truck size={16} className="text-primary" />
              <span>2. Hình thức giao hàng</span>
            </h2>

            <div className="space-y-3 text-xs">
              <label className={`flex items-center justify-between p-4 rounded-xl cursor-pointer transition ${
                shippingMethod === 'standard'? 'border-2 border-primary bg-surface-soft': 'border border-hairline-soft bg-canvas hover:border-charcoal'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === 'standard'}
                    onChange={() => setShippingMethod('standard')}
                    className="w-4 h-4 text-primary accent-primary"
                  />
                  <div>
                    <strong className="text-ink-deep block font-medium">Giao hàng tiêu chuẩn (Toàn quốc)</strong>
                    <span className="text-steel text-[11px]">Dự kiến nhận sau 2-3 ngày làm việc</span>
                  </div>
                </div>
                <span className="text-success font-bold">Miễn phí</span>
              </label>

              <label className={`flex items-center justify-between p-4 rounded-xl cursor-pointer transition ${
                shippingMethod === 'express'? 'border-2 border-primary bg-surface-soft': 'border border-hairline-soft bg-canvas hover:border-charcoal'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === 'express'}
                    onChange={() => setShippingMethod('express')}
                    className="w-4 h-4 text-primary accent-primary"
                  />
                  <div>
                    <strong className="text-ink-deep block font-medium">Giao hỏa tốc 2 giờ (Hà Nội & TP.HCM)</strong>
                    <span className="text-steel text-[11px]">Nhận máy ngay trong ngày có hẹn giờ</span>
                  </div>
                </div>
                <span className="text-ink-deep font-bold">30.000₫</span>
              </label>
            </div>
          </div>

          {/* 3. Phương thức thanh toán */}
          <div className="bg-canvas border border-hairline-soft rounded-xl p-6 sm:p-8 space-y-4 shadow-none">
            <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
              <h2 className="text-sm font-semibold text-ink-deep flex items-center gap-2">
                <CreditCard size={16} className="text-primary" />
                <span>3. Phương thức thanh toán</span>
              </h2>
            </div>

            <div className="relative flex flex-col gap-3 text-xs" role="radiogroup" aria-label="Phương thức thanh toán">
              <i
                aria-hidden="true"
                className="ng-p443-ring"
                style={
                  {
                    '--y': `${paymentRingStyle.y}px`,
                    '--h': `${paymentRingStyle.h}px`,
                  } as React.CSSProperties
                }
              />

              {/* Thanh toán khi nhận hàng */}
              <label
                ref={(el) => {
                  paymentCardRefs.current.COD = el;
                }}
                className={`ng-p443-c flex items-start gap-3.5 p-4 rounded-[14px] cursor-pointer border border-hairline-soft ${
                  paymentMethod === 'COD' ? 'is-sel bg-surface-soft/80' : 'bg-canvas hover:bg-surface-soft/40'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="flex-none w-11 h-8 rounded-lg bg-emerald-600 text-white text-[11px] font-black tracking-tight flex items-center justify-center shadow-xs mt-0.5"
                >
                  COD
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-ink-deep text-xs font-bold">Thanh toán khi nhận hàng (Khuyên dùng)</strong>
                  </div>
                  <p className="text-xs text-steel leading-relaxed">
                    Được quyền đồng kiểm tra ngoại quan máy và niêm phong chính hãng trước khi thanh toán tiền cho nhân viên giao hàng. Đơn hàng mang trạng thái <strong>Chờ xác nhận</strong>.
                  </p>
                </div>
                <span className="ng-p443-rd mt-1" aria-hidden="true" />
              </label>

              {/* Chuyển khoản qua mã QR */}
              <label
                ref={(el) => {
                  paymentCardRefs.current.SIMULATED_TRANSFER = el;
                }}
                className={`ng-p443-c flex items-start gap-3.5 p-4 rounded-[14px] cursor-pointer border border-hairline-soft ${
                  paymentMethod === 'SIMULATED_TRANSFER' ? 'is-sel bg-surface-soft/80' : 'bg-canvas hover:bg-surface-soft/40'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'SIMULATED_TRANSFER'}
                  onChange={() => setPaymentMethod('SIMULATED_TRANSFER')}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="flex-none w-11 h-8 rounded-lg bg-[#0A66FF] text-white text-[11px] font-black tracking-tight flex items-center justify-center shadow-xs mt-0.5"
                >
                  QR
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-ink-deep text-xs font-bold">Chuyển khoản ngân hàng qua mã QR</strong>
                    <span className="bg-surface-soft text-attention font-bold text-[10px] px-2.5 py-0.5 rounded-full border border-attention/30 flex items-center gap-1">
                      <Clock size={11} /> Giữ chỗ kho 30 phút
                    </span>
                  </div>
                  <p className="text-xs text-steel leading-relaxed">
                    Hệ thống tự động hiển thị mã QR và nội dung là mã đơn hàng. Áp dụng thời hạn giữ chỗ tồn kho tối đa <strong>30 phút</strong>.
                  </p>
                </div>
                <span className="ng-p443-rd mt-1" aria-hidden="true" />
              </label>

            </div>
          </div>

        </div>

        {/* Right Column: Order Summary & Placement (5 cols) */}
        <div className="lg:col-span-5 space-y-4 sticky top-24">
          
          <div className="bg-canvas border border-hairline-soft rounded-xl p-6 shadow-sticky space-y-5">
            <h3 className="font-bold text-xs text-ink-deep uppercase tracking-wider pb-3 border-b border-hairline-soft flex items-center justify-between">
              <span>Đơn hàng của bạn ({checkoutItems.length} mặt hàng)</span>
              {!isBuyNow && (
                <Link to="/cart" className="text-primary text-xs hover:underline font-semibold">
                  Sửa giỏ hàng
                </Link>
              )}
            </h3>

            {/* List items mini */}
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {checkoutItems.map((it) => (
                <div key={it.id} className="flex gap-3 items-center text-xs">
                  <img
                    src={it.imageUrl}
                    alt={it.productName}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-12 object-contain rounded-lg bg-surface-soft p-1.5 border border-hairline-soft flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <strong className="text-ink-deep line-clamp-1 block text-xs font-bold">{it.productName}</strong>
                    <div className="text-[11px] text-steel">
                      <span>{it.color}</span> • <span>{it.storage}</span> • <span>x{it.quantity}</span>
                    </div>
                    <div className="font-mono text-[10px] text-steel">Mã sản phẩm: {it.sku}</div>
                  </div>
                  <div className="font-bold text-ink-deep text-xs">
                    {formatVND(it.price * it.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Chọn mã giảm giá (Animated Accordion + Shake + Chip Pop-in) */}
            <div className="pt-3 border-t border-hairline-soft">
              <button
                type="button"
                aria-expanded={isPromoOpen}
                onClick={() => {
                  const next = !isPromoOpen;
                  setIsPromoOpen(next);
                  if (next && !appliedVoucher) {
                    window.setTimeout(() => voucherInputRef.current?.focus({ preventScroll: true }), 220);
                  }
                }}
                className="w-full flex items-center justify-between py-1 text-xs font-bold text-charcoal hover:text-ink-deep transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Ticket size={15} className="text-primary" />
                  <span>Bạn có mã giảm giá?</span>
                  <span className="text-[11px] font-medium text-steel">(1 mã/đơn)</span>
                </span>
                <svg
                  viewBox="0 0 12 12"
                  width="12"
                  height="12"
                  aria-hidden="true"
                  className={`text-steel transition-transform duration-300 ${isPromoOpen ? 'rotate-180' : ''}`}
                >
                  <path
                    d="M3 4.5l3 3 3-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <div className={`ng-v230-ex ${isPromoOpen ? 'is-open' : ''}`}>
                <div className="space-y-2.5 pt-2.5">
                  {!appliedVoucher ? (
                    <>
                      <div className="flex gap-2">
                        <input
                          ref={voucherInputRef}
                          key={voucherShakeKey}
                          id="checkout-voucher-input"
                          type="text"
                          maxLength={15}
                          placeholder="Nhập mã giảm giá..."
                          value={voucherCode}
                          onChange={(e) => {
                            setVoucherCode(e.target.value.slice(0, 15));
                            if (voucherError) setVoucherError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              applyVoucher(voucherCode);
                            }
                          }}
                          className={`ng-v230-in flex-1 h-10 px-3 bg-surface-soft/70 border border-hairline rounded-xl text-base sm:text-xs text-ink uppercase font-mono font-bold focus:outline-none focus:border-fb-blue transition-shadow ${
                            voucherError ? 'is-bad' : ''
                          }`}
                        />
                        <button
                          type="button"
                          disabled={isApplyingVoucher}
                          onClick={() => applyVoucher(voucherCode)}
                          className="relative min-w-[76px] h-10 px-4 bg-ink-deep hover:bg-charcoal text-canvas text-xs font-bold rounded-xl transition-colors flex items-center justify-center disabled:opacity-70"
                        >
                          <span className={isApplyingVoucher ? 'invisible' : ''}>Áp dụng</span>
                          {isApplyingVoucher && (
                            <span
                              aria-hidden="true"
                              className="absolute w-3.5 h-3.5 rounded-full border-2 border-canvas/35 border-t-canvas animate-spin"
                            />
                          )}
                        </button>
                      </div>
                      <p
                        role="alert"
                        className={`text-[11px] font-semibold text-rose-600 transition-all duration-200 overflow-hidden ${
                          voucherError ? 'max-h-10 opacity-100 mt-0.5' : 'max-h-0 opacity-0'
                        }`}
                      >
                        {voucherError}
                      </p>
                    </>
                  ) : (
                    <div className="ng-v230-cp inline-flex items-center gap-2 max-w-full px-3 py-1.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-bold">
                      <Check size={13} className="flex-shrink-0" />
                      <span className="truncate">
                        {appliedVoucher} · -{formatVND(voucherDiscount)}
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveVoucher}
                        aria-label="Bỏ chọn mã giảm giá"
                        className="w-5 h-5 rounded-full hover:bg-emerald-500/20 flex items-center justify-center transition-colors ml-0.5"
                      >
                        <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                          <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {/* Quick Voucher Selection List */}
                  <div className="space-y-2 pt-1">
                    <span className="text-[11px] font-semibold text-steel block">
                      Mã giảm giá gợi ý có sẵn:
                    </span>
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1.5">
                      {vouchers
                        .filter((v) => resolveVoucherStatus(v) === 'ACTIVE')
                        .map((v) => (
                          <VoucherCard
                            key={v.voucherId}
                            voucher={v}
                            variant="selectable"
                            orderSubtotal={subtotal}
                            isSelected={appliedVoucher === v.code}
                            onSelect={(vc) => applyVoucher(vc.code)}
                            onDeselect={handleRemoveVoucher}
                            onCopyCode={(copiedCode) =>
                              showToast(`Đã sao chép mã ${copiedCode}`, 'success', 2000)
                            }
                            notchBgClass="bg-canvas"
                          />
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Financial Calculations */}
            <div className="space-y-2 text-xs pt-3 border-t border-hairline-soft text-charcoal">
              <div className="flex justify-between">
                <span>Tạm tính hàng hóa:</span>
                <strong className="text-ink-deep font-medium tabular-nums">{formatVND(subtotal)}</strong>
              </div>

              <div className="flex justify-between">
                <span>Phí vận chuyển:</span>
                <span>{shippingFee === 0 ? <strong className="text-success font-medium">Miễn phí</strong> : formatVND(shippingFee)}</span>
              </div>

              <div className={`ng-v230-dc ${voucherDiscount > 0 ? 'is-on' : ''}`}>
                <div>
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold py-0.5 tabular-nums">
                    <span>Giảm giá Voucher:</span>
                    <strong>-{formatVND(voucherDiscount)}</strong>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-end text-sm font-medium text-ink-deep pt-3 border-t border-hairline-soft">
                <div className="flex flex-col gap-1.5">
                  <span className="font-bold">Tổng tiền thanh toán:</span>
                  <span
                    className={`ng-v230-sv self-start px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold tabular-nums ${
                      voucherDiscount > 0 ? 'is-on' : ''
                    }`}
                  >
                    Tiết kiệm {formatVND(voucherDiscount)}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <s className={`ng-v230-ol text-xs text-steel font-medium ${voucherDiscount > 0 ? 'is-on' : ''}`}>
                    {formatVND(fullTotalBeforeDiscount)}
                  </s>
                  <span className="text-ink-deep text-lg font-extrabold" aria-live="polite">
                    {formatVND(animatedTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Submit Button: Slide to Pay Spring Slider */}
            <SlideToPayButton
              label="Trượt để xác nhận đặt hàng"
              submittingLabel="Đang tạo đơn..."
              doneLabel="Đã xác nhận"
              disabled={isSubmitting}
              isSubmitting={isSubmitting}
              onConfirm={() => {
                checkoutFormRef.current?.requestSubmit();
              }}
            />

           
          </div>

        </div>

      </form>

    </div>
  );
};
