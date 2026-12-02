import { apiClient } from './apiClient';
import {
  CreateOrderPayload,
  OrderResponse,
  OrderDetail,
  OrderStatus,
  AdminOrdersPageResponse,
  OrderPipelineSummary,
} from '../types/order';
import { returnService } from './returnService';
import { formatOrderRom } from '../utils/orderFormatters';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface BackendOrderItemDto {
  orderItemId?: number;
  variantId?: number;
  productId?: number;
  productNameSnapshot?: string;
  productName?: string;
  skuSnapshot?: string;
  sku?: string;
  colorSnapshot?: string;
  color?: string;
  romSnapshot?: string;
  romGb?: number;
  unitPrice?: number;
  quantity?: number;
  lineTotal?: number;
  imageUrl?: string;
}

interface BackendStatusHistoryDto {
  status?: string;
  time?: string;
  changedAt?: string;
  note?: string;
  description?: string;
}

interface BackendOrderDto {
  orderId: number;
  orderCode: string;
  status?: string;
  recipientName?: string;
  recipientPhone?: string;
  shippingAddress?: string;
  note?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentDeadline?: string;
  remainingSeconds?: number;
  shippingFee?: number;
  subtotal?: number;
  voucherDiscount?: number;
  totalAmount?: number;
  carrier?: string;
  trackingCode?: string;
  cancelReason?: string;
  refundBankName?: string;
  refundAccountNumber?: string;
  refundAccountHolder?: string;
  refundTransactionRef?: string;
  refundedAt?: string;
  returnId?: number;
  returnStatus?: string;
  returnReason?: string;
  returnRejectReason?: string;
  returnInspectionResult?: string;
  returnRefundAmount?: number | string | null;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string;
  itemsSummary?: string;
  items?: BackendOrderItemDto[];
  statusHistory?: BackendStatusHistoryDto[];
}

interface BackendShipmentTrackDto {
  shipmentId?: number;
  orderCode?: string;
  trackingCode?: string;
  carrier?: string;
  status?: string;
  recipientName?: string;
  recipientPhone?: string;
  shippingAddress?: string;
  items?: Array<{ productName?: string; color?: string; quantity?: number }>;
  timeline?: Array<{ time?: string; status?: string; description?: string }>;
}

type OrderActionResult = { success: boolean; message: string; data?: Record<string, unknown> };

const extractErrorMessage = (err: unknown, fallback: string): string => {
  const errObj = err as { response?: { data?: { message?: string } }; message?: string };
  return errObj?.response?.data?.message || errObj?.message || fallback;
};

const mapBackendOrderToFrontend = (o: BackendOrderDto, existing?: OrderDetail): OrderDetail => {
  const status = (o.status as OrderStatus) || existing?.status || 'WAITING_CONFIRMATION';
  let paymentStatus = o.paymentStatus || existing?.paymentStatus || 'UNPAID';
  // Nếu đơn hàng đã hoàn tất giao hàng (COMPLETED), thanh toán COD / Chuyển khoản đã hoàn tất
  if (status === 'COMPLETED' && paymentStatus !== 'REFUNDED' && paymentStatus !== 'PARTIALLY_REFUNDED') {
    paymentStatus = 'PAID';
  }

  return {
    orderId: o.orderId,
    orderCode: o.orderCode,
    status,
    recipientName: o.recipientName || existing?.recipientName || 'Khách hàng',
    recipientPhone: o.recipientPhone || existing?.recipientPhone || '',
    shippingAddress: o.shippingAddress || existing?.shippingAddress || '',
    note: o.note ?? existing?.note,
    paymentMethod: o.paymentMethod || existing?.paymentMethod || 'COD',
    paymentStatus,
    paymentDeadline: o.paymentDeadline ?? existing?.paymentDeadline,
    remainingSeconds:
      typeof o.remainingSeconds === 'number'
        ? o.remainingSeconds
        : existing?.remainingSeconds,
    shippingFee: o.shippingFee ?? existing?.shippingFee ?? 0,
    subtotal: o.subtotal ?? existing?.subtotal ?? o.totalAmount ?? 0,
    voucherDiscount: o.voucherDiscount ?? existing?.voucherDiscount ?? 0,
    totalAmount: o.totalAmount ?? existing?.totalAmount ?? 0,
    carrier: o.carrier || existing?.carrier,
    trackingCode: o.trackingCode || existing?.trackingCode,
    cancelReason: o.cancelReason || existing?.cancelReason,
    refundBankName: o.refundBankName || existing?.refundBankName,
    refundAccountNumber: o.refundAccountNumber || existing?.refundAccountNumber,
    refundAccountHolder: o.refundAccountHolder || existing?.refundAccountHolder,
    refundTransactionRef: o.refundTransactionRef || existing?.refundTransactionRef,
    refundedAt: o.refundedAt || existing?.refundedAt,
    returnId: o.returnId ?? existing?.returnId,
    returnStatus: o.returnStatus || existing?.returnStatus,
    returnReason: o.returnReason || existing?.returnReason,
    returnRejectReason: o.returnRejectReason || existing?.returnRejectReason,
    returnInspectionResult: o.returnInspectionResult || existing?.returnInspectionResult,
    returnRefundAmount:
      o.returnRefundAmount !== undefined && o.returnRefundAmount !== null
        ? Number(o.returnRefundAmount)
        : existing?.returnRefundAmount,
    createdAt: o.createdAt || existing?.createdAt || new Date().toISOString(),
    updatedAt: o.updatedAt || existing?.updatedAt || o.createdAt || new Date().toISOString(),
    completedAt: o.completedAt || existing?.completedAt,
    items: (Array.isArray(o.items) && o.items.length > 0)
      ? o.items.map((it: BackendOrderItemDto, idx: number) => ({
          orderItemId: it.orderItemId || idx + 1,
          variantId: it.variantId || idx + 1,
          productId: it.productId || idx + 1,
          productNameSnapshot: it.productNameSnapshot || it.productName || 'Sản phẩm',
          skuSnapshot: it.skuSnapshot || it.sku || '',
          colorSnapshot: it.colorSnapshot || it.color || '',
          romSnapshot: formatOrderRom(it),
          unitPrice: Number(it.unitPrice || 0),
          quantity: Number(it.quantity || 1),
          lineTotal: Number(it.lineTotal ?? ((it.unitPrice || 0) * (it.quantity || 1))),
          imageUrl: it.imageUrl || '/assets/products/iphone-16-pro-max.png',
        }))
      : (existing?.items || []),
    statusHistory: (Array.isArray(o.statusHistory) && o.statusHistory.length > 0)
      ? o.statusHistory.map((h: BackendStatusHistoryDto) => ({
          status: (h.status as OrderStatus) || 'WAITING_CONFIRMATION',
          time: (h.time || h.changedAt)
            ? new Date(h.time || h.changedAt || '').toLocaleString('vi-VN')
            : new Date().toLocaleString('vi-VN'),
          note: h.note || h.description || '',
        }))
      : (existing?.statusHistory || []),
  };
};

export const orderService = {
  /**
   * API 8.1: POST /api/v1/orders
   * Đặt hàng Checkout (Tạo Phiếu MB01 & Giữ Chỗ Tồn Kho)
   */
  async createOrder(payload: CreateOrderPayload, _userRole = 'CUSTOMER', _userName = 'Khách hàng', idempotencyKey?: string): Promise<OrderResponse> {
    try {
      const normalizedPayload = {
        ...payload,
        paymentMethod: payload.paymentMethod === 'SIMULATED_TRANSFER' ? 'BANK_TRANSFER' : payload.paymentMethod,
      };
      const key =
        idempotencyKey ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `order-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`);
      const response = await apiClient.post<ApiEnvelope<OrderResponse>>('/orders', normalizedPayload, {
        headers: { 'Idempotency-Key': key }
      });
      const d = response.data?.data;
      if (!d) {
        throw new Error('Phản hồi tạo đơn hàng từ máy chủ không hợp lệ!');
      }
      return {
        orderId: d.orderId,
        orderCode: d.orderCode,
        status: (d.status as OrderStatus) || 'WAITING_CONFIRMATION',
        totalAmount: d.totalAmount,
        paymentDeadline: d.paymentDeadline,
        remainingSeconds: typeof d.remainingSeconds === 'number' ? d.remainingSeconds : undefined,
        createdAt: d.createdAt || new Date().toISOString(),
      };
    } catch (err: unknown) {
      throw new Error(extractErrorMessage(err, 'Không kết nối được máy chủ để đặt hàng. Vui lòng thử lại!'));
    }
  },

  /**
   * API 8.2: GET /api/v1/orders/my-orders
   * Khách hàng tra cứu lịch sử mua hàng cá nhân
   */
  async getMyOrders(params?: { page?: number; size?: number; status?: string }): Promise<OrderDetail[]> {
    const page = params?.page || 1;
    const size = params?.size || 10;
    const status = params?.status || 'ALL';

    try {
      const res = await apiClient.get<
        ApiEnvelope<{
          content: BackendOrderDto[];
          totalElements: number;
        }>
      >('/orders/my-orders', {
        params: { page, size, status: status === 'ALL' ? undefined : status }
      });

      if (res.data?.data?.content) {
        return res.data.data.content.map((o: BackendOrderDto) => mapBackendOrderToFrontend(o));
      }
      return [];
    } catch (err) {
      console.error('[orderService.getMyOrders] Failed to fetch orders from backend', err);
      throw err;
    }
  },

  /**
   * API 8.3: GET /api/v1/orders/{orderCode}
   * Chi tiết đơn hàng theo mã đơn
   */
  async getOrderByCode(orderCode: string): Promise<OrderDetail | null> {
    const clean = orderCode.trim().replace(/^#/, '');

    try {
      const res = await apiClient.get<ApiEnvelope<BackendOrderDto>>(`/orders/${encodeURIComponent(clean)}`);
      if (res.data?.data) {
        return mapBackendOrderToFrontend(res.data.data);
      }
      return null;
    } catch (err) {
      console.error(`[orderService.getOrderByCode] Failed to get order ${orderCode}`, err);
      return null;
    }
  },

  /**
   * API 8.4: POST /api/v1/orders/{orderCode}/cancel
   * Khách hàng hủy đơn & Giải phóng kho tự động
   */
  async cancelOrder(
    orderIdOrCode: number | string,
    reason: string,
    _performedBy = 'Khách hàng',
    bankInfo?: { bankName?: string; accountNumber?: string; accountHolder?: string }
  ): Promise<boolean> {
    const clean = String(orderIdOrCode).trim().replace(/^#/, '');

    try {
      const payload: {
        reason: string;
        bankInfo?: { bankName?: string; accountNumber?: string; accountHolder?: string };
      } = { reason };
      if (bankInfo && (bankInfo.bankName || bankInfo.accountNumber || bankInfo.accountHolder)) {
        payload.bankInfo = bankInfo;
      }
      const res = await apiClient.post<{ success: boolean; message: string }>(
        `/orders/${encodeURIComponent(clean)}/cancel`,
        payload
      );
      return res.data?.success ?? true;
    } catch (err: unknown) {
      console.error('[orderService.cancelOrder] Backend failed', err);
      throw new Error(extractErrorMessage(err, 'Hủy đơn hàng thất bại'));
    }
  },

  /**
   * API 8.5: GET /api/v1/admin/orders
   * Quản trị danh sách đơn hàng & Pipeline Funnel
   */
  async getAdminOrders(params?: {
    page?: number;
    size?: number;
    status?: string;
    paymentStatus?: string;
  }): Promise<AdminOrdersPageResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;
    const status = params?.status || 'ALL';
    const paymentStatus = params?.paymentStatus || 'ALL';

    try {
      const res = await apiClient.get<
        ApiEnvelope<{
          content: BackendOrderDto[];
          page?: number;
          size?: number;
          totalElements?: number;
          totalPages?: number;
          hasNext?: boolean;
          pipelineSummary?: OrderPipelineSummary;
        }>
      >('/admin/orders', {
        params: {
          page,
          size,
          status: status === 'ALL' ? undefined : status,
          paymentStatus: paymentStatus === 'ALL' ? undefined : paymentStatus,
        }
      });

      if (res.data?.data?.content) {
        const d = res.data.data;
        const mappedContent: OrderDetail[] = d.content.map((o: BackendOrderDto) => {
          const mapped = mapBackendOrderToFrontend(o);
          const effectiveStatus: OrderStatus = (o.status as OrderStatus) || 'WAITING_CONFIRMATION';
          return {
            ...mapped,
            status: effectiveStatus,
            statusHistory: mapped.statusHistory.length > 0 ? mapped.statusHistory : [{
              status: effectiveStatus,
              time: new Date(o.createdAt || Date.now()).toLocaleString('vi-VN'),
              note: o.itemsSummary || 'Khởi tạo đơn hàng thành công'
            }]
          };
        });

        return {
          content: mappedContent,
          page: d.page || page,
          size: d.size || size,
          totalElements: d.totalElements || mappedContent.length,
          totalPages: d.totalPages || 1,
          hasNext: d.hasNext ?? false,
          pipelineSummary: d.pipelineSummary
        };
      }
      throw new Error('Không thể tải danh sách đơn hàng từ máy chủ');
    } catch (err) {
      console.error('[orderService.getAdminOrders] Failed to load orders from backend', err);
      throw err;
    }
  },

  /**
   * API 8.6: POST /api/v1/admin/orders/{id}/confirm
   * Duyệt đơn hàng (Phiếu MB02) & Tự động khởi tạo vận đơn
   */
  async confirmOrder(orderId: number, payload?: { carrier?: string; note?: string }): Promise<OrderActionResult> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/confirm`,
        {
          carrier: payload?.carrier || 'Giao Hàng Nhanh (GHN)',
          note: payload?.note || 'Duyệt xác nhận đơn hàng MB02 và tự động tạo vận đơn'
        }
      );

      return {
        success: res.data?.success ?? true,
        message: res.data?.message || 'Đã duyệt xác nhận đơn hàng MB02 thành công!',
        data: res.data?.data
      };
    } catch (err: unknown) {
      console.error(`[orderService.confirmOrder] Backend failed for order ${orderId}`, err);
      throw new Error(extractErrorMessage(err, 'Không thể duyệt đơn hàng'));
    }
  },

  /**
   * POST /api/v1/admin/orders/{id}/prepare
   * Chuyển trạng thái sang Đang chuẩn bị hàng (PREPARING) & Đẩy sang Vận đơn
   */
  async prepareOrder(orderId: number): Promise<OrderActionResult> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/prepare`
      );
      return {
        success: res.data?.success ?? true,
        message: res.data?.message || 'Đã chuyển đơn hàng sang trạng thái Đang chuẩn bị hàng!',
        data: res.data?.data
      };
    } catch (err: unknown) {
      console.error(`[orderService.prepareOrder] Backend failed for order ${orderId}`, err);
      throw new Error(extractErrorMessage(err, 'Không thể chuyển sang trạng thái Đang chuẩn bị hàng'));
    }
  },

  /**
   * API 8.7: POST /api/v1/admin/orders/{id}/pack-export
   * Đóng gói & Xuất kho vật lý (Phiếu MB03 - Bàn giao vận chuyển)
   */
  async packExportOrder(orderId: number, payload?: {
    packageWeightGrams?: number;
    exportNote?: string;
    assignedShipper?: string;
  }): Promise<OrderActionResult> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/pack-export`,
        {
          packageWeightGrams: payload?.packageWeightGrams || 650,
          exportNote: payload?.exportNote || 'Đã dán niêm phong bảo hành và bọc bóng khí 4 lớp',
          assignedShipper: payload?.assignedShipper || 'Tài xế GHN'
        }
      );

      return {
        success: res.data?.success ?? true,
        message: res.data?.message || 'Hoàn tất đóng gói và xuất kho MB03 thành công!',
        data: res.data?.data
      };
    } catch (err: unknown) {
      console.error(`[orderService.packExportOrder] Backend failed for order ${orderId}`, err);
      throw new Error(extractErrorMessage(err, 'Không thể đóng gói và xuất kho'));
    }
  },

  /**
   * API 9.1: Tra cứu hành trình vận chuyển Public theo Mã vận đơn hoặc Mã đơn hàng
   */
  async trackOrder(orderCode: string, _phone?: string): Promise<OrderDetail | null> {
    const clean = orderCode.trim().replace(/^#/, '');

    // 1. Thử gọi API 9.1: GET /api/v1/shipments/track/{trackingCode}
    try {
      const trackRes = await apiClient.get<ApiEnvelope<BackendShipmentTrackDto>>(
        `/shipments/track/${encodeURIComponent(clean)}`
      );
      if (trackRes.data?.data) {
        const d = trackRes.data.data;
        const statusMap: Record<string, OrderStatus> = {
          READY_TO_PICK: 'PREPARING',
          PICKED: 'PICKED_UP',
          IN_TRANSIT: 'SHIPPING',
          DELIVERED: 'COMPLETED',
          FAILED_DELIVERY: 'CANCELLED',
          CANCELLED: 'CANCELLED',
        };

        // Nếu user đang đăng nhập, ưu tiên ghép đủ dữ liệu đơn hàng thật (giá tiền + returnStatus) từ API 8.3
        const fullOrder = await this.getOrderByCode(d.orderCode || clean);
        if (fullOrder) {
          return {
            ...fullOrder,
            trackingCode: d.trackingCode || fullOrder.trackingCode,
            carrier: d.carrier || fullOrder.carrier,
          };
        }

        const mappedOrder: OrderDetail = {
          orderId: d.shipmentId || 1,
          orderCode: d.orderCode || clean,
          trackingCode: d.trackingCode,
          carrier: d.carrier,
          status: statusMap[d.status || ''] || (d.status as OrderStatus) || 'SHIPPING',
          recipientName: d.recipientName || 'Khách hàng',
          recipientPhone: d.recipientPhone || '',
          shippingAddress: d.shippingAddress || '',
          paymentMethod: 'COD',
          paymentStatus: d.status === 'DELIVERED' ? 'PAID' : 'UNPAID',
          shippingFee: 0,
          subtotal: 0,
          voucherDiscount: 0,
          totalAmount: 0,
          cancelReason: d.status === 'FAILED_DELIVERY' ? 'Giao hàng thất bại' : undefined,
          createdAt: d.timeline?.[0]?.time || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          items: d.items?.map((it, idx) => ({
            orderItemId: idx + 1,
            variantId: idx + 1,
            productId: idx + 1,
            productNameSnapshot: it.productName || 'Sản phẩm',
            skuSnapshot: it.color || 'Tiêu chuẩn',
            colorSnapshot: it.color || '',
            romSnapshot: '',
            unitPrice: 0,
            quantity: it.quantity || 1,
            lineTotal: 0,
            imageUrl: '',
          })) || [],
          statusHistory: d.timeline?.map((t) => ({
            time: new Date(t.time || Date.now()).toLocaleString('vi-VN', {
              hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
            }),
            status: statusMap[t.status || ''] || 'SHIPPING',
            note: t.description || t.status || '',
          })) || []
        };
        return mappedOrder;
      }
    } catch {
      // Fallback API 8.3
    }

    // 2. Thử gọi API 8.3: GET /api/v1/orders/{orderCode}
    try {
      const orderRes = await this.getOrderByCode(clean);
      if (orderRes) return orderRes;
    } catch {
      // Ignored
    }

    return null;
  },

  async getAllOrders(): Promise<OrderDetail[]> {
    return this.getMyOrders();
  },

  async requestReturn(
    orderId: number,
    reason: string,
    bankInfo?: { bankName?: string; accountNumber?: string; accountHolder?: string },
    items?: Array<{ variantId?: number; productName: string; sku: string; quantity: number; unitPrice: number }>
  ): Promise<{ success: boolean; message: string }> {
    return returnService.createReturnRequest({ orderId, reason, bankInfo, items });
  },

  /**
   * API 8.5: POST /api/v1/orders/{id}/notify-payment
   * Khách hàng xác nhận đã chuyển khoản thành công
   */
  async customerNotifyPayment(orderId: number, note?: string): Promise<{ success: boolean; data?: Record<string, unknown>; message?: string }> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/orders/${orderId}/notify-payment`,
        null,
        { params: { note } }
      );
      return res.data;
    } catch (err: unknown) {
      console.error('[orderService.customerNotifyPayment] failed', err);
      return {
        success: false,
        message: extractErrorMessage(err, 'Không kết nối được máy chủ để xác nhận chuyển khoản. Vui lòng thử lại!')
      };
    }
  },

  /**
   * API 8.8: POST /api/v1/admin/orders/{id}/confirm-payment
   * Admin / Staff duyệt xác nhận đã nhận tiền chuyển khoản
   */
  async adminConfirmPayment(orderId: number, note?: string): Promise<{ success: boolean; data?: Record<string, unknown>; message?: string }> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/confirm-payment`,
        null,
        { params: { note } }
      );
      return res.data;
    } catch (err: unknown) {
      console.error('[orderService.adminConfirmPayment] failed', err);
      return {
        success: false,
        message: extractErrorMessage(err, 'Không kết nối được máy chủ để xác nhận thanh toán. Vui lòng thử lại!')
      };
    }
  },

  /**
   * API 8.10: POST /api/v1/admin/orders/{id}/resolve-refund
   * Admin / Staff xử lý hoàn tiền cho đơn đã hủy (REFUND_PENDING -> REFUNDED / CANCELLED)
   */
  async adminResolveRefund(
    orderId: number,
    payload: { approved: boolean; transactionRef?: string; note?: string }
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message?: string }> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/resolve-refund`,
        payload
      );
      return res.data;
    } catch (err: unknown) {
      console.error('[orderService.adminResolveRefund] failed', err);
      return {
        success: false,
        message: extractErrorMessage(err, 'Lỗi khi xử lý hoàn tiền từ máy chủ')
      };
    }
  },

  /**
   * API 8.9: Xác nhận nhận hàng hoàn kho & Hoàn tất hủy đơn (STAFF / ADMIN)
   */
  async receiveReturnOrder(
    orderId: number,
    note?: string,
    condition: 'INTACT' | 'DAMAGED' = 'INTACT'
  ): Promise<{ success: boolean; data?: Record<string, unknown>; message?: string }> {
    try {
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
        `/admin/orders/${orderId}/receive-return`,
        null,
        { params: { note, condition } }
      );
      return res.data;
    } catch (err: unknown) {
      console.error('[orderService.receiveReturnOrder] backend failed', err);
      return {
        success: false,
        message: extractErrorMessage(err, 'Lỗi khi nhận hàng hoàn kho từ máy chủ')
      };
    }
  }
};
