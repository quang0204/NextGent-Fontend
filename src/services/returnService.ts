import { apiClient } from './apiClient';
import { storageService } from './storageService';
import { PortalReturnRequest } from '../types/portal';

export interface CreateReturnRequestPayload {
  orderId: number;
  reason: string;
  evidenceImages?: string[];
  evidenceUploadIds?: string[];
  bankInfo?: {
    bankName?: string;
    accountNumber?: string;
    accountHolder?: string;
  };
  items?: Array<{
    variantId?: number;
    productName: string;
    productNameSnapshot?: string;
    sku: string;
    skuSnapshot?: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export interface AdminReturnsQuery {
  page?: number;
  limit?: number;
  size?: number;
  status?: string;
  orderCode?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface AdminReturnsResponse {
  items: PortalReturnRequest[];
  summary: {
    totalPending: number;
    totalApproved: number;
    totalRejected: number;
  };
  pagination: {
    currentPage: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface InspectReturnPayload {
  status: 'INSPECTING' | 'APPROVED' | 'REJECTED';
  inspectionResult: string;
  refundAmount?: number;
  restockItems?: Array<{
    variantId: number;
    quantity: number;
  }>;
  rejectReason?: string;
}

const mapReturnOrderItems = (rawItems: any[]) =>
  (rawItems || []).map((it: any) => ({
    variantId: it.variantId,
    productName: it.productName || it.productNameSnapshot || 'Sản phẩm',
    sku: it.sku || it.skuSnapshot || '',
    quantity: Number(it.quantity || 1),
    unitPrice: Number(it.unitPrice || 0),
  }));

const mapApiReturnItem = (it: any): PortalReturnRequest => {
  let items = mapReturnOrderItems(it.items);

  // Lọc chính xác sản phẩm yêu cầu hoàn trả nếu là hoàn trả một phần:
  let isPartial = false;
  const reasonStr = it.reason || '';
  if (reasonStr.toLowerCase().includes('hoàn trả một phần')) {
    isPartial = true;
    const match = reasonStr.match(/\[Yêu cầu hoàn trả một phần:\s*([^\]]+)\]/i);
    const targetSegment = (match ? match[1] : reasonStr).toLowerCase();
    const filtered = items.filter((item) => {
      const name = (item.productName || '').toLowerCase();
      const sku = (item.sku || '').toLowerCase();
      const shortName = name.split('(')[0].trim().toLowerCase();
      return (
        (sku && targetSegment.includes(sku)) ||
        (name && targetSegment.includes(name)) ||
        (shortName.length > 3 && targetSegment.includes(shortName))
      );
    });
    if (filtered.length > 0) {
      items = filtered;
    }
  }

  const refundAmount =
    it.refundAmount !== null && it.refundAmount !== undefined
      ? Number(it.refundAmount)
      : undefined;

  return {
    returnId: it.returnId,
    orderId: it.orderId,
    orderCode: it.orderCode,
    userId: Number(it.customer?.userId ?? it.userId ?? 0),
    requestedBy: it.customer?.fullName || it.requestedBy || 'Khách hàng',
    phone: it.customer?.phone || it.phone || '',
    reason: it.reason,
    status: it.status as PortalReturnRequest['status'],
    inspectionResult: it.inspectionResult,
    inspectedBy: it.inspectedBy,
    inspectedAt: it.inspectedAt,
    refundAmount,
    orderTotalAmount: it.orderTotalAmount,
    rejectReason: it.rejectReason,
    bankInfo: it.bankInfo,
    createdAt: it.createdAt,
    evidenceImages: Array.isArray(it.evidenceImages) ? it.evidenceImages : [],
    isPartial,
    items,
  };
};

export const returnService = {
  /**
   * Tải ảnh chứng minh tình trạng sản phẩm đổi trả lên MinIO qua storageService trước khi gửi API 11.1
   */
  async uploadReturnEvidenceImages(
    files: File[]
  ): Promise<{ urls: string[]; uploadIds: string[] }> {
    if (files.length === 0) {
      return { urls: [], uploadIds: [] };
    }

    const urls: string[] = [];
    const uploadIds: string[] = [];

    for (const file of files) {
      const uploaded = await storageService.uploadImageFile({
        storageType: 'RETURNS',
        file,
        errorContext: 'ảnh chứng minh',
      });
      urls.push(uploaded.imageUrl);
      uploadIds.push(uploaded.uploadId);
    }

    return { urls, uploadIds };
  },

  /**
   * API 11.1: POST /api/v1/returns
   * Khách hàng tạo phiếu yêu cầu đổi trả (Client - Auth)
   */
  async createReturnRequest(payload: CreateReturnRequestPayload): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    const cleanedEvidenceImages = (payload.evidenceImages || [])
      .map((url) => url.trim())
      .filter(Boolean);
    if (cleanedEvidenceImages.length === 0) {
      return {
        success: false,
        message: 'Vui lòng tải lên ít nhất 1 hình ảnh chứng minh tình trạng sản phẩm!',
      };
    }

    try {
      const res = await apiClient.post<{
        success: boolean;
        message: string;
        data: any;
      }>('/returns', {
        orderId: payload.orderId,
        reason: payload.reason,
        evidenceImages: cleanedEvidenceImages,
        evidenceUploadIds:
          payload.evidenceUploadIds && payload.evidenceUploadIds.length > 0
            ? payload.evidenceUploadIds
            : undefined,
        bankInfo: payload.bankInfo,
        items: payload.items,
      });

      if (res.data?.success === false) {
        return {
          success: false,
          message: res.data?.message || 'Không thể gửi yêu cầu đổi trả lúc này',
          data: res.data?.data,
        };
      }

      return {
        success: true,
        message: res.data?.message || 'Gửi yêu cầu đổi trả thành công!',
        data: res.data?.data,
      };
    } catch (err: any) {
      console.error('[returnService.createReturnRequest] Backend error', err);
      const msg = err.response?.data?.message || err.message || 'Không thể gửi yêu cầu đổi trả lúc này';
      return {
        success: false,
        message: msg,
      };
    }
  },

  /**
   * GET /api/v1/returns/my-returns
   * Khách hàng lấy danh sách yêu cầu đổi trả cá nhân (Client - Auth)
   */
  async getMyReturns(): Promise<PortalReturnRequest[]> {
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: any[];
      }>('/returns/my-returns');

      const rawList = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray((res.data?.data as any)?.items)
          ? (res.data.data as any).items
          : [];
      return rawList.map((it: any) => mapApiReturnItem(it));
    } catch (err: any) {
      console.warn('[returnService.getMyReturns] Failed to fetch customer returns', err);
      return [];
    }
  },

  /**
   * API 11.2: GET /api/v1/admin/returns
   * Quản lý danh sách yêu cầu đổi trả (Portal - STAFF / ADMIN)
   */
  async getAdminReturns(query: AdminReturnsQuery = {}): Promise<AdminReturnsResponse> {
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: {
          items: any[];
          summary?: {
            totalPending: number;
            totalApproved: number;
            totalRejected: number;
          };
          pagination?: {
            currentPage: number;
            pageSize: number;
            totalItems: number;
            totalPages: number;
          };
        };
      }>('/admin/returns', { params: query });

      if (res.data?.data) {
        const d = res.data.data;
        const mappedItems: PortalReturnRequest[] = (d.items || []).map((it) =>
          mapApiReturnItem(it)
        );

        return {
          items: mappedItems,
          summary: d.summary || {
            totalPending: mappedItems.filter((r) => r.status === 'PENDING' || r.status === 'INSPECTING').length,
            totalApproved: mappedItems.filter((r) => r.status === 'APPROVED').length,
            totalRejected: mappedItems.filter((r) => r.status === 'REJECTED').length,
          },
          pagination: d.pagination || {
            currentPage: query.page || 1,
            pageSize: query.limit || 20,
            totalItems: mappedItems.length,
            totalPages: 1,
          },
        };
      }

      return {
        items: [],
        summary: { totalPending: 0, totalApproved: 0, totalRejected: 0 },
        pagination: { currentPage: 1, pageSize: 20, totalItems: 0, totalPages: 0 }
      };
    } catch (err: any) {
      console.error('[returnService.getAdminReturns] Failed to fetch returns from backend', err);
      throw err;
    }
  },

  /**
   * API 11.3: PUT /api/v1/admin/returns/{id}/inspect
   * Biên bản kiểm định ngoại quan & Hoàn kho MB04 (Portal - STAFF / ADMIN)
   */
  async inspectReturn(id: number, payload: InspectReturnPayload): Promise<any> {
    try {
      const res = await apiClient.put<{
        success: boolean;
        message: string;
        data: any;
      }>(`/admin/returns/${id}/inspect`, payload);

      return res.data;
    } catch (err: any) {
      console.error('[returnService.inspectReturn] Failed to inspect return', err);
      const msg = err.response?.data?.message || err.message || 'Lỗi khi xử lý kiểm định đổi trả';
      throw new Error(msg);
    }
  },
};
