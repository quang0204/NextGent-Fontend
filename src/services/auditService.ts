import { apiClient } from './apiClient';
import { PortalAuditLog } from '../types/portal';

export interface AdminAuditLogsQuery {
  page?: number;
  size?: number;
  userId?: number;
  action?: string;
  entityName?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

export interface AdminAuditLogsResponse {
  items: PortalAuditLog[];
  pageInfo: {
    page: number;
    size: number;
    totalPages: number;
    totalElements: number;
    hasNext: boolean;
  };
}

export const auditService = {
  /**
   * API 13.5: GET /api/v1/admin/audit-logs
   * Tra cứu nhật ký kiểm toán hệ thống (Portal - ADMIN)
   */
  async getAdminAuditLogs(query: AdminAuditLogsQuery = {}): Promise<AdminAuditLogsResponse> {
    const res = await apiClient.get<{
      success: boolean;
      data: {
        items: any[];
        pageInfo: any;
      };
    }>('/admin/audit-logs', { params: query });

    if (res.data?.data) {
      const d = res.data.data;
      const mappedItems: PortalAuditLog[] = (d.items || []).map((it) => ({
        logId: it.logId,
        createdAt: it.createdAt,
        performedBy: it.userName || it.performedBy || 'Admin',
        action: it.action,
        entityName: it.entityName,
        entityId: String(it.entityId),
        oldValue: it.oldValue || '—',
        newValue: it.newValue || '—',
      }));

      return {
        items: mappedItems,
        pageInfo: d.pageInfo || {
          page: query.page || 1,
          size: query.size || 20,
          totalPages: 1,
          totalElements: mappedItems.length,
          hasNext: false,
        },
      };
    }

    throw new Error('Dữ liệu nhật ký kiểm toán từ máy chủ không hợp lệ.');
  },
};
