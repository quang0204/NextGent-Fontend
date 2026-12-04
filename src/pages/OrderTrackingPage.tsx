import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { orderService } from '../services/orderService';
import { paymentService, PaymentIntentData } from '../services/paymentService';
import { returnService } from '../services/returnService';
import { cleanLogNote } from '../utils/orderFormatters';
import { productService } from '../services/productService';
import { reviewService } from '../services/feedbackService';
import { useAuthStore } from '../stores/authStore';
import { useToastStore } from '../stores/toastStore';
import { useStorefrontRevalidate } from '../hooks/useStorefrontRevalidate';
import { OrderDetail, OrderStatus, OrderItemSnapshot } from '../types/order';
import { PortalReturnRequest } from '../types/portal';
import { formatVND } from '../components/common/PriceDisplay';
import { OrderCancelModal } from '../components/order/OrderCancelModal';
import { AccessibleModal } from '../components/common/AccessibleModal';
import {
  RETURN_POLICY_DAYS,
  type ReturnTimeEligibility,
  getOrderReturnTimeEligibility
} from '../utils/orderFormatters';
import { ReviewImageUploader, ReviewImageFile } from '../components/common/ReviewImageUploader';
import { AnimatedStarPicker } from '../components/ui/animated-star-picker';
import { 
  Search, 
  Package, 
  CheckCircle,
  CheckCircle2, 
  Clock, 
  Truck, 
  AlertCircle, 
  XCircle, 
  QrCode, 
  RotateCcw,
  ShieldCheck,
  FileText,
  Printer,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  Star,
  X,
  Copy,
  Check
} from 'lucide-react';

export const matchOrderWithReturn = (ord: OrderDetail, r: any): boolean => {
  if (ord.orderId && r.orderId && Number(ord.orderId) === Number(r.orderId)) return true;
  const oCode = (ord.orderCode || '').trim().toLowerCase().replace(/^#/, '');
  const rCode = (r.orderCode || '').trim().toLowerCase().replace(/^#/, '');
  if (oCode && rCode && (oCode === rCode || oCode.includes(rCode) || rCode.includes(oCode))) return true;
  return false;
};

export const resolveOrderReturnState = (ord: OrderDetail, returnRequests?: any[]) => {
  const reqs = returnRequests || [];
  const matchedReq = reqs.find((r: any) => matchOrderWithReturn(ord, r));

  const historyRejectNote = ord.statusHistory?.find((h: { note?: string }) => {
    const lower = (h.note || '').toLowerCase();
    return lower.includes('đổi trả') && lower.includes('bị từ chối');
  })?.note;

  const returnStatus =
    ord.returnStatus ||
    matchedReq?.status ||
    (ord.paymentStatus === 'REFUNDED' || ord.paymentStatus === 'PARTIALLY_REFUNDED' ? 'APPROVED' : historyRejectNote ? 'REJECTED' : undefined);

  const isPartial = ord.paymentStatus === 'PARTIALLY_REFUNDED' ||
    (matchedReq?.items && matchedReq.items.length < (ord.items?.length || 1)) ||
    (matchedReq?.reason && (matchedReq.reason.includes('hoàn trả một phần') || matchedReq.reason.includes('Hoàn trả một phần'))) ||
    (Boolean(ord.returnRefundAmount || matchedReq?.refundAmount) && (ord.returnRefundAmount || matchedReq?.refundAmount || 0) < (ord.totalAmount || 0));

  return {
    returnId: ord.returnId || matchedReq?.returnId,
    returnStatus,
    rejectReason: ord.returnRejectReason || matchedReq?.rejectReason || historyRejectNote,
    inspectionResult: ord.returnInspectionResult || matchedReq?.inspectionResult,
    refundAmount: ord.returnRefundAmount ?? matchedReq?.refundAmount,
    reason: matchedReq?.reason,
    items: matchedReq?.items,
    isPartial,
  };
};

export const checkIsReturnOrder = (ord: OrderDetail, returnRequests?: any[]) => {
  if (ord.status === 'RETURNING') return true;
  if (ord.status !== 'CANCELLED' && (ord.paymentStatus === 'REFUNDED' || ord.paymentStatus === 'PARTIALLY_REFUNDED')) return true;
  const retInfo = resolveOrderReturnState(ord, returnRequests);
  if (retInfo.returnStatus) return true;
  const isFailedDelivery = 
    ord.cancelReason?.includes('Giao thất bại') || 
    ord.cancelReason?.includes('RETURN') || 
    ord.cancelReason?.includes('hoàn kho') ||
    ord.cancelReason?.includes('hoàn hàng') ||
    ord.cancelReason?.includes('từ chối nhận') ||
    ord.cancelReason?.includes('đổi trả');
  const hasReturnHistory = ord.statusHistory?.some((h: { note?: string }) => {
    const note = h.note?.toLowerCase() || '';
    return note.includes('đổi trả') || note.includes('hoàn kho') || note.includes('hoàn hàng') || note.includes('thất bại');
  });
  return Boolean(isFailedDelivery) || Boolean(hasReturnHistory);
};

export {
  RETURN_POLICY_DAYS,
  type ReturnTimeEligibility,
  getOrderReturnTimeEligibility
};

export type ItemReturnStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ItemReturnInfo {
  status: ItemReturnStatus;
  rejectReason?: string;
  refundAmount?: number;
  returnId?: number;
}

export const checkItemMatchesReturn = (
  item: OrderItemSnapshot,
  rItems?: any[],
  reason?: string
): boolean => {
  if (rItems && rItems.length > 0) {
    const directHit = rItems.some((it: any) => {
      const matchVariant = it.variantId && item.variantId && Number(it.variantId) === Number(item.variantId);
      const skuA = (it.sku || '').trim().toLowerCase();
      const skuB = (item.skuSnapshot || '').trim().toLowerCase();
      const matchSku = Boolean(skuA && skuB && skuA === skuB);

      const nameA = (it.productName || '').trim().toLowerCase().split('(')[0].trim();
      const nameB = (item.productNameSnapshot || '').trim().toLowerCase().split('(')[0].trim();
      const matchShortName = Boolean(
        nameA && nameB && (nameA === nameB || nameA.includes(nameB) || nameB.includes(nameA))
      );

      return matchVariant || matchSku || matchShortName;
    });
    if (directHit) return true;
  }

  if (reason) {
    const reasonLower = reason.toLowerCase();
    const sku = (item.skuSnapshot || '').trim().toLowerCase();
    const fullName = (item.productNameSnapshot || '').trim().toLowerCase();
    const baseName = fullName.split('(')[0].trim();

    if (sku && sku.length >= 2 && reasonLower.includes(sku)) return true;
    if (fullName && reasonLower.includes(fullName)) return true;
    if (baseName && baseName.length >= 3 && reasonLower.includes(baseName)) return true;
  }

  return false;
};

export const getItemReturnState = (
  item: OrderItemSnapshot,
  ord: OrderDetail,
  returnRequests?: any[]
): ItemReturnInfo => {
  const reqs = returnRequests || [];
  const matchedReqs = reqs.filter((r: any) => matchOrderWithReturn(ord, r));

  for (const r of matchedReqs) {
    const isPartial = Boolean(
      (r.items && r.items.length < (ord.items?.length || 1)) ||
      (r.reason && (r.reason.toLowerCase().includes('hoàn trả một phần') || r.reason.toLowerCase().includes('hoan tra mot phan')))
    );

    let isItemInReq = !isPartial;
    if (isPartial) {
      isItemInReq = checkItemMatchesReturn(item, r.items, r.reason);
    }

    if (isItemInReq) {
      if (r.status === 'APPROVED') {
        const itemRefund = (r.items && r.items.find((it: any) => {
          const skuA = (it.sku || '').trim().toLowerCase();
          const skuB = (item.skuSnapshot || '').trim().toLowerCase();
          return (it.variantId && it.variantId === item.variantId) || (skuA && skuB && skuA === skuB);
        })?.unitPrice) || (item.unitPrice * item.quantity);

        return {
          status: 'APPROVED',
          refundAmount: itemRefund,
          returnId: r.returnId,
        };
      }
      if (r.status === 'REJECTED') {
        return {
          status: 'REJECTED',
          rejectReason: r.rejectReason || 'Không đáp ứng điều kiện đổi trả theo biên bản thẩm định',
          returnId: r.returnId,
        };
      }
      if (r.status === 'PENDING' || r.status === 'INSPECTING') {
        return {
          status: 'PENDING',
          returnId: r.returnId,
        };
      }
    }
  }

  // 1. Nếu toàn bộ đơn hàng đã hoàn tiền (REFUNDED), mọi sản phẩm trong đơn đều đã hoàn trả thành công
  if (ord.paymentStatus === 'REFUNDED') {
    return {
      status: 'APPROVED',
      refundAmount: item.unitPrice * item.quantity,
      returnId: ord.returnId,
    };
  }

  // 2. Kiểm tra qua statusHistory của đơn hàng (nếu khách hàng tra cứu công khai hoặc chưa đồng bộ danh sách phiếu)
  if (ord.statusHistory && ord.statusHistory.length > 0) {
    for (const h of ord.statusHistory) {
      const note = (h.note || '').toLowerCase();
      const isReturnNote = note.includes('đổi trả') || note.includes('hoàn tiền');
      if (!isReturnNote) continue;

      const matchesThisItem = checkItemMatchesReturn(item, undefined, h.note);
      if (matchesThisItem) {
        if (note.includes('chấp thuận') || note.includes('thành công') || note.includes('đã duyệt')) {
          return {
            status: 'APPROVED',
            refundAmount: item.unitPrice * item.quantity,
            returnId: ord.returnId,
          };
        }
        if (note.includes('bị từ chối') || note.includes('từ chối') || note.includes('bác bỏ')) {
          return {
            status: 'REJECTED',
            rejectReason: h.note || 'Không đủ điều kiện đổi trả',
            returnId: ord.returnId,
          };
        }
        if (note.includes('tiếp nhận') || note.includes('chờ') || note.includes('kiểm định')) {
          return {
            status: 'PENDING',
            returnId: ord.returnId,
          };
        }
      }
    }
  }

  // 3. Fallback từ các trường của order
  const orderRetState = resolveOrderReturnState(ord, reqs);
  if (orderRetState.returnStatus) {
    const isPartial = orderRetState.isPartial;
    let isItemInOrderRet = !isPartial;
    if (isPartial) {
      isItemInOrderRet = checkItemMatchesReturn(item, orderRetState.items, orderRetState.reason);
    }

    if (isItemInOrderRet) {
      if (orderRetState.returnStatus === 'APPROVED' || ord.paymentStatus === 'REFUNDED' || ord.paymentStatus === 'PARTIALLY_REFUNDED') {
        return {
          status: 'APPROVED',
          refundAmount: orderRetState.refundAmount || (item.unitPrice * item.quantity),
          returnId: orderRetState.returnId,
        };
      }
      if (orderRetState.returnStatus === 'REJECTED') {
        return {
          status: 'REJECTED',
          rejectReason: orderRetState.rejectReason || 'Không đáp ứng điều kiện đổi trả',
          returnId: orderRetState.returnId,
        };
      }
      if (orderRetState.returnStatus === 'PENDING' || orderRetState.returnStatus === 'INSPECTING') {
        return {
          status: 'PENDING',
          returnId: orderRetState.returnId,
        };
      }
    }
  }

  return { status: 'NONE' };
};

export const isItemReturnable = (item: OrderItemSnapshot, ord: OrderDetail, returnRequests?: any[]): boolean => {
  if (ord.status !== 'COMPLETED' || ord.paymentStatus === 'REFUNDED') return false;

  const timeInfo = getOrderReturnTimeEligibility(ord);
  if (!timeInfo.isEligible) return false;

  const itemRet = getItemReturnState(item, ord, returnRequests);
  // Nếu sản phẩm đã thực hiện hoàn (dù thành công hay thất bại/từ chối hay đang chờ duyệt), KHÔNG ĐƯỢC HOÀN NỮA
  if (itemRet.status !== 'NONE') {
    return false;
  }

  return true;
};

export const getStatusBadge = (status: OrderStatus, order?: OrderDetail, returnRequests?: any[]) => {
  if (order?.status === 'RETURNING' || status === 'RETURNING') {
    return {
      label: 'Đang hoàn về kho',
      bg: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800',
      dot: 'bg-orange-500'
    };
  }
  if (order && checkIsReturnOrder(order, returnRequests)) {
    const ret = resolveOrderReturnState(order, returnRequests);
    if (ret.returnStatus === 'REJECTED') {
      return {
        label: 'Hoàn trả thất bại',
        bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800',
        dot: 'bg-rose-500'
      };
    }
    if (ret.returnStatus === 'APPROVED' || order.paymentStatus === 'REFUNDED' || order.paymentStatus === 'PARTIALLY_REFUNDED') {
      if (ret.isPartial) {
        return {
          label: 'Hoàn tất',
          bg: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
          dot: 'bg-indigo-500'
        };
      }
      return {
        label: 'Đã hoàn hàng / Hoàn tiền',
        bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
        dot: 'bg-emerald-500'
      };
    }
    if (ret.returnStatus === 'PENDING' || ret.returnStatus === 'INSPECTING') {
      return {
        label: ret.isPartial ? 'Đang xử lý đổi trả 1 phần' : 'Đang xử lý đổi trả',
        bg: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800',
        dot: 'bg-purple-500'
      };
    }
    return {
      label: 'Hoàn hàng / Trả hàng',
      bg: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800',
      dot: 'bg-purple-500'
    };
  }

  switch (status) {
    case 'PENDING':
      return {
        label: 'Đang xử lý',
        bg: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500'
      };
    case 'PENDING_PAYMENT':
      return {
        label: 'Chờ thanh toán',
        bg: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500'
      };
    case 'WAITING_CONFIRMATION':
      return {
        label: 'Chờ xác nhận',
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-500'
      };
    case 'CONFIRMED':
      return {
        label: 'Đã xác nhận',
        bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dot: 'bg-indigo-500'
      };
    case 'PREPARING':
      return {
        label: 'Đang chuẩn bị hàng',
        bg: 'bg-purple-50 text-purple-700 border-purple-200',
        dot: 'bg-purple-500'
      };
    case 'PICKED_UP':
      return {
        label: 'Đã lấy hàng',
        bg: 'bg-blue-50 text-blue-700 border-blue-200',
        dot: 'bg-blue-500'
      };
    case 'SHIPPING':
      return {
        label: 'Đang giao hàng',
        bg: 'bg-cyan-50 text-cyan-700 border-cyan-200',
        dot: 'bg-cyan-500'
      };
    case 'DELIVERED':
      return {
        label: 'Đã giao hàng',
        bg: 'bg-teal-50 text-teal-700 border-teal-200',
        dot: 'bg-teal-500'
      };

    case 'COMPLETED':
      return {
        label: 'Giao thành công',
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500'
      };
    case 'CANCELLED':
      return {
        label: 'Đã hủy',
        bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800',
        dot: 'bg-rose-500'
      };
    default:
      return {
        label: status,
        bg: 'bg-gray-50 text-gray-700 border-gray-200',
        dot: 'bg-gray-500'
      };
  }
};

const ORDER_STEPS: { key: OrderStatus; label: string; desc: string }[] = [
  { key: 'WAITING_CONFIRMATION', label: 'Chờ xác nhận', desc: 'Đã tạo đơn & giữ chỗ kho' },
  { key: 'CONFIRMED', label: 'Đã xác nhận', desc: 'Duyệt xuất soạn hàng' },
  { key: 'PREPARING', label: 'Đang chuẩn bị', desc: 'Kiểm đếm & đóng gói' },
  { key: 'SHIPPING', label: 'Đang giao hàng', desc: 'Đã xuất kho vật lý' },
  { key: 'COMPLETED', label: 'Hoàn tất', desc: 'Giao thành công & chốt DT' },
];

export const OrderTrackingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const urlCode = searchParams.get('code') || '';
  const isJustCreated = searchParams.get('created') === 'true';

  const [allOrders, setAllOrders] = useState<OrderDetail[]>([]);
  const [returnRequests, setReturnRequests] = useState<PortalReturnRequest[]>([]);
  const [orderFilterTab, setOrderFilterTab] = useState<'ALL' | 'WAITING_CONFIRMATION' | 'PREPARING' | 'SHIPPING' | 'COMPLETED' | 'RETURNS' | 'CANCELLED'>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'detail'>(urlCode? 'detail': 'list');

  const [searchCode, setSearchCode] = useState(urlCode);
  const [phoneFilter, setPhoneFilter] = useState('');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(8);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntentData | null>(null);
  const [paymentIntentError, setPaymentIntentError] = useState<string | null>(null);
  const [isLoadingPaymentIntent, setIsLoadingPaymentIntent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [phoneRequiredError, setPhoneRequiredError] = useState<string | null>(null);
  const [lastTrackedCode, setLastTrackedCode] = useState<string>(urlCode || '');

  // Modal hủy đơn
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Đổi ý không có nhu cầu mua nữa');
  const [cancelBankName, setCancelBankName] = useState('');
  const [cancelAccountNumber, setCancelAccountNumber] = useState('');
  const [cancelAccountHolder, setCancelAccountHolder] = useState('');

  // Modal yêu cầu Đổi trả trong 7 ngày
  interface ReturnItemSelection {
    variantId: number;
    productName: string;
    sku: string;
    unitPrice: number;
    maxQuantity: number;
    returnQuantity: number;
    selected: boolean;
    imageUrl?: string;
  }
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnItemSelections, setReturnItemSelections] = useState<ReturnItemSelection[]>([]);
  const [returnReason, setReturnReason] = useState('Lỗi phần cứng từ nhà sản xuất (yêu cầu đổi 1-1)');
  const [returnNote, setReturnNote] = useState('');
  const [returnBankName, setReturnBankName] = useState('');
  const [returnAccountNumber, setReturnAccountNumber] = useState('');
  const [returnAccountHolder, setReturnAccountHolder] = useState('');
  const [returnImages, setReturnImages] = useState<ReviewImageFile[]>([]);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  const handleOpenReturnModal = (targetItem?: OrderItemSnapshot, targetOrder?: OrderDetail) => {
    const curOrder = targetOrder || order;
    if (!curOrder) return;
    if (targetOrder && targetOrder !== order) {
      setOrder(targetOrder);
    }

    // Chỉ đưa vào danh sách chọn những sản phẩm chưa từng thực hiện hoàn trả (status === 'NONE')
    const availableItems = (curOrder.items || []).filter((item) => {
      const itemRet = getItemReturnState(item, curOrder, returnRequests);
      return itemRet.status === 'NONE';
    });

    if (availableItems.length === 0) {
      showToast('Tất cả sản phẩm trong đơn hàng này đều đã được xử lý đổi trả (thành công hoặc thất bại), không thể hoàn tiếp!', 'warning');
      return;
    }

    const items: ReturnItemSelection[] = availableItems.map((item) => {
      const isTarget = targetItem
        ? (item.orderItemId === targetItem.orderItemId || item.variantId === targetItem.variantId)
        : true;
      return {
        variantId: item.variantId || 0,
        productName: item.productNameSnapshot || (item as any).productName || 'Sản phẩm',
        sku: item.skuSnapshot || (item as any).sku || '',
        unitPrice: item.unitPrice || 0,
        maxQuantity: item.quantity || 1,
        returnQuantity: item.quantity || 1,
        selected: isTarget,
        imageUrl: item.imageUrl,
      };
    });
    setReturnItemSelections(items);
    setReturnImages([]);
    setShowReturnModal(true);
  };

  // Modal xem biểu mẫu số hóa
  const [viewFormModal, setViewFormModal] = useState<'ORDER' | 'CONFIRM' | 'EXPORT' | 'RETURN' | null>(null);

  const { user } = useAuthStore();
  const { showToast } = useToastStore();

  // Review modal state
  const [reviewedOrderItemIds, setReviewedOrderItemIds] = useState<number[]>([]);
  const [reviewModalItem, setReviewModalItem] = useState<{
    orderItemId: number;
    productId: number;
    productName: string;
    orderCode: string;
    customerName: string;
    customerPhone: string;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState<ReviewImageFile[]>([]);
  const [reviewMessage, setReviewMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const reviewCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (reviewCloseTimerRef.current !== null) {
        window.clearTimeout(reviewCloseTimerRef.current);
      }
    };
  }, []);

  const loadReviewedItems = async () => {
    try {
      const storedReviewed = localStorage.getItem('reviewed_order_item_ids');
      const storedIds: number[] = storedReviewed ? JSON.parse(storedReviewed).map(Number) : [];

      let serverIds: number[] = [];
      try {
        serverIds = await reviewService.getMyReviewedItemIds();
      } catch {
        // bỏ qua nếu lỗi mạng hoặc chưa đăng nhập
      }

      const combined = Array.from(new Set([...storedIds, ...serverIds]));
      setReviewedOrderItemIds(combined);
    } catch {
      setReviewedOrderItemIds([]);
    }
  };

  const isItemReviewed = (item: OrderItemSnapshot, ord?: OrderDetail | null): boolean => {
    if ((item as any)?.isReviewed) return true;
    const numId = Number(item.orderItemId);
    if (!isNaN(numId) && reviewedOrderItemIds.some((id) => Number(id) === numId)) {
      return true;
    }
    const orderCode = ord?.orderCode || order?.orderCode;
    if (orderCode) {
      try {
        if (localStorage.getItem(`reviewed_item_${orderCode}_${item.orderItemId}`) === 'true') return true;
      } catch {
        // ignore
      }
    }
    return false;
  };

  const loadAllOrders = async () => {
    const list = await orderService.getAllOrders();
    setAllOrders(list);
    return list;
  };

  const loadMyReturns = async () => {
    const isAuthenticated = Boolean(user?.userId || localStorage.getItem('access_token'));
    if (!isAuthenticated) {
      setReturnRequests([]);
      return [];
    }
    const list = await returnService.getMyReturns();
    setReturnRequests(list);
    return list;
  };

  const fetchOrder = async (code: string, phone?: string) => {
    setIsLoading(true);
    setNotFound(false);
    setPhoneRequiredError(null);
    setLastTrackedCode(code);
    try {
      const res = await orderService.trackOrder(code, phone);
      if (res) {
        setOrder(res);
        setViewMode('detail');
      } else {
        setOrder(null);
        setNotFound(true);
        setViewMode('detail');
      }
    } catch (err: unknown) {
      const statusErr = err as { status?: number; message?: string };
      setOrder(null);
      if (statusErr?.status === 403) {
        setNotFound(false);
        setPhoneRequiredError(
          statusErr.message || 'Vui lòng nhập số điện thoại (hoặc 4 số cuối) để xác thực tra cứu đơn hàng.'
        );
      } else {
        setNotFound(true);
      }
      setViewMode('detail');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllOrders();
    loadMyReturns();
    loadReviewedItems();
    if (urlCode) {
      fetchOrder(urlCode);
    } else {
      setViewMode('list');
    }
  }, [urlCode, user?.userId]);

  useStorefrontRevalidate({
    enabled: true,
    paused: Boolean(showCancelModal || showReturnModal || reviewModalItem || isSubmittingReturn),
    cooldownMs: 5000,
    onRevalidate: async () => {
      await Promise.all([loadAllOrders(), loadMyReturns()]);
      if (order?.orderCode) {
        try {
          const fresh = await orderService.trackOrder(order.orderCode, order.recipientPhone);
          if (fresh) {
            setOrder(fresh);
          }
        } catch {
          // Ignore background revalidation errors
        }
      }
    },
  });

  // Lắng nghe cập nhật tiến trình đơn hàng theo thời gian thực (tự động cập nhật không cần F5)
  useEffect(() => {
    let syncTimer: number | null = null;
    const handleOrderProgressSync = () => {
      if (syncTimer !== null) {
        window.clearTimeout(syncTimer);
      }
      syncTimer = window.setTimeout(() => {
        syncTimer = null;
        loadAllOrders();
        loadMyReturns();
        if (order?.orderCode) {
          orderService.trackOrder(order.orderCode, order.recipientPhone).then((res) => {
            if (res) setOrder(res);
          }).catch(() => {});
        }
      }, 300);
    };

    window.addEventListener('notification:updated', handleOrderProgressSync);
    window.addEventListener('storage', handleOrderProgressSync);
    return () => {
      if (syncTimer !== null) {
        window.clearTimeout(syncTimer);
      }
      window.removeEventListener('notification:updated', handleOrderProgressSync);
      window.removeEventListener('storage', handleOrderProgressSync);
    };
  }, [order?.orderCode, order?.recipientPhone]);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isNotifyingPayment, setIsNotifyingPayment] = useState(false);

  // Countdown timer cho QR chuyển khoản (theo remainingSeconds từ Server + đồng hồ đơn điệu performance.now)
  const [timeLeft, setTimeLeft] = useState<{ minutes: number; seconds: number; isExpired: boolean }>({
    minutes: 30,
    seconds: 0,
    isExpired: false,
  });
  const qrCountdownAnchorRef = useRef<{
    key: string;
    baseRemainingSeconds: number;
    capturedAtMonoMs: number;
  } | null>(null);
  const expiredSyncTriggeredRef = useRef<string | null>(null);

  // Tính toán đếm ngược thời gian hết hạn mã QR (miễn nhiễm với việc chỉnh giờ máy khách)
  useEffect(() => {
    if (!order || order.paymentStatus === 'PAID' || order.paymentStatus === 'CUSTOMER_NOTIFIED') return;
    const isTransfer =
      order.paymentMethod === 'BANK_TRANSFER' ||
      order.paymentMethod === 'SIMULATED_TRANSFER' ||
      order.status === 'PENDING_PAYMENT';
    if (!isTransfer || order.status !== 'PENDING_PAYMENT') return;

    const serverRemaining =
      typeof order.remainingSeconds === 'number'
        ? order.remainingSeconds
        : typeof paymentIntent?.remainingSeconds === 'number'
        ? paymentIntent.remainingSeconds
        : null;

    const anchorKey = `${order.orderCode}|${serverRemaining ?? 'fallback'}|${order.paymentDeadline || paymentIntent?.paymentDeadline || ''}`;
    if (!qrCountdownAnchorRef.current || qrCountdownAnchorRef.current.key !== anchorKey) {
      let initialSeconds = 0;
      if (serverRemaining !== null && !Number.isNaN(serverRemaining)) {
        initialSeconds = Math.max(0, Math.floor(serverRemaining));
      } else {
        const rawDeadline = order.paymentDeadline || paymentIntent?.paymentDeadline || paymentIntent?.expiresAt;
        let deadlineMs = 0;
        if (rawDeadline) {
          deadlineMs = new Date(rawDeadline).getTime();
        } else {
          const createdMs = order.createdAt ? new Date(order.createdAt).getTime() : Date.now();
          deadlineMs = createdMs + 30 * 60 * 1000;
        }
        const serverNowMs = paymentIntent?.serverTime ? new Date(paymentIntent.serverTime).getTime() : Date.now();
        initialSeconds = Math.max(0, Math.floor((deadlineMs - serverNowMs) / 1000));
      }

      qrCountdownAnchorRef.current = {
        key: anchorKey,
        baseRemainingSeconds: initialSeconds,
        capturedAtMonoMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      };
      if (initialSeconds > 0) {
        expiredSyncTriggeredRef.current = null;
      }
    }

    const calculateTime = () => {
      const anchor = qrCountdownAnchorRef.current;
      if (!anchor) return;
      const nowMono = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsedSec = Math.max(0, Math.floor((nowMono - anchor.capturedAtMonoMs) / 1000));
      const diffSec = Math.max(0, anchor.baseRemainingSeconds - elapsedSec);
      if (diffSec <= 0) {
        setTimeLeft({ minutes: 0, seconds: 0, isExpired: true });
      } else {
        setTimeLeft({
          minutes: Math.floor(diffSec / 60),
          seconds: diffSec % 60,
          isExpired: false,
        });
      }
    };

    calculateTime();
    const timer = setInterval(calculateTime, 1000);
    return () => clearInterval(timer);
  }, [
    order?.orderCode,
    order?.remainingSeconds,
    order?.paymentDeadline,
    order?.createdAt,
    order?.paymentStatus,
    order?.paymentMethod,
    order?.status,
    paymentIntent?.remainingSeconds,
    paymentIntent?.paymentDeadline,
    paymentIntent?.expiresAt,
    paymentIntent?.serverTime,
  ]);

  // Khi bộ đếm về 0, hỏi lại Server để xác nhận hết hạn theo giờ Server (tuyệt đối KHÔNG tự hủy từ client)
  useEffect(() => {
    if (
      timeLeft.isExpired &&
      order &&
      order.status === 'PENDING_PAYMENT' &&
      order.paymentStatus !== 'PAID' &&
      order.paymentStatus !== 'CUSTOMER_NOTIFIED' &&
      expiredSyncTriggeredRef.current !== order.orderCode
    ) {
      expiredSyncTriggeredRef.current = order.orderCode;
      fetchOrder(order.orderCode);
    }
  }, [timeLeft.isExpired, order?.orderCode, order?.status, order?.paymentStatus]);

  // Tự động đồng bộ khi Admin xác nhận thanh toán qua Polling API
  useEffect(() => {
    if (!order) return;

    // Định kỳ kiểm tra backend mỗi 3 giây khi tab đang mở nếu đơn hàng chuyển khoản chưa hoàn tất thanh toán
    let pollInterval: any = null;
    if (order.paymentStatus !== 'PAID' && (order.paymentMethod === 'BANK_TRANSFER' || order.paymentMethod === 'SIMULATED_TRANSFER' || order.status === 'PENDING_PAYMENT')) {
      pollInterval = setInterval(async () => {
        if (document.visibilityState !== 'visible') return;
        try {
          const fresh = await orderService.trackOrder(order.orderCode, order.recipientPhone);
          if (!fresh) return;
          if (fresh.paymentStatus === 'PAID') {
            setOrder(fresh);
            showToast('Đơn hàng đã được xác nhận thanh toán thành công!', 'success');
          } else if (fresh.status !== order.status || fresh.paymentStatus !== order.paymentStatus) {
            setOrder(fresh);
          }
        } catch (_) {}
      }, 3000);
    }

    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [order?.orderId, order?.orderCode, order?.paymentStatus, order?.status]);

  const handleCopyText = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    showToast(`Đã sao chép ${fieldName}!`, 'info');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const activeOrderIdRef = useRef<number | null>(null);
  activeOrderIdRef.current = order?.orderId ?? null;

  const loadPaymentIntent = async (targetOrder: OrderDetail) => {
    setIsLoadingPaymentIntent(true);
    setPaymentIntentError(null);
    try {
      const intent = await paymentService.createPaymentIntent({
        orderId: targetOrder.orderId,
        paymentMethod: 'BANK_TRANSFER',
      });
      if (activeOrderIdRef.current !== targetOrder.orderId) return;
      setPaymentIntent(intent);
    } catch (err: any) {
      if (activeOrderIdRef.current !== targetOrder.orderId) return;
      console.warn('[OrderTrackingPage] createPaymentIntent error', err);
      setPaymentIntent(null);
      setPaymentIntentError(
        err?.message || 'Không thể tải thông tin mã QR và tài khoản chuyển khoản từ máy chủ.'
      );
    } finally {
      if (activeOrderIdRef.current === targetOrder.orderId) {
        setIsLoadingPaymentIntent(false);
      }
    }
  };

  // API 10.1: POST /api/v1/payments/create-intent khi đơn chuyển khoản chưa thanh toán
  useEffect(() => {
    if (!order) {
      setPaymentIntent(null);
      setPaymentIntentError(null);
      setIsLoadingPaymentIntent(false);
      return;
    }

    setPaymentIntent((prev) => (prev && prev.orderId === order.orderId ? prev : null));

    const isTransfer = order.paymentMethod === 'BANK_TRANSFER' || order.paymentMethod === 'SIMULATED_TRANSFER';
    const isNotPaid =
      order.paymentStatus !== 'PAID' &&
      order.paymentStatus !== 'CUSTOMER_NOTIFIED' &&
      order.paymentStatus !== 'PENDING';
    if (isTransfer && order.status === 'PENDING_PAYMENT' && isNotPaid) {
      loadPaymentIntent(order);
    } else {
      setPaymentIntentError(null);
      setIsLoadingPaymentIntent(false);
    }
  }, [order?.orderId, order?.status, order?.paymentStatus, order?.paymentMethod]);

  const handleOpenReviewModal = (item: OrderItemSnapshot, ord: OrderDetail) => {
    setReviewModalItem({
      orderItemId: item.orderItemId,
      productId: item.productId,
      productName: item.productNameSnapshot,
      orderCode: ord.orderCode,
      customerName: user?.fullName || ord.recipientName || 'Khách hàng',
      customerPhone: user?.phone || ord.recipientPhone || ''
    });
    setReviewRating(5);
    setReviewComment('');
    setReviewImages([]);
    setReviewMessage(null);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewModalItem || !reviewComment.trim()) return;

    setReviewMessage(null);
    setIsSubmittingReview(true);
    const res = await productService.submitReview({
      orderItemId: reviewModalItem.orderItemId,
      productId: reviewModalItem.productId,
      productName: reviewModalItem.productName,
      userName: reviewModalItem.customerName,
      phone: reviewModalItem.customerPhone,
      rating: reviewRating,
      comment: reviewComment.trim(),
      imageFiles: reviewImages.map(img => img.file)
    });
    setIsSubmittingReview(false);

    if (res.success) {
      setReviewMessage({ text: res.message, type: 'success' });
      const newId = reviewModalItem.orderItemId;
      setReviewedOrderItemIds(prev => {
        const next = Array.from(new Set([...prev, Number(newId)]));
        try {
          localStorage.setItem('reviewed_order_item_ids', JSON.stringify(next));
          if (reviewModalItem.orderCode) {
            localStorage.setItem(`reviewed_item_${reviewModalItem.orderCode}_${newId}`, 'true');
          }
        } catch (e) {
          console.warn('Could not save reviewed_order_item_ids to localStorage', e);
        }
        return next;
      });
      showToast("Cảm ơn bạn đã gửi đánh giá sản phẩm thành công!", "success");
      if (reviewCloseTimerRef.current !== null) {
        window.clearTimeout(reviewCloseTimerRef.current);
      }
      reviewCloseTimerRef.current = window.setTimeout(() => {
        reviewCloseTimerRef.current = null;
        setReviewModalItem(null);
      }, 1200);
    } else {
      setReviewMessage({ text: res.message, type: 'error' });
    }
  };

  const handleSelectOrderFromList = (ord: OrderDetail) => {
    setOrder(ord);
    setSearchCode(ord.orderCode);
    setViewMode('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    orderService.getOrderByCode(ord.orderCode).then(full => {
      if (full) setOrder(full);
    }).catch(() => {});
  };

  const handleBackToList = () => {
    setViewMode('list');
    setOrder(null);
    setNotFound(false);
    setPhoneRequiredError(null);
    loadAllOrders();
    loadMyReturns();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = orderSearchQuery.trim();
    if (!query) return;

    // Tìm đơn khớp chính xác mã đơn (kể cả có dấu # hoặc không)
    const exactMatch = allOrders.find(
      o => o.orderCode.toLowerCase() === query.toLowerCase() ||
           o.orderCode.toLowerCase() === query.replace(/^#/, '').toLowerCase()
    );

    if (exactMatch) {
      handleSelectOrderFromList(exactMatch);
    } else {
      fetchOrder(query);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchCode.trim()) {
      fetchOrder(searchCode.trim(), phoneFilter.trim() || undefined);
    }
  };

  const handleConfirmCancel = async () => {
    if (!order) return;
    const isPaidQr =
      order.paymentStatus === 'PAID' || order.paymentStatus === 'CUSTOMER_NOTIFIED';
    const bankInfo =
      cancelBankName.trim() || cancelAccountNumber.trim() || cancelAccountHolder.trim()
        ? {
            bankName: cancelBankName.trim(),
            accountNumber: cancelAccountNumber.trim(),
            accountHolder: cancelAccountHolder.trim(),
          }
        : undefined;

    if (
      order.paymentStatus === 'PAID' &&
      (!bankInfo?.bankName || !bankInfo?.accountNumber || !bankInfo?.accountHolder)
    ) {
      showToast(
        'Đơn hàng đã thanh toán QR. Vui lòng nhập đầy đủ thông tin tài khoản ngân hàng để shop chuyển khoản hoàn tiền!',
        'warning'
      );
      return;
    }

    try {
      const success = await orderService.cancelOrder(
        order.orderCode,
        cancelReason,
        'Khách hàng',
        bankInfo
      );
      if (success) {
        showToast(
          isPaidQr
            ? 'Đã hủy đơn hàng & tạo yêu cầu hoàn tiền (Chờ hoàn tiền). Tồn kho đã được giải phóng.'
            : 'Hủy đơn hàng thành công! Số lượng sản phẩm đã được giải phóng và hoàn lại tồn kho bán lẻ.',
          'success'
        );
        setShowCancelModal(false);
        setCancelBankName('');
        setCancelAccountNumber('');
        setCancelAccountHolder('');
        fetchOrder(order.orderCode);
        loadAllOrders();
      } else {
        showToast(
          'Không thể hủy đơn hàng sau khi đã bàn giao vận chuyển (đã lấy hàng / đang giao / đã giao).',
          'warning'
        );
      }
    } catch (err: any) {
      showToast(
        err?.message ||
          'Không thể hủy đơn hàng sau khi đã bàn giao vận chuyển (đã lấy hàng / đang giao / đã giao).',
        'warning'
      );
    }
  };

  const handleConfirmReturn = async () => {
    if (!order || isSubmittingReturn) return;
    const isCodOrder = (order.paymentMethod || 'COD').toUpperCase() === 'COD';
    const bankInfo = (returnBankName.trim() || returnAccountNumber.trim() || returnAccountHolder.trim())
      ? {
          bankName: returnBankName.trim(),
          accountNumber: returnAccountNumber.trim(),
          accountHolder: returnAccountHolder.trim(),
        }
      : undefined;

    if (isCodOrder && (!bankInfo?.bankName || !bankInfo?.accountNumber || !bankInfo?.accountHolder)) {
      showToast('Vui lòng cung cấp đầy đủ thông tin tài khoản ngân hàng nhận tiền hoàn đối với đơn thanh toán COD!', 'warning');
      return;
    }

    const selectedItems = returnItemSelections.filter((it) => it.selected && it.returnQuantity > 0);
    if (selectedItems.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 sản phẩm bạn muốn hoàn trả!', 'warning');
      return;
    }

    if (returnImages.length === 0) {
      showToast('Vui lòng tải lên ít nhất 1 ảnh chứng minh tình trạng sản phẩm!', 'warning');
      return;
    }

    const totalRefundEst = selectedItems.reduce((sum, it) => sum + it.unitPrice * it.returnQuantity, 0);
    const totalOrderItemsCount = (order.items || []).reduce((sum, it) => sum + (it.quantity || 1), 0);
    const totalSelectedCount = selectedItems.reduce((sum, it) => sum + it.returnQuantity, 0);
    const isPartial = totalSelectedCount < totalOrderItemsCount;

    const itemDetails = selectedItems.map((it) => `${it.productName} (x${it.returnQuantity})`).join(', ');
    const prefix = isPartial
      ? `[Yêu cầu hoàn trả một phần: ${itemDetails} - Tiền hoàn ước tính ${formatVND(totalRefundEst)}]`
      : `[Yêu cầu hoàn trả toàn bộ: ${itemDetails} - Tiền hoàn ước tính ${formatVND(totalRefundEst)}]`;

    const reasonText = `${prefix} - Lý do: ${returnReason}${returnNote ? ` (${returnNote})` : ''}`;

    setIsSubmittingReturn(true);
    try {
      const { urls, uploadIds } = await returnService.uploadReturnEvidenceImages(
        returnImages.map((img) => img.file)
      );
      const res = await orderService.requestReturn(
        order.orderId,
        reasonText,
        bankInfo,
        selectedItems.map((it) => ({
          variantId: it.variantId,
          productName: it.productName,
          sku: it.sku,
          quantity: it.returnQuantity,
          unitPrice: it.unitPrice,
        })),
        urls,
        uploadIds
      );
      if (res.success) {
        showToast(res.message, 'success');
        setShowReturnModal(false);
        setReturnImages([]);
        setReturnNote('');
        setReturnBankName('');
        setReturnAccountNumber('');
        setReturnAccountHolder('');
        await Promise.all([fetchOrder(order.orderCode), loadMyReturns(), loadAllOrders()]);
      } else {
        showToast(res.message, 'warning');
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải ảnh hoặc gửi yêu cầu đổi trả lúc này. Vui lòng thử lại.', 'error');
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  // Xác định bước hiện tại trong tiến trình
  const getStepIndex = (status: OrderStatus): number => {
    switch (status) {
      case 'PENDING':
      case 'PENDING_PAYMENT':
      case 'WAITING_CONFIRMATION': return 0;
      case 'CONFIRMED': return 1;
      case 'PREPARING': return 2;
      case 'PICKED_UP':
      case 'SHIPPING': return 3;
      case 'DELIVERED':
      case 'COMPLETED': return 4;
      case 'CANCELLED': return -1;
      case 'RETURNING': return -2;
      default: return 0;
    }
  };

  const currentStepIdx = order? getStepIndex(order.status): 0;
  const isCancellable =
    order &&
    (order.status === 'PENDING' ||
      order.status === 'PENDING_PAYMENT' ||
      order.status === 'WAITING_CONFIRMATION' ||
      order.status === 'CONFIRMED' ||
      order.status === 'PREPARING');
  const currentReturnState = order ? resolveOrderReturnState(order, returnRequests) : undefined;
  const hasBlockingReturn = currentReturnState?.returnStatus && currentReturnState.returnStatus !== 'REJECTED';
  const isReturnEligible = order && order.status === 'COMPLETED' && order.paymentStatus !== 'REFUNDED' && !hasBlockingReturn;

  const isReturnOrder = (ord: OrderDetail) => checkIsReturnOrder(ord, returnRequests);

  const waitingCount = allOrders.filter(
    o =>
      (o.status === 'PENDING' ||
        o.status === 'WAITING_CONFIRMATION' ||
        o.status === 'PENDING_PAYMENT') &&
      !isReturnOrder(o)
  ).length;
  const preparingCount = allOrders.filter(o => (o.status === 'CONFIRMED' || o.status === 'PREPARING') &&!isReturnOrder(o)).length;
  const shippingCount = allOrders.filter(o => (o.status === 'PICKED_UP' || o.status === 'SHIPPING') &&!isReturnOrder(o)).length;
  const completedCount = allOrders.filter(o => (o.status === 'DELIVERED' || o.status === 'COMPLETED') &&!isReturnOrder(o)).length;
  const returnsCount = allOrders.filter(o => isReturnOrder(o)).length;
  const cancelledCount = allOrders.filter(o => o.status === 'CANCELLED' &&!isReturnOrder(o)).length;
  const totalCount = allOrders.length;

  const FILTER_TABS: { key: 'ALL' | 'WAITING_CONFIRMATION' | 'PREPARING' | 'SHIPPING' | 'COMPLETED' | 'RETURNS' | 'CANCELLED'; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: totalCount },
    { key: 'WAITING_CONFIRMATION', label: 'Chờ xác nhận', count: waitingCount },
    { key: 'PREPARING', label: 'Chờ lấy hàng', count: preparingCount },
    { key: 'SHIPPING', label: 'Chờ giao hàng', count: shippingCount },
    { key: 'COMPLETED', label: 'Đã giao', count: completedCount },
    { key: 'RETURNS', label: 'Trả hàng', count: returnsCount },
    { key: 'CANCELLED', label: 'Đã hủy', count: cancelledCount },
  ];

  const filteredOrders = allOrders.filter(ord => {
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.trim().toLowerCase();
      const codeMatch = ord.orderCode.toLowerCase().includes(q) || `#${ord.orderCode.toLowerCase()}`.includes(q);
      const phoneMatch = ord.recipientPhone.toLowerCase().includes(q);
      const nameMatch = ord.recipientName.toLowerCase().includes(q);
      const itemMatch = ord.items.some(it => it.productNameSnapshot.toLowerCase().includes(q));
      if (!codeMatch && !phoneMatch && !nameMatch && !itemMatch) {
        return false;
      }
    }

    const isRet = isReturnOrder(ord);
    if (orderFilterTab === 'WAITING_CONFIRMATION') {
      return (
        (ord.status === 'PENDING' ||
          ord.status === 'WAITING_CONFIRMATION' ||
          ord.status === 'PENDING_PAYMENT') &&
        !isRet
      );
    }
    if (orderFilterTab === 'PREPARING') {
      return (ord.status === 'CONFIRMED' || ord.status === 'PREPARING') &&!isRet;
    }
    if (orderFilterTab === 'SHIPPING') {
      return (ord.status === 'PICKED_UP' || ord.status === 'SHIPPING') &&!isRet;
    }
    if (orderFilterTab === 'COMPLETED') {
      return (ord.status === 'DELIVERED' || ord.status === 'COMPLETED') &&!isRet;
    }
    if (orderFilterTab === 'RETURNS') {
      return isRet;
    }
    if (orderFilterTab === 'CANCELLED') {
      return ord.status === 'CANCELLED' &&!isRet;
    }
    return true;
  });

  useEffect(() => {
    setVisibleCount(8);
  }, [orderFilterTab, orderSearchQuery]);

  const displayedOrders = filteredOrders.slice(0, visibleCount);

  const tabsRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    if (tabsRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = tabsRef.current;
      setCanScrollLeft(scrollLeft > 4);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
    }
  };

  useEffect(() => {
    checkScroll();
    const handleResize = () => checkScroll();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [allOrders, viewMode]);

  const scrollTabs = (dir: 'left' | 'right') => {
    if (tabsRef.current) {
      const amount = dir === 'left'? -220: 220;
      tabsRef.current.scrollBy({ left: amount, behavior: 'smooth' });
      setTimeout(checkScroll, 320);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Thông báo vừa tạo đơn */}
      {isJustCreated && (
        <div className="p-4 bg-surface-soft border border-success/30 rounded-xl text-xs text-charcoal flex items-start gap-3">
          <CheckCircle size={20} className="text-success flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm text-ink-deep">Đặt hàng thành công!</h4>
            <p className="mt-0.5 text-steel leading-relaxed">
              Đơn hàng của bạn đã được ghi nhận.
            </p>
          </div>
        </div>
      )}

      {/* 2. Kết quả Tra cứu */}
      {isLoading? (
        <div className="py-16 text-center text-steel text-xs bg-canvas rounded-xxl border border-hairline-soft">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="font-semibold text-charcoal">Đang truy xuất thông tin đơn hàng...</p>
        </div>
      ): phoneRequiredError ? (
        <div className="py-10 text-center text-steel text-xs bg-canvas rounded-xxl border border-hairline-soft p-6 space-y-4 max-w-md mx-auto">
          <AlertCircle size={28} className="text-attention mx-auto" />
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-ink-deep">Yêu cầu xác thực số điện thoại</h4>
            <p className="text-steel">{phoneRequiredError}</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetCode = (lastTrackedCode || searchCode || urlCode).trim();
              if (targetCode && phoneFilter.trim()) {
                fetchOrder(targetCode, phoneFilter.trim());
              }
            }}
            className="space-y-3"
          >
            <input
              type="text"
              value={phoneFilter}
              onChange={(e) => setPhoneFilter(e.target.value)}
              placeholder="Nhập SĐT hoặc 4 số cuối SĐT nhận hàng..."
              className="w-full px-4 py-2.5 rounded-xl border border-hairline-soft bg-surface-soft text-ink-deep text-xs focus:outline-none focus:border-primary"
            />
            <div className="flex items-center justify-center gap-2">
              <button
                type="submit"
                disabled={!phoneFilter.trim()}
                className="btn-marketing px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
              >
                <span>Xác thực &amp; Tra cứu</span>
              </button>
              <button
                type="button"
                onClick={handleBackToList}
                className="px-4 py-2.5 rounded-full text-xs font-semibold border border-hairline-soft text-charcoal hover:bg-surface-soft cursor-pointer"
              >
                Quay lại
              </button>
            </div>
          </form>
        </div>
      ): notFound? (
        <div className="py-12 text-center text-steel text-xs bg-canvas rounded-xxl border border-hairline-soft p-6 space-y-3">
          <AlertCircle size={28} className="text-attention mx-auto" />
          <h4 className="font-bold text-sm text-ink-deep">Không tìm thấy đơn hàng</h4>
          <p className="text-steel">Vui lòng kiểm tra lại mã đơn hàng hoặc số điện thoại.</p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleBackToList}
              className="btn-marketing px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Xem danh sách đơn hàng</span>
            </button>
          </div>
        </div>
      ): viewMode === 'detail' && order? (
        <div className="space-y-6">
          
          {/* Nút quay lại danh sách đơn hàng */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBackToList}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-deep hover:text-primary bg-surface-soft hover:bg-hairline-soft/80 px-4 py-2 rounded-full border border-hairline-soft transition-all cursor-pointer shadow-xs self-start"
              >
                <ArrowLeft size={14} />
                <span>Quay lại danh sách đơn hàng</span>
              </button>
            </div>

            <span className="text-xs text-steel">
              Đang xem tiến trình mã đơn: <strong className="font-mono text-ink-deep">#{order.orderCode}</strong>
            </span>
          </div>

          {/* Card Thông tin chung */}
          <div className="bg-canvas border border-hairline-soft rounded-xxl p-6 sm:p-8 shadow-sticky space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline-soft">
              <div>
                <span className="text-[11px] text-steel block">Mã đơn hàng:</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-lg font-bold text-ink-deep">#{order.orderCode}</span>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(order.status, order, returnRequests).bg}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${getStatusBadge(order.status, order, returnRequests).dot}`} />
                    <span>{getStatusBadge(order.status, order, returnRequests).label}</span>
                  </span>
                </div>
                <span className="text-xs text-steel">Ngày tạo: {order.createdAt.split('T')[0]}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Nút xem biểu mẫu Đơn hàng */}
                <button
                  type="button"
                  onClick={() => setViewFormModal('ORDER')}
                  className="btn-secondary px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5"
                  title="Xem bản in Đơn đặt hàng"
                >
                  <FileText size={13} className="text-primary" />
                  <span>Xem Đơn đặt hàng</span>
                </button>

                {/* Nút xem phiếu xuất kho nếu đã xuất kho */}
                {(order.status === 'SHIPPING' || order.status === 'DELIVERED' || order.status === 'COMPLETED') && (
                  <button
                    type="button"
                    onClick={() => setViewFormModal('EXPORT')}
                    className="btn-secondary px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5"
                    title="Xem Phiếu xuất kho"
                  >
                    <FileText size={13} className="text-primary" />
                    <span>Xem Phiếu xuất kho</span>
                  </button>
                )}



                {isCancellable && (
                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="px-3.5 py-1.5 rounded-full border border-critical/30 text-critical hover:bg-critical/10 text-xs font-bold transition-colors"
                  >
                    Hủy đơn hàng
                  </button>
                )}

                <Link
                  to="/"
                  className="btn-marketing px-4 py-1.5 rounded-full text-xs font-bold"
                >
                  Mua thêm
                </Link>
              </div>
            </div>

            {/* Trạng thái đơn hàng */}
            {order.status === 'RETURNING'? (
              <div className="p-5 bg-orange-50/90 dark:bg-orange-950/40 border-2 border-orange-300 dark:border-orange-800 rounded-2xl text-xs text-orange-950 dark:text-orange-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs animate-in fade-in duration-200">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-orange-100 dark:bg-orange-900/50 border border-orange-200 dark:border-orange-700 text-orange-600 dark:text-orange-400 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                    <RotateCcw size={22} className="text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-black text-orange-900 dark:text-orange-200 uppercase tracking-tight">Giao hàng không thành công</strong>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-200 dark:bg-orange-900/60 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-700">
                        ĐANG HOÀN VỀ KHO
                      </span>
                    </div>
                    <p className="text-xs text-orange-800 dark:text-orange-300 leading-relaxed">
                      Lý do: <span className="font-semibold text-orange-950 dark:text-orange-100">{order.cancelReason || 'Không liên hệ được người nhận'}</span>.
                      <span className="block text-slate-700 dark:text-slate-300 mt-1">Kiện hàng đang được bưu tá chuyển hoàn về kho NextGen. Bộ phận CSKH sẽ hỗ trợ bạn nếu bạn cần đặt lại hoặc nhận hỗ trợ.</span>
                    </p>
                  </div>
                </div>
              </div>
            ): checkIsReturnOrder(order, returnRequests)? (
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl text-xs text-purple-900 dark:text-purple-200 flex items-start gap-2.5">
                <RotateCcw size={18} className="text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-purple-950 dark:text-purple-200 font-bold">Trạng thái: Trả hàng / Hoàn hàng </strong>
                  <p className="text-[11px] text-purple-800 dark:text-purple-300 mt-0.5 leading-relaxed">
                    {order.cancelReason || 'Đơn hàng đã được bưu cục hoàn trả về kho bán lẻ hoặc đang có yêu cầu đổi trả bảo hành theo chính sách NextGen Smart Tech.'}
                  </p>
                </div>
              </div>
            ): order.status === 'CANCELLED'? (
              <div className="p-5 bg-rose-50/90 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-900/60 rounded-2xl text-xs text-rose-950 dark:text-rose-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs animate-in fade-in duration-200">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-rose-100 dark:bg-rose-900/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                    <XCircle size={24} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-black text-rose-900 dark:text-rose-200 uppercase tracking-tight">Đơn hàng này đã bị hủy</strong>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-200 dark:bg-rose-900/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                        ĐÃ HỦY & NHẢ TỒN KHO
                      </span>
                    </div>
                    <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                      Lý do: <span className="font-semibold text-rose-950 dark:text-rose-100">{order.cancelReason || 'Hết hạn thời gian thanh toán qua mã QR (30 phút)'}</span>.
                      <strong className="block text-emerald-800 dark:text-emerald-400 font-extrabold mt-1">✓ Toàn bộ số lượng sản phẩm giữ chỗ đã được giải phóng và hoàn trả lại tồn kho khả dụng.</strong>
                    </p>
                    {order.paymentStatus === 'REFUND_PENDING' && (
                      <div className="mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <Clock size={13} /> Trạng thái hoàn tiền: ĐANG CHỜ HOÀN TIỀN ({formatVND(order.totalAmount)})
                        </div>
                        <p>Yêu cầu hoàn tiền đã được ghi nhận riêng biệt. Kế toán sẽ đối soát và chuyển khoản hoàn lại cho bạn.</p>
                        {(order.refundBankName || order.refundAccountNumber) && (
                          <div className="font-mono text-[10px] pt-0.5">
                            TK nhận hoàn: <strong>{order.refundBankName}</strong> - <strong>{order.refundAccountNumber}</strong> ({order.refundAccountHolder})
                          </div>
                        )}
                      </div>
                    )}
                    {order.paymentStatus === 'REFUNDED' && (
                      <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[11px] space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 size={13} /> Trạng thái hoàn tiền: ĐÃ HOÀN TIỀN THÀNH CÔNG ({formatVND(order.totalAmount)})
                        </div>
                        {order.refundTransactionRef && (
                          <div className="font-mono text-[10px]">
                            Mã GD hoàn: <strong>{order.refundTransactionRef}</strong>
                            {order.refundedAt ? ` • ${new Date(order.refundedAt).toLocaleString('vi-VN')}` : ''}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ): (() => {
              const isShipping = order.status === 'SHIPPING';

              return (
              <div className="py-2 overflow-x-auto">
                <div className="grid grid-cols-5 gap-2 text-center relative min-w-[460px] sm:min-w-0 py-3 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="block absolute top-7 left-[10%] right-[10%] h-0.5 bg-hairline-soft rounded-full overflow-hidden z-0"
                  >
                    <div
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, currentStepIdx / Math.max(1, ORDER_STEPS.length - 1)))})`,
                      }}
                      className="h-full w-full bg-primary origin-left transition-transform duration-500 ease-out"
                    />
                  </div>
                  {isShipping && (
                    <>
                      <div
                        aria-hidden="true"
                        className="block absolute top-7 left-[70%] right-[10%] h-1 -translate-y-[1px] rounded-full overflow-hidden z-[1] pointer-events-none"
                      >
                        <div className="ng-shipping-progress h-full w-full bg-gradient-to-r from-primary via-cyan-500 to-emerald-500 rounded-full" />
                      </div>
                      <div
                        aria-hidden="true"
                        className="absolute top-7 -translate-y-1/2 left-[70%] right-[10%] h-6 pointer-events-none z-[5]"
                      >
                        <div className="ng-shipping-truck absolute inset-0">
                          <div className="absolute top-0 left-0 -ml-3 flex items-center justify-center w-6 h-6 rounded-full bg-canvas text-primary border border-primary/40 shadow-xs">
                            <Truck className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                  {ORDER_STEPS.map((step, idx) => {
                    const isDone = idx < currentStepIdx;
                    const isCurrent = idx === currentStepIdx;

                    return (
                      <div key={step.key} className="flex flex-col items-center relative z-10">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-2 transition-all ${
                          isDone? 'bg-ink-deep text-canvas shadow-xs': isCurrent? 'ng-pulse-ring bg-primary text-canvas ring-4 ring-primary/20 shadow-xs': 'bg-surface-soft text-steel'
                        }`}>
                          {isDone ? (
                            '✓'
                          ) : isCurrent && step.key === 'WAITING_CONFIRMATION' ? (
                            <span className="relative inline-flex items-center justify-center w-6 h-6" aria-hidden="true">
                              <span className="absolute inset-0 rounded-full border-2 border-canvas/25 border-t-canvas animate-spin" />
                              <FileText className="w-3 h-3" />
                            </span>
                          ) : isCurrent && step.key === 'PREPARING' ? (
                            <svg
                              viewBox="0 0 24 24"
                              className="w-[18px] h-[18px] ng-box-bounce"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 10h14v8.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5V10z" />
                              <path d="M12 10v3.5" />
                              <path d="M5 10h6.5" className="ng-box-flap-left" />
                              <path d="M19 10h-6.5" className="ng-box-flap-right" />
                            </svg>
                          ) : (
                            idx + 1
                          )}
                        </div>
                        <strong className={`text-[11px] block leading-tight ${
                          isCurrent? 'text-primary font-bold': isDone? 'text-ink-deep': 'text-steel'
                        }`}>
                          {step.label}
                        </strong>
                        <span className="text-[10px] text-steel hidden sm:block mt-0.5">
                          {step.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              );
            })()}

            {/* Thông báo đã thanh toán thành công */}
            {(order.paymentStatus === 'PAID' || (order.status === 'COMPLETED' && order.paymentStatus !== 'REFUNDED')) && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 text-emerald-950">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9.5" className="opacity-30" />
                      <path d="M7.5 12.5l3 3 6-6.5" className="ng-check-draw" />
                    </svg>
                  </div>
                  <div className="space-y-1 text-center sm:text-left flex-1">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">
                        Thanh toán thành công
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Đã thanh toán
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      NextGen đã xác nhận nhận đủ số tiền <strong className="font-mono text-emerald-700 font-bold">{formatVND(order.totalAmount)}</strong> qua hình thức {order.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng' : 'Chuyển khoản ngân hàng qua mã QR'}. Đơn hàng đang được chuyển sang bộ phận kho để chuẩn bị đóng gói và vận chuyển.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* QR Payment Box (Chỉ hiển thị khi đơn đang Chờ thanh toán, Chưa thanh toán và là Chuyển khoản) */}
            {order.status === 'PENDING_PAYMENT' && order.paymentStatus !== 'PAID' && (order.paymentMethod === 'BANK_TRANSFER' || order.paymentMethod === 'SIMULATED_TRANSFER') && (() => {
              const isAlreadyNotified = order.paymentStatus === 'PENDING' || order.paymentStatus === 'CUSTOMER_NOTIFIED';

              if (!paymentIntent && isAlreadyNotified) {
                return (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-center font-bold text-xs flex items-center justify-center gap-2">
                    <CheckCircle size={15} className="text-emerald-600" />
                    <span>Quý khách đã gửi xác nhận chuyển khoản! Đang chờ nhân viên đối soát sao kê.</span>
                  </div>
                );
              }

              if (isLoadingPaymentIntent && !paymentIntent) {
                return (
                  <div className="bg-surface-soft border border-primary/25 rounded-xl p-6 text-center text-xs space-y-2">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="font-semibold text-charcoal">Đang tải thông tin mã QR và tài khoản chuyển khoản...</p>
                  </div>
                );
              }

              if (!paymentIntent || !paymentIntent.bankName || !paymentIntent.bankAccountNumber || !paymentIntent.bankAccountName) {
                return (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-5 text-xs text-rose-800 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle size={18} className="text-rose-600 flex-shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h4 className="font-bold text-rose-900 text-sm">
                          Không thể tải thông tin thanh toán chuyển khoản
                        </h4>
                        <p className="text-rose-700 leading-relaxed">
                          {paymentIntentError || 'Thông tin tài khoản ngân hàng hoặc mã QR hiện chưa sẵn sàng từ máy chủ. Vui lòng thử tải lại.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadPaymentIntent(order)}
                      disabled={isLoadingPaymentIntent}
                      className="px-4 py-2 bg-primary hover:bg-primary-deep text-white rounded-full text-xs font-bold shadow-xs transition disabled:opacity-50"
                    >
                      {isLoadingPaymentIntent ? 'Đang tải lại...' : 'Thử tải lại mã QR'}
                    </button>
                  </div>
                );
              }

              const bankName = paymentIntent.bankName;
              const bankAccountNo = paymentIntent.bankAccountNumber;
              const bankAccountName = paymentIntent.bankAccountName;
              const amountToPay = paymentIntent.amount || order.totalAmount;
              const transferContent = paymentIntent.transferContent || order.orderCode;
              const qrPayload =
                paymentIntent.qrContent ||
                `BANK|${bankName || ''}|${bankAccountNo || ''}|${transferContent}|${amountToPay}`;

              return (
                <div className="bg-surface-soft border border-primary/25 rounded-xl p-5 text-xs space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-hairline-soft">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold">
                        <QrCode size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">
                          Thanh toán chuyển khoản ngân hàng
                        </h4>
                        <span className="text-[11px] text-slate-500">
                          Sao chép mã chuyển khoản hoặc chuyển khoản chính xác theo thông tin bên dưới
                        </span>
                      </div>
                    </div>
                    {timeLeft.isExpired ? (
                      <span className="font-mono text-xs font-semibold text-rose-700 bg-rose-100 px-3 py-1 rounded-md border border-rose-300 flex items-center gap-1.5">
                        <AlertCircle size={13} /> Mã QR đã hết hạn
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-semibold text-amber-900 bg-amber-100 px-3 py-1 rounded-md border border-amber-300 flex items-center gap-1.5">
                        <Clock size={13} className="text-amber-700" /> 
                        Thời gian còn lại: <strong className="font-mono text-rose-600 font-bold text-sm">{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}</strong>
                      </span>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    {/* Cột Trái: Hộp thông tin QR / VietQR nội bộ an toàn */}
                    <div className="sm:col-span-5 bg-white p-4 rounded-xl border border-hairline-soft text-center flex flex-col items-center">
                      <div className="w-full p-3.5 bg-slate-50 rounded-xl border border-slate-200 relative overflow-hidden">
                        <div className={`space-y-2.5 transition-opacity ${timeLeft.isExpired ? 'opacity-25 pointer-events-none' : ''}`}>
                          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                            <QrCode size={26} />
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              Mã định danh chuyển khoản
                            </span>
                            <strong className="text-xs font-bold text-slate-900 block mt-0.5">
                              {bankName} • {bankAccountNo}
                            </strong>
                          </div>
                          <div className="p-2 bg-white rounded-lg border border-slate-200 font-mono text-[10px] text-slate-700 break-all select-all max-h-20 overflow-y-auto">
                            {qrPayload}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyText(qrPayload, 'Mã QR chuyển khoản')}
                            className="w-full py-1.5 px-3 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                          >
                            {copiedField === 'Mã QR chuyển khoản' ? (
                              <>
                                <Check size={12} className="text-emerald-600" />
                                <span>Đã chép mã chuyển khoản</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Sao chép chuỗi QR / VietQR</span>
                              </>
                            )}
                          </button>
                        </div>
                        {timeLeft.isExpired && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center bg-white/85 rounded-xl">
                            <AlertCircle size={26} className="text-rose-600 mb-1" />
                            <span className="text-[11px] font-bold text-rose-700 leading-tight">Mã QR đã hết hạn theo giờ hệ thống</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (order) {
                                  fetchOrder(order.orderCode);
                                }
                              }}
                              className="mt-2 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold shadow-xs transition"
                            >
                              Kiểm tra trạng thái đơn
                            </button>
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-blue-700 block mt-2">
                        Nhập đúng số tài khoản, số tiền &amp; nội dung CK ở bên phải
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Bảo mật thông tin tài khoản trực tiếp trên trình duyệt
                      </span>
                    </div>

                    {/* Cột Phải: Chi tiết tài khoản nhận & Nút xác nhận */}
                    <div className="sm:col-span-7 space-y-2.5 text-slate-700">
                      <div className="p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Ngân hàng thụ hưởng:</span>
                          <strong className="text-slate-900 font-bold text-xs">{bankName}</strong>
                        </div>
                      </div>

                      <div className="p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Số tài khoản:</span>
                          <strong className="font-mono text-sm text-blue-700 font-bold tracking-wider">{bankAccountNo}</strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(bankAccountNo, 'Số tài khoản')}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold flex items-center gap-1 transition"
                        >
                          {copiedField === 'Số tài khoản' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{copiedField === 'Số tài khoản' ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                      </div>

                      <div className="p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Chủ tài khoản:</span>
                          <strong className="text-slate-900 font-bold text-xs">{bankAccountName}</strong>
                        </div>
                      </div>

                      <div className="p-2 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Số tiền cần thanh toán:</span>
                          <strong className="text-emerald-700 font-bold text-sm font-mono">{formatVND(amountToPay)}</strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(String(amountToPay), 'Số tiền')}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold flex items-center gap-1 transition"
                        >
                          {copiedField === 'Số tiền' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{copiedField === 'Số tiền' ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                      </div>

                      <div className="p-2 bg-amber-50 rounded-lg border border-amber-200 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-amber-700 block font-semibold">Nội dung chuyển khoản (bắt buộc):</span>
                          <strong className="font-mono text-slate-900 font-extrabold text-xs">{transferContent}</strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(transferContent, 'Nội dung CK')}
                          className="px-2 py-1 bg-white hover:bg-amber-100 text-amber-900 rounded text-[11px] font-bold border border-amber-300 flex items-center gap-1 transition"
                        >
                          {copiedField === 'Nội dung CK' ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{copiedField === 'Nội dung CK' ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                      </div>

                      {isAlreadyNotified ? (
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-center font-bold text-xs flex items-center justify-center gap-2">
                          <CheckCircle size={15} className="text-emerald-600" />
                          <span>Quý khách đã gửi xác nhận chuyển khoản! Đang chờ nhân viên đối soát sao kê.</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isNotifyingPayment}
                          onClick={async () => {
                            setIsNotifyingPayment(true);
                            try {
                              const res = await orderService.customerNotifyPayment(
                                order.orderId,
                                'Khách hàng xác nhận đã chuyển khoản thành công'
                              );
                              await fetchOrder(order.orderCode);
                              if (!res || res.success === false) {
                                showToast(
                                  res?.message || 'Không thể gửi xác nhận chuyển khoản lúc này.',
                                  'error'
                                );
                                return;
                              }
                              showToast(
                                'Đã gửi thông báo xác nhận chuyển khoản! Nhân viên sẽ đối soát và kích hoạt đơn.',
                                'success'
                              );
                            } catch (err: any) {
                              showToast(err?.message || 'Lỗi khi gửi thông báo', 'error');
                            } finally {
                              setIsNotifyingPayment(false);
                            }
                          }}
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <CheckCircle size={16} />
                          <span>{isNotifyingPayment ? 'Đang gửi thông báo...' : 'Tôi đã chuyển khoản thành công'}</span>
                        </button>
                      )}

                      {/* Nút Giả lập thanh toán Backend (chỉ hiển thị ở DEV khi server/env bật demo) */}
                      {import.meta.env.DEV && paymentIntent?.paymentId && (paymentIntent.demoEnabled === true || import.meta.env.VITE_ENABLE_PAYMENT_DEMO === 'true') && (
                        <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isNotifyingPayment}
                            onClick={async () => {
                              setIsNotifyingPayment(true);
                              try {
                                await paymentService.simulateSuccess(paymentIntent.paymentId);
                                await fetchOrder(order.orderCode);
                                showToast('Xác nhận thanh toán thành công! Đơn hàng đang được chuyển sang bước xử lý.', 'success');
                              } catch (err: any) {
                                showToast(err.message || 'Lỗi xác nhận thanh toán', 'error');
                              } finally {
                                setIsNotifyingPayment(false);
                              }
                            }}
                            className="flex-1 py-1.5 bg-primary hover:bg-primary-deep text-white rounded-lg text-[11px] font-semibold transition"
                          >
                            Xác nhận đã chuyển khoản thành công
                          </button>
                          <button
                            type="button"
                            disabled={isNotifyingPayment}
                            onClick={async () => {
                              setIsNotifyingPayment(true);
                              try {
                                await paymentService.simulateFailure(paymentIntent.paymentId, 'Khách hàng hủy thanh toán chuyển khoản');
                                await fetchOrder(order.orderCode);
                                showToast('Đã ghi nhận hủy giao dịch thanh toán.', 'info');
                              } catch (err: any) {
                                showToast(err.message || 'Lỗi hủy giao dịch thanh toán', 'error');
                              } finally {
                                setIsNotifyingPayment(false);
                              }
                            }}
                            className="py-1.5 px-3 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-lg text-[11px] font-semibold transition"
                          >
                            Báo thanh toán thất bại
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Kết quả xử lý Đổi trả / Hoàn tiền nếu có */}
            {currentReturnState?.returnStatus && (
              <div className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${
                currentReturnState.returnStatus === 'REJECTED'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : currentReturnState.returnStatus === 'APPROVED' || order.paymentStatus === 'REFUNDED'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-purple-50 border-purple-200 text-purple-800'
              }`}>
                <RotateCcw size={18} className="flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">
                    {currentReturnState.returnStatus === 'REJECTED'
                      ? `Yêu cầu đổi trả thất bại / Đã bị từ chối${currentReturnState.returnId ? ` (RMA-#${currentReturnState.returnId})` : ''}`
                      : currentReturnState.returnStatus === 'APPROVED' || order.paymentStatus === 'REFUNDED'
                        ? `Yêu cầu đổi trả đã được chấp thuận & hoàn tiền${currentReturnState.refundAmount ? ` (${formatVND(currentReturnState.refundAmount)})` : ''}`
                        : currentReturnState.returnStatus === 'INSPECTING'
                          ? 'Kỹ thuật viên đang thẩm định yêu cầu đổi trả của bạn'
                          : 'Yêu cầu đổi trả đang chờ tiếp nhận xử lý'}
                  </div>
                  {currentReturnState.returnStatus === 'REJECTED' && currentReturnState.rejectReason && (
                    <div><strong>Lý do từ chối:</strong> {currentReturnState.rejectReason}</div>
                  )}
                  {currentReturnState.inspectionResult && (
                    <div><strong>Kết quả kiểm tra:</strong> {currentReturnState.inspectionResult}</div>
                  )}
                </div>
              </div>
            )}

            {/* Thông tin người nhận & vận chuyển */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-4 border-t border-hairline-soft">
              <div className="space-y-1">
                <span className="font-bold text-ink-deep uppercase tracking-wider block text-[11px]">Thông tin nhận hàng:</span>
                <div>Người nhận: <strong className="text-ink-deep">{order.recipientName}</strong> ({order.recipientPhone})</div>
                <div className="text-steel">Địa chỉ: {order.shippingAddress}</div>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-ink-deep uppercase tracking-wider block text-[11px]">Thanh toán & Giao vận:</span>
                <div>Hình thức: <strong className="text-ink-deep">{order.paymentMethod === 'COD'? 'Thanh toán tiền mặt khi nhận hàng (COD)': 'Chuyển khoản VietQR'}</strong></div>
                <div>Trạng thái TT: {order.paymentStatus === 'REFUNDED' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-800 text-xs">
                    <CheckCircle2 size={12} /> Đã hoàn tiền
                  </span>
                ) : order.paymentStatus === 'REFUND_PENDING' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-800 text-xs">
                    <Clock size={12} /> Đang chờ hoàn tiền
                  </span>
                ) : order.paymentStatus === 'PARTIALLY_REFUNDED' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-300 dark:border-indigo-800 text-xs">
                    <CheckCircle2 size={12} /> Đã hoàn tiền 1 phần
                  </span>
                ) : (order.paymentStatus === 'PAID' || order.status === 'COMPLETED') ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-800 text-xs">
                    <CheckCircle2 size={12} /> Đã thanh toán (Thành công)
                  </span>
                ) : (order.paymentStatus === 'PENDING' || order.paymentStatus === 'CUSTOMER_NOTIFIED') ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-800 text-xs">
                    <Clock size={12} /> Đang chờ đối soát (Đã chuyển khoản)
                  </span>
                ) : order.paymentStatus === 'CANCELLED' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs">
                    <XCircle size={12} /> Đã hủy thanh toán
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md border border-rose-300 dark:border-rose-800 text-xs">
                    <AlertCircle size={12} /> Chưa thanh toán
                  </span>
                )}</div>
                {order.carrier && (
                  <div className="text-steel">Đơn vị giao: {order.carrier} (Mã VĐ: <strong className="font-mono text-ink-deep">{order.trackingCode}</strong>)</div>
                )}
              </div>
            </div>

            {/* Danh sách sản phẩm Snapshot */}
            <div className="pt-4 border-t border-hairline-soft space-y-3">
              <span className="font-bold text-ink-deep uppercase tracking-wider block text-[11px]">Sản phẩm đã đặt mua:</span>
              <div className="divide-y divide-hairline-soft">
                {order.items.map((item) => {
                  const itemRet = getItemReturnState(item, order, returnRequests);
                  const productHref = item.productId
                    ? `/product/${item.productId}${item.variantId ? `?variantId=${item.variantId}` : ''}`
                    : null;

                  return (
                    <div key={item.orderItemId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        {productHref ? (
                          <Link to={productHref} title="Xem chi tiết sản phẩm" className="shrink-0 group">
                            <img
                              src={item.imageUrl || '/favicon.svg'}
                              alt={item.productNameSnapshot}
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                target.onerror = null;
                                target.src = '/favicon.svg';
                              }}
                              className="w-12 h-12 object-contain bg-surface-soft rounded-lg border border-hairline-soft group-hover:border-primary/50 transition p-1"
                            />
                          </Link>
                        ) : (
                          <img
                            src={item.imageUrl || '/favicon.svg'}
                            alt={item.productNameSnapshot}
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement;
                              target.onerror = null;
                              target.src = '/favicon.svg';
                            }}
                            className="w-12 h-12 object-contain bg-surface-soft rounded-lg border border-hairline-soft p-1 shrink-0"
                          />
                        )}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {productHref ? (
                              <Link
                                to={productHref}
                                title="Xem lại sản phẩm / Mua lại"
                                className="font-bold text-ink-deep hover:text-primary hover:underline transition-colors"
                              >
                                {item.productNameSnapshot}
                              </Link>
                            ) : (
                              <h5 className="font-bold text-ink-deep">{item.productNameSnapshot}</h5>
                            )}
                            
                            {/* 1. Báo Hoàn trả thành công */}
                            {itemRet.status === 'APPROVED' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-300">
                                <CheckCircle size={10} />
                                <span>Đã hoàn trả thành công {itemRet.refundAmount ? `(${formatVND(itemRet.refundAmount)})` : ''}</span>
                              </span>
                            )}

                            {/* 2. Báo Hoàn trả thất bại / Bị từ chối */}
                            {itemRet.status === 'REJECTED' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-300" title={itemRet.rejectReason}>
                                <XCircle size={10} />
                                <span>Hoàn trả thất bại (Bị từ chối{itemRet.rejectReason ? `: ${itemRet.rejectReason}` : ''})</span>
                              </span>
                            )}

                            {/* 3. Báo Chờ duyệt hoàn trả */}
                            {itemRet.status === 'PENDING' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-300">
                                <Clock size={10} />
                                <span>Chờ duyệt hoàn trả</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-steel">
                            {item.colorSnapshot}{item.romSnapshot ? ` - ${item.romSnapshot}` : ''} | Mã sản phẩm: <span className="font-mono">{item.skuSnapshot}</span>
                          </div>
                          <div className="text-[11px] text-steel">Số lượng: x{item.quantity}</div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-1 sm:pt-0 flex-wrap">
                        <div className="font-bold text-ink-deep text-right font-mono pr-1">
                          {formatVND(item.unitPrice * item.quantity)}
                        </div>

                        {/* Nút Yêu cầu đổi trả bên cạnh Đánh giá sản phẩm (CHỈ HIỆN KHI CHƯA TỪNG HOÀN VÀ CÒN TRONG HẠN 30 NGÀY - NẾU ĐÃ HOÀN HOẶC BỊ TỪ CHỐI THÌ KHÔNG CHO HOÀN NỮA) */}
                        {isItemReturnable(item, order, returnRequests) && (
                          <button
                            type="button"
                            onClick={() => handleOpenReturnModal(item)}
                            className="btn-secondary py-1 px-3 text-[11px] font-bold rounded-full flex items-center gap-1 shadow-xs text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-400 whitespace-nowrap cursor-pointer transition-all"
                            title={`Yêu cầu đổi trả trong 7 ngày (Còn ${getOrderReturnTimeEligibility(order).daysRemaining} ngày)`}
                          >
                            <RotateCcw size={12} />
                            <span>Yêu cầu đổi trả</span>
                          </button>
                        )}

                        {/* Nút Đánh giá sản phẩm (Hiện nếu sản phẩm KHÔNG hoàn thành công và KHÔNG đang chờ duyệt) */}
                        {order.status === 'COMPLETED' && itemRet.status !== 'APPROVED' && itemRet.status !== 'PENDING' && (
                          isItemReviewed(item, order) ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-success bg-success/10 px-2.5 py-1 rounded-full border border-success/30 whitespace-nowrap">
                              <CheckCircle size={12} />
                              <span>Đã đánh giá</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenReviewModal(item, order)}
                              className="btn-secondary py-1 px-3 text-[11px] font-bold rounded-full flex items-center gap-1 shadow-xs hover:border-attention text-attention whitespace-nowrap cursor-pointer hover:bg-attention/10 transition-all"
                            >
                              <Star size={12} className="fill-attention text-attention" />
                              <span>Đánh giá sản phẩm</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Total footer */}
              <div className="pt-3 border-t border-hairline-soft text-right text-xs space-y-1 text-charcoal">
                <div>Tạm tính: <strong className="text-ink-deep">{formatVND(order.subtotal)}</strong></div>
                {order.voucherDiscount > 0 && (
                  <div className="text-success">Giảm giá từ mã ưu đãi: -{formatVND(order.voucherDiscount)}</div>
                )}
                <div>Phí vận chuyển: <strong className="text-ink-deep">{order.shippingFee === 0? 'Miễn phí': formatVND(order.shippingFee)}</strong></div>
                <div className="text-base font-bold text-ink-deep pt-1.5">
                  Tổng thanh toán: {formatVND(order.totalAmount)}
                </div>
              </div>
            </div>

            {/* Lịch sử trạng thái */}
            <div className="pt-4 border-t border-hairline-soft">
              <span className="font-semibold text-ink-deep block text-xs mb-2.5">Lịch sử xử lý đơn hàng:</span>
              <div className="space-y-2 text-xs">
                {order.statusHistory.map((h, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-charcoal">
                    <span className="font-mono text-[11px] text-steel w-36 flex-shrink-0">{h.time}</span>
                    <span className="text-ink font-medium">● {cleanLogNote(h.note)}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      ): (
        /* 3. DANH SÁCH ĐƠN HÀNG CỦA TÔI */
        <div className="space-y-6">
          {/* Header & Filter Tabs */}
          <div className="bg-canvas border border-hairline-soft rounded-xxl p-6 sm:p-8 space-y-5 shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-hairline-soft">
              <div>
                <h1 className="text-base sm:text-lg font-bold text-ink-deep flex items-center gap-2">
                  <Package size={22} className="text-primary" />
                  <span>Đơn hàng của tôi</span>
                </h1>
                <p className="text-xs text-steel mt-0.5">
                  Tra cứu tiến trình, lịch sử vận chuyển & quản lý đơn hàng theo thời gian thực
                </p>
              </div>

              <span className="text-xs text-charcoal bg-surface-soft px-3 py-1.5 rounded-full border border-hairline-soft font-medium self-start sm:self-auto">
                {totalCount} đơn hàng
              </span>
            </div>

            {/* Thanh Tra cứu / Tìm kiếm đơn hàng tích hợp */}
            <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-steel" />
                <input
                  type="text"
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="Tra cứu theo mã đơn (#DH...), số điện thoại người nhận hoặc tên sản phẩm..."
                  className="w-full pl-10 pr-9 py-2.5 bg-surface-soft border border-hairline-soft rounded-full text-xs text-ink placeholder:text-steel/70 focus:outline-none focus:border-ink-deep focus:bg-canvas transition-all"
                />
                {orderSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setOrderSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-steel hover:text-ink text-xs font-bold w-4 h-4 rounded-full bg-hairline-soft/80 flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="bg-ink-button hover:bg-charcoal text-on-ink-button text-xs font-bold px-4 py-2.5 rounded-full transition-colors whitespace-nowrap cursor-pointer shadow-xs"
              >
                Tra cứu
              </button>
            </form>

            {/* Filter Tabs: 7 trạng thái chuẩn có nút điều hướng cuộn và lăn chuột mượt mà */}
            <div className="relative">
              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scrollTabs('left')}
                  className="absolute -left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-canvas/95 border border-hairline shadow-md flex items-center justify-center text-charcoal hover:text-ink-deep hover:bg-surface-soft transition-all"
                  title="Cuộn sang trái"
                >
                  <ChevronLeft size={16} />
                </button>
              )}

              <div
                ref={tabsRef}
                onScroll={checkScroll}
                onWheel={(e) => {
                  if (tabsRef.current && e.deltaY!== 0) {
                    tabsRef.current.scrollLeft += e.deltaY;
                    checkScroll();
                  }
                }}
                className="flex items-center gap-1.5 overflow-x-auto pb-1 scroll-smooth no-scrollbar px-1"
              >
                {FILTER_TABS.map(tab => {
                  const isActive = orderFilterTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={(e) => {
                        setOrderFilterTab(tab.key);
                        e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                        setTimeout(checkScroll, 300);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer flex-shrink-0 ${
                        isActive? 'bg-ink-deep text-canvas shadow-xs ring-2 ring-ink-deep/20': 'bg-surface-soft hover:bg-hairline-soft/80 text-charcoal border border-hairline-soft'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                        isActive? 'bg-primary text-canvas': 'bg-canvas text-steel border border-hairline-soft/70'
                      }`}>
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollTabs('right')}
                  className="absolute -right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-canvas/95 border border-hairline shadow-md flex items-center justify-center text-charcoal hover:text-ink-deep hover:bg-surface-soft transition-all"
                  title="Cuộn sang phải (Xem trạng thái Đã hủy)"
                >
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Orders Cards List */}
          {filteredOrders.length === 0? (
            <div className="bg-canvas border border-hairline-soft rounded-xxl p-12 text-center text-xs space-y-3">
              <Package size={36} className="text-steel/50 mx-auto" />
              <h4 className="font-bold text-sm text-ink-deep">
                {orderFilterTab === 'ALL' && 'Chưa có đơn hàng nào'}
                {orderFilterTab === 'WAITING_CONFIRMATION' && 'Không có đơn hàng nào đang chờ xác nhận'}
                {orderFilterTab === 'PREPARING' && 'Không có đơn hàng nào đang chờ lấy hàng'}
                {orderFilterTab === 'SHIPPING' && 'Không có đơn hàng nào đang chờ giao hàng'}
                {orderFilterTab === 'COMPLETED' && 'Chưa có đơn hàng nào đã giao hoàn tất'}
                {orderFilterTab === 'RETURNS' && 'Không có đơn hàng nào trong mục trả hàng'}
                {orderFilterTab === 'CANCELLED' && 'Không có đơn hàng nào đã hủy'}
              </h4>
              <p className="text-steel">
                Hãy khám phá các sản phẩm công nghệ chính hãng và mua sắm ngay hôm nay.
              </p>
              <Link to="/" className="btn-marketing inline-block px-5 py-2.5 rounded-full text-xs font-bold shadow-xs">
                Mua sắm thiết bị mới
              </Link>
            </div>
          ): (
            <div className="space-y-4">
              {displayedOrders.map((ord) => {
                const badge = getStatusBadge(ord.status, ord, returnRequests);

                return (
                  <div
                    key={ord.orderId}
                    className="bg-canvas border border-hairline-soft rounded-xxl p-5 sm:p-6 space-y-4 shadow-none hover:shadow-subtle hover:border-hairline transition-all"
                  >
                    {/* Top Row: Order Code, Date, Status Badge */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline-soft">
                      <div className="flex items-center gap-3">
                        <div className="font-mono text-base font-bold text-ink-deep">
                          #{ord.orderCode}
                        </div>
                        <span className="text-[11px] text-steel">
                          {new Date(/(Z|[+-]\d\d:?\d\d)$/.test(ord.createdAt) ? ord.createdAt : ord.createdAt + 'Z').toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${badge.bg}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}></span>
                          <span>{badge.label}</span>
                        </span>
                      </div>
                    </div>

                    {/* Items Mini List */}
                    <div className="space-y-2.5">
                      {ord.items.map((it) => {
                        const productHref = it.productId
                          ? `/product/${it.productId}${it.variantId ? `?variantId=${it.variantId}` : ''}`
                          : null;

                        return (
                        <div key={it.orderItemId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-surface-soft/40 p-2.5 rounded-xl border border-hairline-soft/50">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {productHref ? (
                              <Link to={productHref} title="Xem chi tiết sản phẩm" className="shrink-0 group">
                                <img
                                  src={it.imageUrl || '/favicon.svg'}
                                  alt={it.productNameSnapshot}
                                  onError={(e) => {
                                    const target = e.currentTarget as HTMLImageElement;
                                    target.onerror = null;
                                    target.src = '/favicon.svg';
                                  }}
                                  className="w-12 h-12 object-contain rounded-lg bg-surface-soft p-1 border border-hairline-soft group-hover:border-primary/50 transition"
                                />
                              </Link>
                            ) : (
                              <img
                                src={it.imageUrl || '/favicon.svg'}
                                alt={it.productNameSnapshot}
                                onError={(e) => {
                                  const target = e.currentTarget as HTMLImageElement;
                                  target.onerror = null;
                                  target.src = '/favicon.svg';
                                }}
                                className="w-12 h-12 object-contain rounded-lg bg-surface-soft p-1 border border-hairline-soft flex-shrink-0"
                              />
                            )}
                            <div className="flex-1 min-w-0">
                              {productHref ? (
                                <Link
                                  to={productHref}
                                  title="Xem lại sản phẩm / Mua lại"
                                  className="text-ink-deep hover:text-primary hover:underline block text-xs font-bold line-clamp-1 transition-colors"
                                >
                                  {it.productNameSnapshot}
                                </Link>
                              ) : (
                                <strong className="text-ink-deep block text-xs font-bold line-clamp-1">{it.productNameSnapshot}</strong>
                              )}
                              <div className="text-[11px] text-steel">
                                Màu: <span>{it.colorSnapshot}</span>{it.romSnapshot ? <> • Dung lượng: <span>{it.romSnapshot}</span></> : null} • SL: <strong>x{it.quantity}</strong>
                              </div>
                            </div>
                          </div>

                          {(() => {
                            const itemRet = getItemReturnState(it, ord, returnRequests);

                            return (
                              <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0 pt-1 sm:pt-0 flex-wrap">
                                <div className="font-bold text-ink-deep text-xs font-mono text-right pr-1">
                                  {formatVND(it.lineTotal)}
                                </div>
                                {itemRet.status === 'APPROVED' && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-300">
                                    <CheckCircle size={10} />
                                    <span>Đã hoàn trả thành công</span>
                                  </span>
                                )}
                                {itemRet.status === 'REJECTED' && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-300" title={itemRet.rejectReason}>
                                    <XCircle size={10} />
                                    <span>Hoàn trả thất bại (Bị từ chối)</span>
                                  </span>
                                )}
                                {itemRet.status === 'PENDING' && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                    <Clock size={10} />
                                    <span>Chờ duyệt hoàn</span>
                                  </span>
                                )}
                                {isItemReturnable(it, ord, returnRequests) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenReturnModal(it, ord);
                                    }}
                                    className="btn-secondary py-1 px-2.5 text-[11px] font-bold rounded-full flex items-center gap-1 shadow-xs text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-400 whitespace-nowrap cursor-pointer transition-all"
                                    title={`Đổi trả trong vòng 7 ngày (Còn ${getOrderReturnTimeEligibility(ord).daysRemaining} ngày)`}
                                  >
                                    <RotateCcw size={11} />
                                    <span>Đổi trả</span>
                                  </button>
                                )}
                                {ord.status === 'COMPLETED' && itemRet.status !== 'APPROVED' && itemRet.status !== 'PENDING' && (
                                  isItemReviewed(it, ord) ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/30 whitespace-nowrap">
                                      <CheckCircle size={11} />
                                      <span>Đã đánh giá</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenReviewModal(it, ord);
                                      }}
                                      className="btn-secondary py-1 px-2.5 text-[11px] font-bold rounded-full flex items-center gap-1 shadow-xs text-attention border-attention/30 hover:bg-attention/10 transition-all cursor-pointer whitespace-nowrap"
                                    >
                                      <Star size={11} className="fill-attention text-attention" />
                                      <span>Đánh giá</span>
                                    </button>
                                  )
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        );
                      })}
                    </div>

                    {/* Kết quả Đổi trả trên thẻ đơn hàng */}
                    {(() => {
                      const cardRet = resolveOrderReturnState(ord, returnRequests);
                      if (!cardRet.returnStatus) return null;
                      if (cardRet.returnStatus === 'REJECTED') {
                        return (
                          <div className="text-xs bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-rose-700 flex items-start gap-2">
                            <XCircle size={14} className="flex-shrink-0 mt-0.5" />
                            <div>
                              <strong>Hoàn trả thất bại (Đã từ chối): </strong>
                              <span>{cardRet.rejectReason || 'Sản phẩm không đủ điều kiện đổi trả theo chính sách.'}</span>
                            </div>
                          </div>
                        );
                      }
                      if (cardRet.returnStatus === 'APPROVED' || ord.paymentStatus === 'REFUNDED' || ord.paymentStatus === 'PARTIALLY_REFUNDED') {
                        return null;
                      }
                      return (
                        <div className="text-xs bg-purple-50 border border-purple-200 rounded-xl p-2.5 text-purple-700 flex items-center gap-2">
                          <RotateCcw size={14} className="flex-shrink-0" />
                          <span><strong>Đang xử lý đổi trả</strong> ({cardRet.returnStatus === 'INSPECTING' ? 'Đang giám định' : 'Chờ tiếp nhận'})</span>
                        </div>
                      );
                    })()}

                    {/* Mini Progress Status Note */}
                    {ord.statusHistory && ord.statusHistory.length > 0 && (() => {
                      // sharedStore dùng unshift nên index 0 là mới nhất; kiểm tra timestamp để chắc chắn
                      const getLatestItem = (hist: Array<{ time?: string; note?: string }>) => {
                        if (!hist || hist.length === 0) return null;
                        if (hist.length === 1) return hist[0];
                        const parseTime = (tStr?: string) => {
                          if (!tStr) return 0;
                          const parts = tStr.split(' ');
                          if (parts.length === 2) {
                            const [hms, dmy] = parts;
                            const [d, m, y] = dmy.split('/').map(Number);
                            const [hh, mm, ss] = hms.split(':').map(Number);
                            return new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0).getTime();
                          }
                          const d = new Date(tStr).getTime();
                          return isNaN(d) ? 0 : d;
                        };
                        const t0 = parseTime(hist[0]?.time);
                        const tLast = parseTime(hist[hist.length - 1]?.time);
                        return t0 >= tLast ? hist[0] : hist[hist.length - 1];
                      };

                      const latest = getLatestItem(ord.statusHistory);
                      if (!latest) return null;

                      return (
                        <div className="text-xs bg-primary/5 border border-primary/15 rounded-xl p-3 flex items-start gap-2.5 text-charcoal">
                          <Clock size={15} className="text-primary flex-shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-ink-deep">Tiến trình gần nhất: </span>
                            <span>{cleanLogNote(latest.note || '')}</span>
                            {latest.time && <span className="text-[11px] text-steel ml-1.5">({latest.time})</span>}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Bottom Row: Recipient & Detail Button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-hairline-soft">
                      <div className="text-xs text-charcoal space-y-0.5">
                        <div>
                          <span className="text-steel">Người nhận: </span>
                          <strong className="text-ink-deep">{ord.recipientName}</strong> ({ord.recipientPhone})
                        </div>
                        <div className="text-[11px] text-steel line-clamp-1">
                          Giao tới: {ord.shippingAddress}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0">
                        <div className="text-right">
                          <span className="text-[11px] text-steel block">Tổng thanh toán:</span>
                          <span className="font-bold text-base text-ink-deep font-mono">{formatVND(ord.totalAmount)}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectOrderFromList(ord)}
                          className="btn-marketing px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer hover:scale-102 transition-transform"
                        >
                          <span>Xem chi tiết tiến trình</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Nút Xem thêm: Ban đầu hiển thị 8 đơn, mỗi lần bấm tăng thêm 4 đơn */}
              <div className="pt-2 flex flex-col items-center justify-center gap-2">
                <div className="text-[11px] text-steel">
                  Đang hiển thị <strong>{displayedOrders.length}</strong> trên tổng số <strong>{filteredOrders.length}</strong> đơn hàng
                </div>
                {visibleCount < filteredOrders.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 4)}
                    className="btn-secondary px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2 hover:bg-surface-soft hover:border-ink-deep transition-all shadow-xs cursor-pointer"
                  >
                    <span>Xem thêm đơn hàng</span>
                    <ChevronDown size={14} />
                  </button>
                )}
                {filteredOrders.length > 8 && visibleCount >= filteredOrders.length && (
                  <div className="text-[11px] text-steel font-medium">
                    Đã hiển thị toàn bộ {filteredOrders.length} đơn hàng
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <OrderCancelModal
        isOpen={showCancelModal}
        order={order}
        cancelReason={cancelReason}
        onCancelReasonChange={setCancelReason}
        cancelBankName={cancelBankName}
        onCancelBankNameChange={setCancelBankName}
        cancelAccountNumber={cancelAccountNumber}
        onCancelAccountNumberChange={setCancelAccountNumber}
        cancelAccountHolder={cancelAccountHolder}
        onCancelAccountHolderChange={setCancelAccountHolder}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancel}
      />

      {/* MODAL YÊU CẦU ĐỔI TRẢ TRONG 7 NGÀY */}
      <AccessibleModal
        isOpen={showReturnModal}
        onClose={() => {
          if (!isSubmittingReturn) {
            setReturnImages([]);
            setShowReturnModal(false);
          }
        }}
        labelledBy="order-return-modal-title"
        className="bg-canvas border border-hairline-soft rounded-xxl max-w-lg w-full p-6 sm:p-7 shadow-sticky space-y-4 text-xs max-h-[90vh] overflow-y-auto"
      >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-hairline-soft">
              <div className="flex items-center gap-2 min-w-0">
                <RotateCcw className="text-attention shrink-0" size={18} />
                <h3 id="order-return-modal-title" className="text-base font-medium text-ink-deep truncate">
                  Yêu cầu Đổi trả đơn #{order?.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReturnModal(false)}
                aria-label="Đóng"
                className="p-2 -mr-2 text-steel hover:text-ink rounded-full hover:bg-surface-soft transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="text-steel leading-relaxed space-y-1.5">
              <p>
                Theo chính sách bảo hành NextGen Smart Tech, bạn được quyền đổi trả máy trong vòng <strong>7 ngày</strong> kể từ khi nhận hàng. Thiết bị gửi về kho sẽ được nhân viên thẩm định tình trạng seal và ngoại quan trước khi hoàn tiền vào tài khoản.
              </p>
              {order && (() => {
                const timeInfo = getOrderReturnTimeEligibility(order);
                if (timeInfo.isEligible) {
                  return (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-[11px] font-semibold">
                      <Clock size={12} />
                      <span>Thời hạn đổi trả còn lại của đơn hàng: <strong>{timeInfo.daysRemaining} ngày</strong> ({timeInfo.hoursRemaining} giờ)</span>
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            <div className="space-y-3.5">
              {/* Lựa chọn sản phẩm hoàn trả */}
              <div className="space-y-2 border border-hairline-soft rounded-xl p-3 bg-surface-soft/40">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-ink-deep">Chọn sản phẩm bạn muốn hoàn / trả:</label>
                  <span className="text-[10px] text-steel">Hỗ trợ trả 1 phần</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {returnItemSelections.map((item, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border transition-all ${
                        item.selected ? 'border-primary/50 bg-canvas shadow-xs' : 'border-hairline-soft opacity-60 bg-surface-soft/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => {
                              setReturnItemSelections((prev) => {
                                const updated = [...prev];
                                updated[idx] = { ...updated[idx], selected: !updated[idx].selected };
                                return updated;
                              });
                            }}
                            className="rounded text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                          />
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.productName}
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                target.onerror = null;
                                target.src = '/favicon.svg';
                              }}
                              className="w-10 h-10 object-contain rounded border border-hairline-soft p-0.5 bg-surface-soft shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-ink-deep truncate">{item.productName}</div>
                            <div className="text-[11px] text-steel font-mono">
                              {item.sku} • {formatVND(item.unitPrice)}
                            </div>
                          </div>
                        </label>

                        {item.selected && item.maxQuantity > 1 ? (
                          <div className="flex items-center gap-1 shrink-0 bg-surface-soft border border-hairline-soft rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setReturnItemSelections((prev) => {
                                  const updated = [...prev];
                                  const currentQty = updated[idx].returnQuantity;
                                  if (currentQty > 1) {
                                    updated[idx] = { ...updated[idx], returnQuantity: currentQty - 1 };
                                  }
                                  return updated;
                                });
                              }}
                              disabled={item.returnQuantity <= 1}
                              className="w-6 h-6 rounded bg-canvas hover:bg-hairline flex items-center justify-center font-bold text-xs disabled:opacity-40"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-mono font-bold text-xs">{item.returnQuantity}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setReturnItemSelections((prev) => {
                                  const updated = [...prev];
                                  const currentQty = updated[idx].returnQuantity;
                                  if (currentQty < item.maxQuantity) {
                                    updated[idx] = { ...updated[idx], returnQuantity: currentQty + 1 };
                                  }
                                  return updated;
                                });
                              }}
                              disabled={item.returnQuantity >= item.maxQuantity}
                              className="w-6 h-6 rounded bg-canvas hover:bg-hairline flex items-center justify-center font-bold text-xs disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          item.selected && <span className="text-xs font-mono font-bold text-ink-deep shrink-0">x1</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tóm tắt tiền hoàn ước tính */}
                <div className="pt-2 border-t border-hairline-soft flex items-center justify-between text-xs">
                  <span className="text-steel font-medium">Tiền hoàn ước tính:</span>
                  <span className="font-mono font-bold text-primary text-sm">
                    {formatVND(
                      returnItemSelections
                        .filter((it) => it.selected)
                        .reduce((sum, it) => sum + it.unitPrice * it.returnQuantity, 0)
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-medium text-charcoal mb-1.5">Lý do yêu cầu đổi trả:</label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full h-10 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                >
                  <option value="Lỗi phần cứng từ nhà sản xuất (thu hồi & hoàn tiền)">Lỗi phần cứng từ nhà sản xuất (thu hồi & hoàn tiền)</option>
                  <option value="Hàng giao không đúng mẫu mã / màu sắc đã đặt">Hàng giao không đúng mẫu mã / màu sắc đã đặt</option>
                  <option value="Hộp máy có dấu hiệu bị móp méo / rách seal khi nhận">Hộp máy có dấu hiệu bị móp méo / rách seal khi nhận</option>
                  <option value="Đổi ý không còn nhu cầu sử dụng (yêu cầu hoàn tiền)">Đổi ý không còn nhu cầu sử dụng (yêu cầu hoàn tiền)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-charcoal mb-1.5">Mô tả chi tiết tình trạng máy:</label>
                <textarea
                  rows={3}
                  placeholder="Mô tả cụ thể hiện tượng lỗi, tình trạng nguyên seal hoặc phụ kiện đi kèm..."
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  className="w-full p-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                />
              </div>

              <div>
                <ReviewImageUploader
                  images={returnImages}
                  onChange={setReturnImages}
                  maxImages={5}
                  maxSizeMB={5}
                  disabled={isSubmittingReturn}
                  label="Ảnh chứng minh tình trạng sản phẩm (bắt buộc):"
                />
              </div>

              {(order?.paymentMethod || 'COD').toUpperCase() === 'COD' && (
                <div className="space-y-2.5 pt-2 border-t border-hairline-soft">
                  <label className="block font-semibold text-ink-deep">
                    Tài khoản ngân hàng nhận tiền hoàn (bắt buộc cho đơn COD):
                  </label>
                  <div>
                    <label className="block font-medium text-charcoal mb-1">Tên ngân hàng:</label>
                    <input
                      type="text"
                      placeholder="VD: Vietcombank, MBBank, Techcombank..."
                      value={returnBankName}
                      onChange={(e) => setReturnBankName(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-medium text-charcoal mb-1">Số tài khoản:</label>
                      <input
                        type="text"
                        placeholder="Nhập số tài khoản..."
                        value={returnAccountNumber}
                        onChange={(e) => setReturnAccountNumber(e.target.value)}
                        className="w-full h-10 px-3 bg-canvas border border-hairline rounded-lg text-ink font-mono text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-charcoal mb-1">Chủ tài khoản:</label>
                      <input
                        type="text"
                        placeholder="VD: NGUYEN THE MINH"
                        value={returnAccountHolder}
                        onChange={(e) => setReturnAccountHolder(e.target.value)}
                        className="w-full h-10 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2.5 justify-end pt-3 border-t border-hairline-soft">
              <button
                type="button"
                disabled={isSubmittingReturn}
                onClick={() => {
                  setReturnImages([]);
                  setShowReturnModal(false);
                }}
                className="btn-secondary px-4 py-2 text-xs font-bold rounded-full disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isSubmittingReturn}
                onClick={handleConfirmReturn}
                className="btn-marketing px-5 py-2 text-xs font-bold rounded-full disabled:opacity-50"
              >
                {isSubmittingReturn ? 'Đang tải ảnh & gửi...' : 'Gửi yêu cầu đổi trả'}
              </button>
            </div>
      </AccessibleModal>

      {/* MODAL XEM BIỂU MẪU SỐ HÓA  */}
      <AccessibleModal
        isOpen={Boolean(viewFormModal && order)}
        onClose={() => setViewFormModal(null)}
        labelledBy="order-form-modal-title"
        className="bg-canvas border border-hairline-soft rounded-xxl max-w-2xl w-full p-6 sm:p-8 shadow-sticky space-y-5 text-xs max-h-[90vh] overflow-y-auto"
      >
            {order && (
              <>
            <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
              <div className="flex items-center gap-2">
                <FileText className="text-primary" size={18} />
                <h3 id="order-form-modal-title" className="text-sm font-bold text-ink-deep uppercase tracking-wider">
                  Biểu mẫu: {
                    viewFormModal === 'ORDER' ? 'ĐƠN ĐẶT HÀNG' : viewFormModal === 'CONFIRM' ? 'PHIẾU XÁC NHẬN ĐƠN HÀNG' : viewFormModal === 'EXPORT' ? 'PHIẾU XUẤT KHO' : 'PHIẾU NHẬP LẠI/HOÀN KHO'
                  }
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setViewFormModal(null)}
                className="text-steel hover:text-ink p-1 rounded-full text-xs font-bold"
              >
                ✕ Đóng
              </button>
            </div>

            {/* Khung mô phỏng biểu mẫu văn bản hành chính theo DOCX */}
            <div className="p-6 bg-surface-soft border border-hairline-soft rounded-xl space-y-4 text-charcoal">
              <div className="flex justify-between items-start text-[11px] pb-3 border-b border-hairline-soft">
                <div>
                  <div className="font-bold text-ink-deep uppercase">CÔNG TY TNHH NEXTGEN SMART TECH RETAIL</div>
                  <div>Hệ thống bán lẻ thiết bị di động chính hãng</div>
                  <div>Hotline: 1800.6018 • Email: support@nextgen.vn</div>
                </div>
                <div className="text-right">
                  <div className="font-bold font-mono text-ink-deep">Biểu mẫu điện tử</div>
                  <div>Ngày lập: {order.createdAt.split('T')[0]}</div>
                  <div>Phiên bản: 1.0 (Số hóa)</div>
                </div>
              </div>

              <div className="text-center py-2">
                <h2 className="text-base font-bold text-ink-deep uppercase tracking-wider">
                  {viewFormModal === 'ORDER' && 'ĐƠN ĐẶT HÀNG TRỰC TUYẾN'}
                  {viewFormModal === 'CONFIRM' && 'PHIẾU XÁC NHẬN ĐƠN HÀNG'}
                  {viewFormModal === 'EXPORT' && 'PHIẾU XUẤT KHO BÁN HÀNG'}
                  {viewFormModal === 'RETURN' && 'PHIẾU NHẬP LẠI / HOÀN KHO'}
                </h2>
                <span className="font-mono text-xs text-steel">Số phiếu: #{order.orderCode}</span>
              </div>

              {/* Thông tin đối tượng */}
              <div className="text-[11px] space-y-1 bg-canvas p-3.5 rounded-lg border border-hairline-soft">
                <div>Khách hàng: <strong className="text-ink-deep">{order.recipientName}</strong> • SĐT: <strong className="text-ink-deep">{order.recipientPhone}</strong></div>
                <div>Địa chỉ giao nhận: {order.shippingAddress}</div>
                <div>Hình thức thanh toán: {order.paymentMethod === 'COD'? 'Tiền mặt khi nhận (COD)': 'Chuyển khoản VietQR'}</div>
                {order.carrier && <div>Đơn vị vận chuyển: {order.carrier} (Vận đơn: {order.trackingCode})</div>}
              </div>

              {/* Bảng danh sách sản phẩm */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] border border-hairline-soft border-collapse bg-canvas rounded-lg overflow-hidden">
                  <thead>
                    <tr className="bg-surface-soft border-b border-hairline-soft text-ink-deep font-bold">
                      <th className="p-2.5 border-r border-hairline-soft">STT</th>
                      <th className="p-2.5 border-r border-hairline-soft">Mã SKU</th>
                      <th className="p-2.5 border-r border-hairline-soft">Tên sản phẩm & Biến thể</th>
                      <th className="p-2.5 border-r border-hairline-soft text-center">SL</th>
                      <th className="p-2.5 border-r border-hairline-soft text-right">Đơn giá</th>
                      <th className="p-2.5 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {order.items.map((it, idx) => (
                      <tr key={it.orderItemId}>
                        <td className="p-2.5 border-r border-hairline-soft text-center">{idx + 1}</td>
                        <td className="p-2.5 border-r border-hairline-soft font-mono text-steel">{it.skuSnapshot}</td>
                        <td className="p-2.5 border-r border-hairline-soft">
                          {it.productNameSnapshot} ({it.colorSnapshot} - {it.romSnapshot})
                        </td>
                        <td className="p-2.5 border-r border-hairline-soft text-center">{it.quantity}</td>
                        <td className="p-2.5 border-r border-hairline-soft text-right">{formatVND(it.unitPrice)}</td>
                        <td className="p-2.5 text-right font-medium text-ink-deep">{formatVND(it.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tổng cộng */}
              <div className="text-right text-[11px] space-y-1">
                <div>Tổng tiền hàng: <strong className="text-ink-deep">{formatVND(order.subtotal)}</strong></div>
                {order.voucherDiscount > 0 && <div className="text-success">Giảm giá voucher: -{formatVND(order.voucherDiscount)}</div>}
                <div>Phí vận chuyển: <strong className="text-ink-deep">{order.shippingFee === 0? '0 ₫ (Miễn phí)': formatVND(order.shippingFee)}</strong></div>
                <div className="text-xs font-bold text-ink-deep pt-1.5">
                  TỔNG THANH TOÁN: {formatVND(order.totalAmount)}
                </div>
              </div>

              {/* Chữ ký số hóa */}
              <div className="grid grid-cols-2 gap-4 text-center text-[10px] pt-4 border-t border-hairline-soft">
                <div>
                  <div className="font-bold text-ink-deep uppercase">NGƯỜI LẬP PHIẾU</div>
                  <div className="text-steel italic pt-6">(Hệ thống số hóa tự động)</div>
                </div>
                <div>
                  <div className="font-bold text-ink-deep uppercase">NGƯỜI PHÊ DUYỆT</div>
                  <div className="text-steel italic pt-6">(Nguyễn Thanh Hùng - Ký duyệt)</div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary px-4 py-2 text-xs font-bold rounded-full flex items-center gap-1.5"
              >
                <Printer size={13} />
                <span>In biểu mẫu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewFormModal(null)}
                className="btn-marketing px-5 py-2 text-xs font-bold rounded-full"
              >
                Đóng
              </button>
            </div>
              </>
            )}
      </AccessibleModal>

      {/* MODAL ĐÁNH GIÁ SẢN PHẨM SAU KHI GIAO HÀNG THÀNH CÔNG */}
      <AccessibleModal
        isOpen={Boolean(reviewModalItem)}
        onClose={() => {
          if (reviewCloseTimerRef.current !== null) {
            window.clearTimeout(reviewCloseTimerRef.current);
            reviewCloseTimerRef.current = null;
          }
          setReviewModalItem(null);
        }}
        labelledBy="order-review-modal-title"
        className="bg-canvas border border-hairline-soft rounded-xxl max-w-lg w-full p-6 sm:p-8 shadow-sticky space-y-4 text-xs max-h-[90vh] overflow-y-auto"
      >
        {reviewModalItem && (
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
              <div>
                <h3 id="order-review-modal-title" className="text-base font-bold text-ink-deep flex items-center gap-2">
                  <Star className="text-attention fill-attention" size={18} />
                  <span>Đánh giá sản phẩm</span>
                </h3>
                <div className="text-xs text-steel line-clamp-1 mt-0.5">
                  Đơn hàng #{reviewModalItem.orderCode} • {reviewModalItem.productName}
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => {
                  if (reviewCloseTimerRef.current !== null) {
                    window.clearTimeout(reviewCloseTimerRef.current);
                    reviewCloseTimerRef.current = null;
                  }
                  setReviewModalItem(null);
                }}
                className="text-steel hover:text-ink-deep p-1 rounded-full text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {reviewMessage && (
              <div className={`p-3 rounded-xl border flex items-center gap-2 ${
                reviewMessage.type === 'success' ? 'bg-success/10 border-success/30 text-success' : 'bg-critical/10 border-critical/30 text-critical'
              }`}>
                {reviewMessage.type === 'success' ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
                <span>{reviewMessage.text}</span>
              </div>
            )}

            {/* Star Selector */}
            <AnimatedStarPicker
              label="Mức độ hài lòng của bạn:"
              value={reviewRating}
              onChange={setReviewRating}
              size="md"
            />

            {/* Comment */}
            <div className="space-y-1.5">
              <label className="font-bold text-charcoal block">Nhận xét chi tiết về sản phẩm:</label>
              <textarea
                required
                rows={4}
                placeholder="Chia sẻ trải nghiệm sử dụng thực tế (chất lượng màn hình, thời lượng pin, độ mượt khi sử dụng, camera)..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full p-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
              />
            </div>

            {/* Upload real photos */}
            <div className="space-y-1.5">
              <label className="font-bold text-charcoal block">Hình ảnh thực tế (tối đa 5 ảnh):</label>
              <ReviewImageUploader
                images={reviewImages}
                onChange={setReviewImages}
                maxImages={5}
                maxSizeMB={5}
                disabled={isSubmittingReview}
              />
            </div>

            <div className="text-[11px] text-steel bg-surface-soft p-2.5 rounded-lg border border-hairline-soft">
              Đánh giá của bạn sẽ được gắn nhãn <strong className="text-primary font-bold">"Đã mua hàng chính hãng"</strong> và xác thực trên hệ thống bán lẻ.
            </div>

            {/* Biểu mẫu cuộn được: lặp lại thông báo ngay sát nút Gửi để lỗi (vd: tải ảnh thất bại) không bị khuất ở đầu form */}
            {reviewMessage?.type === 'error' && (
              <div role="alert" className="p-3 rounded-xl border flex items-start gap-2 bg-critical/10 border-critical/30 text-critical">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{reviewMessage.text}</span>
              </div>
            )}
            {isSubmittingReview && reviewImages.length > 0 && (
              <div className="text-[11px] text-steel">Đang tải {reviewImages.length} ảnh lên và gửi đánh giá, vui lòng chờ...</div>
            )}

            <div className="flex gap-2.5 justify-end pt-3 border-t border-hairline-soft">
              <button
                type="button"
                onClick={() => setReviewModalItem(null)}
                className="btn-ghost px-4 py-2 text-xs font-bold"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={isSubmittingReview}
                className="btn-marketing px-6 py-2 text-xs font-bold rounded-full disabled:opacity-50"
              >
                {isSubmittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>

    </div>
  );
};
