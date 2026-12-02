import { apiClient } from './apiClient';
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

const RETURN_INSPECT_CACHE_KEY = 'ng_return_inspect_cache';

const getInspectCache = (): Record<number, { status: string; inspectionResult: string; inspectedBy: string; inspectedAt: string }> => {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(RETURN_INSPECT_CACHE_KEY) : null;
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveInspectCache = (id: number, entry: { status: string; inspectionResult: string; inspectedBy: string; inspectedAt: string } | null) => {
  try {
    if (typeof window === 'undefined') return;
    const cache = getInspectCache();
    if (entry) cache[id] = entry;
    else delete cache[id];
    localStorage.setItem(RETURN_INSPECT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
};

const mapReturnOrderItems = (rawItems: any[]) =>
  (rawItems || []).map((it: any) => ({
    variantId: it.variantId,
    productName: it.productName || it.productNameSnapshot || 'Sản phẩm',
    sku: it.sku || it.skuSnapshot || '',
    quantity: Number(it.quantity || 1),
    unitPrice: Number(it.unitPrice || 0),
  }));

type InspectCacheMap = Record<
  number,
  { status: string; inspectionResult: string; inspectedBy: string; inspectedAt: string }
>;

const mapApiReturnItem = (it: any, inspectCache: InspectCacheMap = {}): PortalReturnRequest => {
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

  const cachedInspect =
    it.status === 'PENDING' && !it.inspectionResult ? inspectCache[it.returnId] : undefined;
  if (it.status !== 'PENDING' && inspectCache[it.returnId]) {
    saveInspectCache(it.returnId, null);
  }

  const refundAmount =
    it.refundAmount !== null && it.refundAmount !== undefined
      ? Number(it.refundAmount)
      : undefined;

  return {
    returnId: it.returnId,
    orderId: it.orderId,
    orderCode: it.orderCode,
    userId: it.customer?.userId || it.userId || 101,
    requestedBy: it.customer?.fullName || it.requestedBy || 'Khách hàng',
    phone: it.customer?.phone || it.phone || '',
    reason: it.reason,
    status: (cachedInspect?.status || it.status) as PortalReturnRequest['status'],
    inspectionResult: it.inspectionResult || cachedInspect?.inspectionResult,
    inspectedBy: it.inspectedBy || cachedInspect?.inspectedBy,
    inspectedAt: it.inspectedAt || cachedInspect?.inspectedAt,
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

const normalizeReturnImageMimeType = (file: File): string => {
  const raw = (file.type || '').trim().toLowerCase().split(';')[0].trim();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (raw) return raw;
  const ext = (file.name || '').split('.').pop()?.trim().toLowerCase();
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    default:
      return 'image/jpeg';
  }
};

export const returnService = {
  /**
   * Tải ảnh chứng minh tình trạng sản phẩm đổi trả lên MinIO trước khi gửi API 11.1:
   * 1) POST /storage/presigned-urls (storageType = RETURNS)
   * 2) PUT từng ảnh lên uploadUrl
   * 3) POST /storage/confirm để lấy URL bền vững & uploadId
   */
  async uploadReturnEvidenceImages(
    files: File[]
  ): Promise<{ urls: string[]; uploadIds: string[] }> {
    if (files.length === 0) {
      return { urls: [], uploadIds: [] };
    }

    const normalizedContentTypes = files.map(normalizeReturnImageMimeType);
    let items: Array<{
      uploadId: string;
      uploadUrl: string;
      objectKey: string;
      contentType?: string;
      requiredHeaders?: Record<string, string>;
    }> = [];
    try {
      const presignedRes = await apiClient.post<{
        success: boolean;
        message?: string;
        data: Array<{
          uploadId: string;
          uploadUrl: string;
          objectKey: string;
          contentType?: string;
          requiredHeaders?: Record<string, string>;
        }>;
      }>('/storage/presigned-urls', {
        storageType: 'RETURNS',
        files: files.map((f, idx) => ({
          fileName: f.name || `return-evidence-${Date.now()}.jpg`,
          contentType: normalizedContentTypes[idx],
          fileSize: f.size,
        })),
      });
      items = presignedRes.data?.data || [];
    } catch (err: any) {
      throw new Error(
        err?.response?.data?.message ||
          err?.message ||
          'Không thể khởi tạo phiên tải ảnh chứng minh.'
      );
    }

    if (items.length !== files.length) {
      throw new Error('Không nhận đủ liên kết tải ảnh chứng minh từ máy chủ.');
    }

    const urls: string[] = [];
    const uploadIds: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const item = items[i];
      if (!item?.uploadUrl || !item?.uploadId) {
        throw new Error('Máy chủ trả về liên kết tải ảnh không hợp lệ.');
      }

      const uploadContentType =
        item.requiredHeaders?.['Content-Type'] ||
        item.requiredHeaders?.['content-type'] ||
        item.contentType ||
        normalizedContentTypes[i];

      let putRes: Response;
      try {
        putRes = await fetch(item.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': uploadContentType },
          body: files[i],
        });
      } catch (err) {
        console.warn(
          '[returnService.uploadReturnEvidenceImages] PUT lên MinIO lỗi',
          item.uploadUrl?.split('?')[0],
          err
        );
        throw new Error(
          `Không kết nối được máy chủ lưu ảnh để tải "${files[i].name}". Vui lòng thử lại.`
        );
      }
      if (!putRes.ok) {
        console.warn('[returnService.uploadReturnEvidenceImages] MinIO từ chối', putRes.status);
        throw new Error(`Tải ảnh "${files[i].name}" lên thất bại (HTTP ${putRes.status}).`);
      }

      try {
        const confirmRes = await apiClient.post<{
          success: boolean;
          message?: string;
          data?: {
            uploadId?: string;
            objectKey?: string;
            accessUrl?: string;
            imageUrl?: string;
            canonicalUrl?: string;
          };
        }>('/storage/confirm', {
          uploadId: item.uploadId,
          objectKey: item.objectKey,
        });

        const confirmData = confirmRes.data?.data;
        const resolvedUrl =
          confirmData?.imageUrl || confirmData?.canonicalUrl || confirmData?.accessUrl;
        if (!resolvedUrl) {
          throw new Error(`Không nhận được đường dẫn ảnh sau khi xác nhận "${files[i].name}".`);
        }

        urls.push(resolvedUrl);
        uploadIds.push(confirmData?.uploadId || item.uploadId);
      } catch (err: any) {
        throw new Error(
          err?.response?.data?.message ||
            err?.message ||
            `Xác nhận ảnh "${files[i].name}" thất bại.`
        );
      }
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
        const inspectCache = getInspectCache();
        const mappedItems: PortalReturnRequest[] = (d.items || []).map((it) =>
          mapApiReturnItem(it, inspectCache)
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

      if (payload.status === 'INSPECTING') {
        saveInspectCache(id, {
          status: 'INSPECTING',
          inspectionResult: payload.inspectionResult,
          inspectedBy: res.data?.data?.inspectedBy || 'Nhân viên kỹ thuật',
          inspectedAt: res.data?.data?.inspectedAt || new Date().toISOString(),
        });
      } else {
        saveInspectCache(id, null);
      }

      return res.data;
    } catch (err: any) {
      console.error('[returnService.inspectReturn] Failed to inspect return', err);
      const msg = err.response?.data?.message || err.message || 'Lỗi khi xử lý kiểm định đổi trả';
      throw new Error(msg);
    }
  },
};
