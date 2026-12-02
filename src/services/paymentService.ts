import { apiClient } from './apiClient';
import { sharedStore } from './sharedStore';

export interface CreatePaymentIntentPayload {
  orderId: number;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  note?: string;
}

export interface PaymentIntentData {
  paymentId: number;
  orderId: number;
  orderCode: string;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  amount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'CANCELLED';
  transactionRef: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  bankBranch?: string;
  transferContent?: string;
  qrContent?: string;
  message?: string;
  expiresAt?: string;
  paymentDeadline?: string;
  remainingSeconds?: number;
  serverTime?: string;
  demoEnabled?: boolean;
  createdAt: string;
}

export interface SimulateCallbackPayload {
  transactionRef: string;
  success: boolean;
  amount?: number;
  note?: string;
}

export interface SimulateCallbackData {
  paymentId: number;
  transactionRef: string;
  status: 'SUCCESS' | 'FAILED';
  orderId: number;
  orderCode: string;
  orderPaymentStatus: 'PAID' | 'UNPAID';
  paidAt?: string;
  message: string;
}

export interface AdminPaymentItem {
  paymentId: number;
  orderId: number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: 'BANK_TRANSFER' | 'COD' | string;
  amount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'CANCELLED';
  transactionRef: string;
  paidAt?: string;
  createdAt: string;
}

export interface AdminPaymentsResponse {
  items: AdminPaymentItem[];
  pageInfo: {
    page: number;
    size: number;
    totalPages: number;
    totalElements: number;
    hasNext: boolean;
  };
}

export interface PaymentSummaryResponse {
  fromDate?: string;
  toDate?: string;
  totalTransactions: number;
  successTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  totalCollected: number;
  totalPending: number;
  totalRefunded: number;
  collectedByMethod: {
    BANK_TRANSFER?: number;
    COD?: number;
    [key: string]: number | undefined;
  };
}

export const paymentService = {
  /**
   * API 10.1: POST /api/v1/payments/create-intent
   * Tạo yêu cầu thanh toán (Client - Auth)
   */
  async createPaymentIntent(payload: CreatePaymentIntentPayload): Promise<PaymentIntentData> {
    try {
      const res = await apiClient.post<{
        success: boolean;
        data: PaymentIntentData;
      }>('/payments/create-intent', payload);

      if (res.data?.data) {
        return res.data.data;
      }
      throw new Error('Không nhận được thông tin thanh toán từ máy chủ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể khởi tạo phiên thanh toán. Vui lòng thử lại sau.'
      );
    }
  },

  /**
   * API 10.2: POST /api/v1/payments/simulate-callback
   * Xác nhận chuyển khoản mô phỏng (Webhook / Admin)
   */
  async simulateCallback(payload: SimulateCallbackPayload): Promise<SimulateCallbackData> {
    try {
      const res = await apiClient.post<{
        success: boolean;
        data: SimulateCallbackData;
      }>('/payments/simulate-callback', payload);

      if (res.data?.data) {
        const d = res.data.data;
        // Cập nhật trạng thái thanh toán sang PAID trong sharedStore
        const order = sharedStore.getOrderByCode(d.orderCode) || sharedStore.getOrderById(d.orderId);
        if (order) {
          order.paymentStatus = 'PAID';
          if (order.status === 'PENDING_PAYMENT') {
            sharedStore.transitionOrderStatus(order.orderId, 'WAITING_CONFIRMATION', {
              performedBy: 'Hệ thống thanh toán tự động (Webhook)',
              reason: payload.note || 'Xác nhận chuyển khoản thành công',
            });
          }
        }
        return d;
      }
      throw new Error('Không nhận được phản hồi xác nhận thanh toán từ máy chủ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể xử lý callback thanh toán từ máy chủ.'
      );
    }
  },

  /**
   * API POST /api/v1/payments/{paymentId}/simulate-success
   * Mô phỏng khách hàng thanh toán chuyển khoản thành công
   */
  async simulateSuccess(paymentId: number): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{
      success: boolean;
      data: SimulateCallbackData;
    }>(`/payments/${paymentId}/simulate-success`);
    if (res.data?.data) {
      const d = res.data.data;
      const order = sharedStore.getOrderByCode(d.orderCode) || sharedStore.getOrderById(d.orderId);
      if (order) {
        order.paymentStatus = 'PAID';
        if (order.status === 'PENDING_PAYMENT') {
          sharedStore.transitionOrderStatus(order.orderId, 'WAITING_CONFIRMATION', {
            performedBy: 'Hệ thống thanh toán tự động (Simulate Success)',
            reason: 'Khách hàng thanh toán qua QR',
          });
        }
      }
      return d;
    }
    throw new Error('Không nhận được phản hồi từ máy chủ thanh toán');
  },

  /**
   * API POST /api/v1/payments/{paymentId}/simulate-failure
   * Mô phỏng khách hàng thanh toán chuyển khoản thất bại / hủy
   */
  async simulateFailure(paymentId: number, reason?: string): Promise<SimulateCallbackData> {
    const res = await apiClient.post<{
      success: boolean;
      data: SimulateCallbackData;
    }>(`/payments/${paymentId}/simulate-failure`, null, {
      params: { reason: reason || 'Khách hàng hủy thanh toán' }
    });
    if (res.data?.data) {
      const d = res.data.data;
      const order = sharedStore.getOrderByCode(d.orderCode) || sharedStore.getOrderById(d.orderId);
      if (order) {
        order.paymentStatus = 'FAILED';
      }
      return d;
    }
    throw new Error('Không nhận được phản hồi từ máy chủ thanh toán');
  },

  /**
   * API 10.3: GET /api/v1/admin/payments
   * Sổ cái thu chi & đối soát giao dịch (Portal - STAFF / ADMIN)
   */
  async getAdminPayments(params?: {
    page?: number;
    size?: number;
    status?: string;
    method?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<AdminPaymentsResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;

    try {
      const res = await apiClient.get<{
        success: boolean;
        data: AdminPaymentsResponse;
      }>('/admin/payments', {
        params: {
          page,
          size,
          status: params?.status && params.status !== 'ALL' ? params.status : undefined,
          method: params?.method && params.method !== 'ALL' ? params.method : undefined,
          search: params?.search || undefined,
          fromDate: params?.fromDate || undefined,
          toDate: params?.toDate || undefined,
        },
      });

      if (res.data?.data?.items) {
        return res.data.data;
      }
      throw new Error('Dữ liệu danh sách giao dịch thanh toán từ máy chủ không hợp lệ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể tải danh sách giao dịch thanh toán từ máy chủ.'
      );
    }
  },

  /**
   * API 10.4: GET /api/v1/admin/payments/summary
   * Báo cáo tổng hợp đối soát tài chính (Portal - STAFF / ADMIN)
   */
  async getPaymentSummary(params?: { fromDate?: string; toDate?: string }): Promise<PaymentSummaryResponse> {
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: PaymentSummaryResponse;
      }>('/admin/payments/summary', {
        params: {
          fromDate: params?.fromDate || undefined,
          toDate: params?.toDate || undefined,
        },
      });

      if (res.data?.data) {
        return res.data.data;
      }
      throw new Error('Dữ liệu báo cáo tổng hợp thanh toán từ máy chủ không hợp lệ.');
    } catch (error: unknown) {
      const errObj = error as { response?: { data?: { message?: string } }; message?: string };
      throw new Error(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể tải báo cáo tổng hợp thanh toán từ máy chủ.'
      );
    }
  },
};
