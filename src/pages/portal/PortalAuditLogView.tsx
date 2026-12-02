import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  History, 
  Search, 
  ShieldCheck, 
  User, 
  Database
} from 'lucide-react';
import { auditService } from '../../services/auditService';
import { useDebounce } from '../../hooks/useDebounce';
import { usePortalAutoRefresh } from '../../hooks/usePortalAutoRefresh';
import { PortalAuditLog } from '../../types/portal';
import { PortalPagination } from '../../components/portal/PortalPagination';
import { getAuditActionLabel, getEntityNameLabel } from '../../utils/vietnameseLabels';

const AUDIT_ACTION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'CONFIRM_ORDER', label: 'Xác nhận đơn hàng' },
  { value: 'PREPARE_ORDER', label: 'Chuẩn bị hàng' },
  { value: 'PACK_EXPORT_ORDER', label: 'Bàn giao vận chuyển' },
  { value: 'COMPLETE_ORDER', label: 'Hoàn tất đơn hàng' },
  { value: 'CANCEL_ORDER', label: 'Hủy đơn hàng' },
  { value: 'INVENTORY_ADJUSTMENT', label: 'Kiểm kê / Điều chỉnh tồn kho' },
  { value: 'CREATE_RETURN_REQUEST', label: 'Tạo yêu cầu đổi trả' },
  { value: 'RETURN_INSPECTING', label: 'Thẩm định đổi trả' },
  { value: 'RETURN_APPROVED', label: 'Duyệt đổi trả' },
  { value: 'RETURN_RESTOCK', label: 'Nhập hoàn kho' },
  { value: 'PAYMENT_REFUND', label: 'Hoàn tiền thanh toán' },
  { value: 'CREATE_PROMOTION', label: 'Tạo chiến dịch khuyến mãi' },
  { value: 'UPDATE_PROMOTION_STATUS', label: 'Đổi trạng thái khuyến mãi' },
  { value: 'CREATE_VOUCHER', label: 'Tạo mã giảm giá' },
  { value: 'TOGGLE_VOUCHER', label: 'Bật / Tắt mã giảm giá' },
  { value: 'LOCK_USER', label: 'Khóa tài khoản' },
  { value: 'UNLOCK_USER', label: 'Mở khóa tài khoản' },
];

const formatAuditDateTime = (raw?: string): string => {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
};

export const PortalAuditLogView: React.FC = () => {
  const [logs, setLogs] = useState<PortalAuditLog[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loadError, setLoadError] = useState<string | null>(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const prevFiltersRef = useRef({ actionFilter, debouncedSearchQuery, pageSize });
  const requestIdRef = useRef(0);

  const fetchAuditLogs = useCallback(async (pageToFetch: number) => {
    const reqId = ++requestIdRef.current;
    try {
      setLoadError(null);
      const res = await auditService.getAdminAuditLogs({
        page: pageToFetch,
        size: pageSize,
        action: actionFilter !== 'ALL' ? actionFilter : undefined,
        search: debouncedSearchQuery.trim() || undefined,
      });
      if (reqId !== requestIdRef.current) return;
      setLogs(res?.items || []);
      setTotalItems(res?.pageInfo?.totalElements ?? 0);
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Không thể tải nhật ký kiểm toán từ máy chủ.';
      setLoadError(msg);
    }
  }, [pageSize, actionFilter, debouncedSearchQuery]);

  useEffect(() => {
    const filtersChanged =
      prevFiltersRef.current.actionFilter !== actionFilter ||
      prevFiltersRef.current.debouncedSearchQuery !== debouncedSearchQuery ||
      prevFiltersRef.current.pageSize !== pageSize;
    prevFiltersRef.current = { actionFilter, debouncedSearchQuery, pageSize };

    if (filtersChanged && currentPage !== 1) {
      setCurrentPage(1);
      return;
    }

    fetchAuditLogs(currentPage);
  }, [currentPage, pageSize, actionFilter, debouncedSearchQuery, fetchAuditLogs]);

  const refreshAuditLogs = useCallback(() => {
    return fetchAuditLogs(currentPage);
  }, [fetchAuditLogs, currentPage]);

  usePortalAutoRefresh({
    domains: ['ORDERS', 'SHIPMENTS', 'RETURNS', 'INVENTORY', 'REVIEWS'],
    onRefresh: refreshAuditLogs,
    liveFallbackIntervalMs: 30000,
  });

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'LOCK_USER':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'RESTOCK':
      case 'RESTOCK_MB04':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'UPDATE_PRICE_POLICY':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'TRANSITION_ORDER':
      case 'TRANSITION_ORDER_MB03':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'STOCK_ADJUSTMENT':
      case 'STOCK_ADJUSTMENT_MB05':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      case 'CREATE_ORDER':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'CANCEL_ORDER':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <History className="text-blue-600" size={22} />
            Nhật ký Kiểm toán Hệ thống
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Ghi vết bất biến toàn bộ hành vi tác động dữ liệu kho, đơn hàng, phân quyền và điều chỉnh giá (Không cho phép sửa/xóa)
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg text-emerald-800 text-xs">
          <ShieldCheck size={16} className="text-emerald-600" />
          <span className="font-semibold">Chuẩn kiểm toán toàn vẹn dữ liệu</span>
        </div>
      </div>

      {/* Error Banner */}
      {loadError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={refreshAuditLogs}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input
            type="text"
            placeholder="Tìm theo người thực hiện, đối tượng hoặc mã phiếu..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs text-slate-500 font-medium">Thao tác:</span>
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none"
          >
            <option value="ALL">Tất cả thao tác</option>
            {AUDIT_ACTION_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Bảng nhật ký hệ thống */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold text-xs">
              <tr>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Tài khoản thực hiện</th>
                <th className="py-3 px-4">Thao tác</th>
                <th className="py-3 px-4">Đối tượng</th>
                <th className="py-3 px-4">Giá trị trước</th>
                <th className="py-3 px-4">Giá trị mới / Diễn giải</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    Không tìm thấy bản ghi kiểm toán phù hợp.
                  </td>
                </tr>
              ) : (
                logs.map(log => (
                  <tr key={log.logId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                      {formatAuditDateTime(log.createdAt)}
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <User size={13} className="text-slate-400" />
                        <span>{log.performedBy}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${getActionBadgeColor(log.action)}`}>
                        {getAuditActionLabel(log.action)}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 text-slate-700 text-xs">
                        <Database size={12} className="text-slate-400" />
                        <span>{getEntityNameLabel(log.entityName)} #{log.entityId}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 max-w-[160px] truncate text-slate-500 font-mono text-[11px]" title={log.oldValue}>
                      {log.oldValue}
                    </td>

                    <td className="py-3 px-4 max-w-xs font-medium text-slate-800">
                      {log.newValue}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang nhật ký kiểm toán */}
        <PortalPagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          pageSizeOptions={[5, 10, 20, 50]}
        />
      </div>
    </div>
  );
};
