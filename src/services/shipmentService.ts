import { apiClient } from './apiClient';
import { PortalShipment, ShipmentStatus } from '../types/portal';

export interface AdminShipmentsPageResponse {
  content: PortalShipment[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface AdminShipmentSummary {
  total: number;
  preparing: number;
  pickedUp: number;
  inTransit: number;
  delivered: number;
  failed: number;
  returned: number;
}

export interface UpdateShipmentStatusPayload {
  status: string;
  codCollected?: boolean;
  note?: string;
}

export interface FailDeliveryPayload {
  failReason: string;
  note?: string;
}

export interface ShipmentMutationResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

export const BE_TO_FE_SHIPMENT_STATUS: Record<string, ShipmentStatus> = {
  READY_TO_PICK: 'PREPARING',
  PICKED: 'PICKED_UP',
  FAILED_DELIVERY: 'DELIVERY_FAILED',
};

export const FE_TO_BE_SHIPMENT_STATUS: Record<string, string> = {
  PREPARING: 'READY_TO_PICK',
  PICKED_UP: 'PICKED',
  DELIVERY_FAILED: 'FAILED_DELIVERY',
};

export const mapShipmentStatus = (rawStatus?: string): ShipmentStatus => {
  if (!rawStatus) return 'PREPARING';
  return BE_TO_FE_SHIPMENT_STATUS[rawStatus] ?? (rawStatus as ShipmentStatus);
};

export const toBackendShipmentStatus = (feStatus?: string): string => {
  if (!feStatus || feStatus === 'ALL') return 'ALL';
  return FE_TO_BE_SHIPMENT_STATUS[feStatus] ?? feStatus;
};

export const mapAdminShipmentDto = (b: any): PortalShipment => ({
  shipmentId: b.shipmentId,
  orderId: b.orderId,
  orderCode: b.orderCode || `ORD-${b.orderId || b.shipmentId}`,
  carrier: b.carrier || 'Chưa phân bổ',
  trackingCode: b.trackingCode || `VĐ-${b.shipmentId}`,
  status: mapShipmentStatus(b.status),
  failReason: b.failReason,
  recipientName: b.recipientName || 'Khách hàng',
  recipientPhone: b.recipientPhone || 'N/A',
  shippingAddress: b.shippingAddress || 'Địa chỉ nhận hàng',
  codAmount:
    b.codAmount != null
      ? Number(b.codAmount)
      : b.paymentMethod === 'COD'
        ? Number(b.orderTotalAmount) || 0
        : 0,
  orderStatus: b.orderStatus,
  updatedBy: b.updatedBy,
  updatedAt: b.updatedAt,
});

export const shipmentService = {
  /**
   * API 9.2: GET /api/v1/admin/shipments
   * Lấy danh sách vận đơn phân trang (Portal - STAFF / ADMIN)
   */
  async getAdminShipments(params?: {
    page?: number;
    size?: number;
    status?: string;
    carrier?: string;
    search?: string;
  }): Promise<AdminShipmentsPageResponse> {
    const page = params?.page ?? 1;
    const size = params?.size ?? 100;
    const status = toBackendShipmentStatus(params?.status);

    const res = await apiClient.get<{ success: boolean; data: any }>('/admin/shipments', {
      params: {
        page,
        size,
        status,
        ...(params?.carrier && params.carrier !== 'ALL' ? { carrier: params.carrier } : {}),
        ...(params?.search?.trim() ? { search: params.search.trim() } : {}),
      },
    });

    const pageData = res.data?.data;
    const rawContent = Array.isArray(pageData?.content) ? pageData.content : [];
    const content = rawContent.map(mapAdminShipmentDto);

    return {
      content,
      page: pageData?.page ?? page,
      size: pageData?.size ?? size,
      totalElements: pageData?.totalElements ?? content.length,
      totalPages: pageData?.totalPages ?? 1,
      hasNext: Boolean(pageData?.hasNext) && content.length > 0,
    };
  },

  /**
   * API 9.2b: GET /api/v1/admin/shipments/summary
   * Lấy thống kê số lượng vận đơn toàn cục theo trạng thái
   */
  async getAdminShipmentSummary(): Promise<AdminShipmentSummary> {
    const res = await apiClient.get<{ success: boolean; data: any }>('/admin/shipments/summary');
    const data = res.data?.data ?? {};
    return {
      total: Number(data.total ?? 0),
      preparing: Number(data.preparing ?? 0),
      pickedUp: Number(data.pickedUp ?? 0),
      inTransit: Number(data.inTransit ?? 0),
      delivered: Number(data.delivered ?? 0),
      failed: Number(data.failed ?? 0),
      returned: Number(data.returned ?? 0),
    };
  },

  /**
   * Tải toàn bộ danh sách vận đơn qua phân trang Backend (tối đa maxPages trang)
   */
  async getAllAdminShipments(params?: {
    status?: string;
    maxPages?: number;
  }): Promise<PortalShipment[]> {
    const status = params?.status ?? 'ALL';
    const maxPages = params?.maxPages ?? 50;
    const allItems: PortalShipment[] = [];
    let page = 1;
    let hasNext = true;

    while (hasNext && page <= maxPages) {
      const pageRes = await this.getAdminShipments({ page, size: 100, status });
      allItems.push(...pageRes.content);
      hasNext = pageRes.hasNext;
      page += 1;
    }

    return allItems;
  },

  /**
   * PUT /api/v1/admin/shipments/{id}/status
   * Cập nhật trạng thái vận đơn (PICKED, IN_TRANSIT, DELIVERED)
   */
  async updateShipmentStatus(
    shipmentId: number,
    payload: UpdateShipmentStatusPayload
  ): Promise<ShipmentMutationResponse> {
    const res = await apiClient.put<ShipmentMutationResponse>(
      `/admin/shipments/${shipmentId}/status`,
      payload
    );
    return res.data;
  },

  /**
   * POST /api/v1/admin/shipments/{id}/fail-delivery
   * Ghi nhận giao hàng thất bại & hoàn về kho
   */
  async failDelivery(
    shipmentId: number,
    payload: FailDeliveryPayload
  ): Promise<ShipmentMutationResponse> {
    const res = await apiClient.post<ShipmentMutationResponse>(
      `/admin/shipments/${shipmentId}/fail-delivery`,
      payload
    );
    return res.data;
  },
};
