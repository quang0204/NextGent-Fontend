import { apiClient } from './apiClient';
import { PortalInventoryItem, StockAdjustmentRecord, StockMovementRecord } from '../types/portal';
import { sharedStore } from './sharedStore';

export interface InventorySummary {
  totalOnHand: number;
  totalReserved: number;
  totalAvailable: number;
  lowStockCount: number;
}

export interface InventoryPageResponse {
  content: PortalInventoryItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  summary?: InventorySummary;
}

export interface StockAdjustmentPayload {
  variantId?: number;
  sku?: string;
  actualCount: number;
  reason: string;
}

export interface StockAdjustmentCreatedData {
  adjustmentId: number;
  formCode: string;
  variantId: number;
  sku: string;
  productName: string;
  qtyBefore: number;
  qtyActual: number;
  quantityChange: number;
  reservedQty: number;
  availableQty: number;
  reason?: string;
  performedBy?: string;
  performedAt?: string;
  createdAt?: string;
}

export interface InventoryTransactionsResponse {
  content: StockMovementRecord[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface LowStockAlertItem {
  variantId: number;
  productId: number;
  productName: string;
  sku: string;
  color: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  minThreshold: number;
  deficit: number;
  status: string;
  recommendImportQty: number;
}

export interface LowStockPageResponse {
  content: LowStockAlertItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export const inventoryService = {
  /**
   * API 5.1: GET /api/v1/admin/inventories
   * Bảng theo dõi tồn kho biến thể SKU & Khối summary
   */
  async getInventories(params?: {
    page?: number;
    size?: number;
    keyword?: string;
    status?: 'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | string;
    lowStockOnly?: boolean;
  }): Promise<InventoryPageResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;
    const keyword = params?.keyword || undefined;
    const status = params?.status || 'ALL';
    const lowStockOnly = params?.lowStockOnly ?? false;

    const res = await apiClient.get<{
      success: boolean;
      data: InventoryPageResponse;
    }>('/admin/inventories', {
      params: {
        page,
        size,
        ...(keyword ? { keyword } : {}),
        status,
        lowStockOnly,
      },
    });

    if (res.data?.data?.content) {
      return res.data.data;
    }
    throw new Error('Dữ liệu danh sách tồn kho từ máy chủ không hợp lệ.');
  },

  /**
   * API 5.3: POST /api/v1/admin/inventories/adjustments
   * Lập phiếu kiểm kê MB05 & Cân đối tồn kho
   */
  async createStockAdjustment(payload: StockAdjustmentPayload): Promise<{
    success: boolean;
    message: string;
    data?: StockAdjustmentCreatedData;
  }> {
    // 1. Thử gửi lên Backend trước
    try {
      const res = await apiClient.post<{
        success: boolean;
        statusCode: number;
        message: string;
        data: StockAdjustmentCreatedData;
      }>('/admin/inventories/adjustments', payload);

      if (res.data?.data) {
        const d = res.data.data;
        const targetSku = d.sku || payload.sku || '';

        // Ghi nhận trực tiếp vào sharedStore
        sharedStore.createStockAdjustment(
          targetSku,
          d.qtyActual,
          payload.reason,
          d.performedBy || 'Nguyễn Thanh Hùng (Thủ kho)'
        );

        return {
          success: true,
          message: res.data.message || 'Lập phiếu kiểm kê MB05 và cân đối tồn kho thành công!',
          data: d,
        };
      }
    } catch (error: any) {
      console.warn('[inventoryService.createStockAdjustment] Backend failed', error);
      return {
        success: false,
        message:
          error?.response?.data?.message ||
          error?.message ||
          'Không thể lập phiếu kiểm kê trên máy chủ.',
      };
    }

    return {
      success: false,
      message: 'Máy chủ không trả về dữ liệu phiếu kiểm kê.',
    };
  },

  /**
   * API 5.4: GET /api/v1/admin/inventories/transactions
   * Sổ cái biến động kho bất biến
   */
  async getTransactions(params?: {
    page?: number;
    size?: number;
    formCode?: string;
    txnType?: 'IMPORT' | 'EXPORT' | 'ADJUST' | 'ADJUSTMENT' | 'RETURN' | string;
    startDate?: string;
    endDate?: string;
  }): Promise<InventoryTransactionsResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;

    const res = await apiClient.get<{
      success: boolean;
      data: InventoryTransactionsResponse;
    }>('/admin/inventories/transactions', {
      params: {
        page,
        size,
        ...(params?.formCode ? { formCode: params.formCode } : {}),
        ...(params?.txnType ? { txnType: params.txnType } : {}),
        ...(params?.startDate ? { startDate: params.startDate } : {}),
        ...(params?.endDate ? { endDate: params.endDate } : {}),
      },
    });

    if (res.data?.data?.content) {
      return res.data.data;
    }
    throw new Error('Dữ liệu biến động kho từ máy chủ không hợp lệ.');
  },

  /**
   * API 5.5: GET /api/v1/admin/inventories/low-stock
   * Cảnh báo tồn kho dưới ngưỡng an toàn & đề xuất nhập hàng
   */
  async getLowStock(params?: { page?: number; size?: number }): Promise<LowStockPageResponse> {
    const page = params?.page || 1;
    const size = params?.size || 10;

    const res = await apiClient.get<{
      success: boolean;
      data: LowStockPageResponse;
    }>('/admin/inventories/low-stock', {
      params: { page, size },
    });

    if (res.data?.data?.content) {
      return res.data.data;
    }
    throw new Error('Dữ liệu cảnh báo tồn kho từ máy chủ không hợp lệ.');
  },
};
