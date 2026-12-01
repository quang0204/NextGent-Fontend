import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { sharedStore } from '../../services/sharedStore';
import { apiClient } from '../../services/apiClient';
import { usePortalAutoRefresh } from '../../hooks/usePortalAutoRefresh';
import { PortalShipment, ShipmentStatus } from '../../types/portal';
import { OrderDetail } from '../../types/order';
import { formatVND } from '../../components/common/PriceDisplay';
import { PortalPagination } from '../../components/portal/PortalPagination';
import { 
  Truck, 
  Search, 
  Filter, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  MapPin, 
  User, 
  Phone, 
  X,
  ExternalLink,
  Boxes,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  PackageCheck
} from 'lucide-react';

export const PortalShipmentsView: React.FC = () => {
  const [shipments, setShipments] = useState<PortalShipment[]>(sharedStore.getShipments());
  const [orders, setOrders] = useState<OrderDetail[]>(sharedStore.getOrders());
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL');
  const [carrierFilter, setCarrierFilter] = useState<string>('ALL');

  // Modal nhập lý do giao thất bại & trạng thái đang xử lý nút thao tác nhanh
  const [failingShipment, setFailingShipment] = useState<PortalShipment | null>(null);
  const [updatingShipmentId, setUpdatingShipmentId] = useState<number | null>(null);
  const [failReason, setFailReason] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedShipmentIds, setSelectedShipmentIds] = useState<number[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'DELIVERY_FAILED'>('IN_TRANSIT');
  const [bulkFailReason, setBulkFailReason] = useState('');
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // API 9.2: Tải danh sách vận đơn thực tế từ Backend (tuân thủ ALLOWED_PAGE_SIZES <= 100)
  const loadBackendShipments = useCallback(async () => {
    try {
      setLoadError(null);
      const allItems: any[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext && page <= 10) {
        const res = await apiClient.get<{ success: boolean; data: any }>('/admin/shipments', {
          params: { page, size: 100, status: 'ALL' }
        });
        const pageData = res.data?.data;
        const content = Array.isArray(pageData?.content) ? pageData.content : [];
        allItems.push(...content);
        hasNext = Boolean(pageData?.hasNext);
        page += 1;
      }

      const backendItems: PortalShipment[] = allItems.map((b: any) => ({
        shipmentId: b.shipmentId,
        orderId: b.orderId,
        orderCode: b.orderCode || `ORD-${b.orderId || b.shipmentId}`,
        carrier: b.carrier || 'Chưa phân bổ',
        trackingCode: b.trackingCode || `VĐ-${b.shipmentId}`,
        status: (b.status === 'READY_TO_PICK' ? 'PREPARING' :
                 b.status === 'PICKED' ? 'PICKED_UP' :
                 b.status === 'FAILED_DELIVERY' ? 'DELIVERY_FAILED' :
                 b.status) as ShipmentStatus,
        failReason: b.failReason,
        recipientName: b.recipientName || 'Khách hàng',
        recipientPhone: b.recipientPhone || 'N/A',
        shippingAddress: b.shippingAddress || 'Địa chỉ nhận hàng',
        codAmount: b.codAmount != null ? Number(b.codAmount) : (b.paymentMethod === 'COD' ? Number(b.orderTotalAmount) || 0 : 0),
        orderStatus: b.orderStatus,
        updatedBy: b.updatedBy,
        updatedAt: b.updatedAt
      }));
      setShipments(backendItems);
      sharedStore.syncExternalShipments(backendItems, true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể tải danh sách vận đơn từ máy chủ';
      setLoadError(msg);
      console.warn('[PortalShipmentsView] loadBackendShipments error:', msg);
    }
  }, []);

  useEffect(() => {
    loadBackendShipments();
    const unsub = sharedStore.subscribe(() => {
      setShipments([...sharedStore.getShipments()]);
      setOrders([...sharedStore.getOrders()]);
    });
    return () => unsub();
  }, [loadBackendShipments]);

  usePortalAutoRefresh({
    domains: ['SHIPMENTS', 'ORDERS'],
    onRefresh: loadBackendShipments,
    paused: Boolean(failingShipment || updatingShipmentId !== null),
  });

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const isTerminalShipment = (status: ShipmentStatus) =>
    status === 'DELIVERED' || status === 'DELIVERY_FAILED' || status === 'FAILED' || status === 'PICKUP_FAILED' || status === 'CANCELLED';

  type NextShipmentTarget = 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'DELIVERY_FAILED';

  const SHIPMENT_TARGET_LABELS: Record<NextShipmentTarget, string> = {
    PICKED_UP: 'Đã lấy hàng',
    IN_TRANSIT: 'Đang giao hàng',
    DELIVERED: 'Giao thành công',
    DELIVERY_FAILED: 'Giao thất bại',
  };

  /** Trả về danh sách trạng thái kế tiếp hợp lệ (+1 bước, không nhảy cóc, không lùi) */
  const getNextAllowedShipmentStatuses = (status: ShipmentStatus): NextShipmentTarget[] => {
    if (status === 'PREPARING' || status === 'WAITING_PICKUP' || status === 'PENDING') {
      return ['PICKED_UP'];
    }
    if (status === 'PICKED_UP') {
      return ['IN_TRANSIT'];
    }
    if (status === 'IN_TRANSIT') {
      return ['DELIVERED', 'DELIVERY_FAILED'];
    }
    return [];
  };

  // Chuyển trạng thái nghiêm ngặt đúng 1 bước theo State Machine backend (không nhảy cóc, không lùi)
  const transitionShipmentOneStep = async (
    shipment: PortalShipment,
    target: NextShipmentTarget,
    failReasonText?: string
  ) => {
    const allowedNext = getNextAllowedShipmentStatuses(shipment.status);
    if (!allowedNext.includes(target)) {
      throw new Error(
        `Không thể chuyển vận đơn ${shipment.trackingCode} trực tiếp sang "${SHIPMENT_TARGET_LABELS[target]}". Mỗi lần chỉ được tiến lên 1 trạng thái kế tiếp.`
      );
    }

    if (target === 'PICKED_UP') {
      await apiClient.put(`/admin/shipments/${shipment.shipmentId}/status`, {
        status: 'PICKED',
        note: 'Cập nhật tiến trình: Đã lấy hàng'
      });
      return;
    }

    if (target === 'IN_TRANSIT') {
      await apiClient.put(`/admin/shipments/${shipment.shipmentId}/status`, {
        status: 'IN_TRANSIT',
        note: 'Cập nhật tiến trình: Đang giao hàng'
      });
      return;
    }

    if (target === 'DELIVERED') {
      await apiClient.put(`/admin/shipments/${shipment.shipmentId}/status`, {
        status: 'DELIVERED',
        note: 'Cập nhật tiến trình: Giao thành công & Thu COD'
      });
      return;
    }

    if (target === 'DELIVERY_FAILED') {
      await apiClient.post(`/admin/shipments/${shipment.shipmentId}/fail-delivery`, {
        failReason: failReasonText || 'Giao hàng thất bại',
        note: 'Cập nhật giao thất bại và hoàn về'
      });
      return;
    }
  };

  const handleQuickTransition = async (ship: PortalShipment, target: NextShipmentTarget) => {
    if (updatingShipmentId !== null) return;

    if (target === 'DELIVERY_FAILED') {
      setFailingShipment(ship);
      setFailReason(ship.failReason || '');
      return;
    }

    setUpdatingShipmentId(ship.shipmentId);
    try {
      await transitionShipmentOneStep(ship, target);
      showNotification(`✓ Đã cập nhật vận đơn ${ship.trackingCode} sang "${SHIPMENT_TARGET_LABELS[target]}"!`);

      sharedStore.updateShipmentStatus(
        ship.shipmentId,
        target,
        undefined,
        'Điều phối viên giao vận',
        ship
      );
      setShipments([...sharedStore.getShipments()]);
      setOrders([...sharedStore.getOrders()]);
      await loadBackendShipments();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || 'Lỗi khi cập nhật trạng thái vận đơn';
      showNotification(`Lỗi: ${msg}`);
    } finally {
      setUpdatingShipmentId(null);
    }
  };

  const handleConfirmFailDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failingShipment) return;

    if (!failReason.trim()) {
      alert('Vui lòng chọn hoặc nhập lý do thất bại để hệ thống ghi nhận đối soát!');
      return;
    }

    setUpdatingShipmentId(failingShipment.shipmentId);
    try {
      await transitionShipmentOneStep(failingShipment, 'DELIVERY_FAILED', failReason.trim());
      showNotification(
        `✓ Đã ghi nhận giao hàng thất bại và chuyển sang Đang hoàn về cho vận đơn ${failingShipment.trackingCode}!`
      );

      sharedStore.updateShipmentStatus(
        failingShipment.shipmentId,
        'DELIVERY_FAILED',
        failReason.trim(),
        'Điều phối viên giao vận',
        failingShipment
      );
      setShipments([...sharedStore.getShipments()]);
      setOrders([...sharedStore.getOrders()]);
      setFailingShipment(null);
      setFailReason('');
      await loadBackendShipments();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || 'Lỗi khi cập nhật giao hàng thất bại';
      showNotification(`Lỗi: ${msg}`);
    } finally {
      setUpdatingShipmentId(null);
    }
  };

  const handleToggleSelectShipment = (shipmentId: number) => {
    setSelectedShipmentIds(prev =>
      prev.includes(shipmentId) ? prev.filter(id => id !== shipmentId) : [...prev, shipmentId]
    );
  };

  const handleBulkUpdateShipments = async () => {
    if (selectedShipmentIds.length === 0 || isBulkUpdating) return;
    const isFail = bulkStatusTarget === 'DELIVERY_FAILED';
    if (isFail && !bulkFailReason.trim()) {
      alert('Bắt buộc nhập nguyên nhân giao hàng thất bại (sai địa chỉ, không nghe máy...)!');
      return;
    }
    setIsBulkUpdating(true);
    try {
      const selectedShipments = selectedShipmentIds
        .map(id => shipments.find(s => s.shipmentId === id))
        .filter((s): s is PortalShipment => Boolean(s));

      const eligibleShipments = selectedShipments.filter(s =>
        getNextAllowedShipmentStatuses(s.status).includes(bulkStatusTarget)
      );
      const skippedCount = selectedShipments.length - eligibleShipments.length;

      if (eligibleShipments.length === 0) {
        showNotification(
          `Không có vận đơn nào hợp lệ để chuyển 1 bước sang "${SHIPMENT_TARGET_LABELS[bulkStatusTarget]}". Vui lòng chỉ chọn các vận đơn ở đúng bước trước đó.`
        );
        return;
      }

      const results = await Promise.allSettled(
        eligibleShipments.map(ship =>
          transitionShipmentOneStep(ship, bulkStatusTarget, isFail ? bulkFailReason.trim() : undefined)
        )
      );
      let successCount = 0;
      let failCount = 0;
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled') {
          successCount++;
          const ship = eligibleShipments[idx];
          if (ship) {
            sharedStore.updateShipmentStatus(
              ship.shipmentId,
              bulkStatusTarget,
              isFail ? bulkFailReason.trim() : undefined,
              'Điều phối viên giao vận',
              ship
            );
          }
        } else {
          failCount++;
        }
      });
      setSelectedShipmentIds([]);
      if (isFail) setBulkFailReason('');
      await loadBackendShipments();
      showNotification(
        failCount === 0 && skippedCount === 0
          ? `✓ Đã duyệt hàng loạt ${successCount} vận đơn thành công!`
          : `Đã cập nhật ${successCount} vận đơn${skippedCount > 0 ? `, bỏ qua ${skippedCount} vận đơn không đúng bước kế tiếp` : ''}${failCount > 0 ? `, ${failCount} vận đơn gặp lỗi` : ''}.`
      );
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const carriers = Array.from(new Set(shipments.map(s => s.carrier).filter(Boolean)));

  // Thống kê nhanh KPI vận đơn (Tiến trình: Đang chuẩn bị hàng -> Đã lấy hàng -> Đang giao hàng -> Giao thành công / Giao thất bại)
  const totalCount = shipments.length;
  const preparingCount = shipments.filter(s => s.status === 'PREPARING' || s.status === 'WAITING_PICKUP' || s.status === 'PENDING').length;
  const pickedUpCount = shipments.filter(s => s.status === 'PICKED_UP').length;
  const inTransitCount = shipments.filter(s => s.status === 'IN_TRANSIT').length;
  const deliveredCount = shipments.filter(s => s.status === 'DELIVERED').length;
  const failedCount = shipments.filter(s => s.status === 'DELIVERY_FAILED' || s.status === 'FAILED' || s.status === 'PICKUP_FAILED').length;

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const list = shipments.filter(s => {
      const matchSearch = 
        (s.orderCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.trackingCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.recipientName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.recipientPhone || '').includes(searchTerm);
      if (!matchSearch) return false;
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'PREPARING') {
          if (s.status !== 'PREPARING' && s.status !== 'WAITING_PICKUP' && s.status !== 'PENDING') return false;
        } else if (statusFilter === 'DELIVERY_FAILED') {
          if (s.status !== 'DELIVERY_FAILED' && s.status !== 'FAILED' && s.status !== 'PICKUP_FAILED') return false;
        } else if (s.status !== statusFilter) {
          return false;
        }
      }
      if (carrierFilter !== 'ALL' && s.carrier !== carrierFilter) return false;
      return true;
    });

    return list.sort((a, b) => {
      const timeA = new Date(a.updatedAt || 0).getTime() || 0;
      const timeB = new Date(b.updatedAt || 0).getTime() || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (Number(b.shipmentId) || 0) - (Number(a.shipmentId) || 0);
    });
  }, [shipments, searchTerm, statusFilter, carrierFilter]);

  const paginatedShipments = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, carrierFilter]);

  const getStatusBadge = (status: ShipmentStatus) => {
    switch (status) {
      case 'PREPARING':
      case 'WAITING_PICKUP':
      case 'PENDING':
        return (
          <span className="bg-purple-50 text-purple-700 border border-purple-200/80 px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
            <Boxes size={11} className="text-purple-600" />
            <span>Đang chuẩn bị hàng</span>
          </span>
        );
      case 'PICKED_UP':
        return (
          <span className="bg-blue-50 text-blue-700 border border-blue-200/80 px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
            <Boxes size={11} className="text-blue-600" />
            <span>Đã lấy hàng</span>
          </span>
        );
      case 'IN_TRANSIT':
        return (
          <span className="bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
            <Truck size={11} className="text-indigo-600" />
            <span>Đang giao hàng</span>
          </span>
        );
      case 'DELIVERED':
        return (
          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
            <CheckCircle2 size={11} className="text-emerald-600" />
            <span>Giao thành công</span>
          </span>
        );
      case 'DELIVERY_FAILED':
      case 'FAILED':
      case 'PICKUP_FAILED':
        return (
          <span className="bg-rose-50 text-rose-700 border border-rose-200/80 px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
            <AlertTriangle size={11} className="text-rose-600" />
            <span>Giao thất bại</span>
          </span>
        );
      default:
        return (
          <span className="bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
            {status}
          </span>
        );
    }
  };

  const getOrderStatusBadge = (orderCode: string, serverOrderStatus?: string) => {
    const ord = orders.find(o => o.orderCode === orderCode);
    const status = serverOrderStatus || ord?.status;
    if (!status) return <span className="text-slate-400 text-[10px] italic">Không xác định</span>;

    switch (status) {
      case 'WAITING_CONFIRMATION':
        return <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] font-bold">Chờ xác nhận</span>;
      case 'CONFIRMED':
        return <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[10px] font-bold">Đã xác nhận</span>;
      case 'PREPARING':
        return <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-md text-[10px] font-bold">Đang chuẩn bị</span>;
      case 'PICKED_UP':
        return <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[10px] font-bold">Đã lấy hàng</span>;
      case 'SHIPPING':
        return <span className="px-2 py-0.5 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded-md text-[10px] font-bold">Đang giao hàng</span>;
      case 'RETURNING':
        return <span className="px-2 py-0.5 bg-orange-50 text-orange-700 border border-orange-200 rounded-md text-[10px] font-bold">Đang hoàn về</span>;
      case 'COMPLETED':
        return <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold">Hoàn tất</span>;
      case 'CANCELLED':
        return <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-md text-[10px] font-bold">Đã hủy</span>;
      default:
        return <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-md text-[10px] font-bold">{status}</span>;
    }
  };

  const getSyncStatusText = (shipStatus: ShipmentStatus, serverOrderStatus?: string) => {
    if (!serverOrderStatus) return <span className="text-[9px] text-slate-400 font-medium block">Chờ kết nối đơn</span>;
    if (shipStatus === 'DELIVERED' && serverOrderStatus === 'COMPLETED') {
      return <span className="text-[9px] text-emerald-600 font-semibold block">✓ Đã giao hoàn tất</span>;
    }
    if ((shipStatus === 'DELIVERY_FAILED' || shipStatus === 'FAILED') && (serverOrderStatus === 'RETURNING' || serverOrderStatus === 'CANCELLED')) {
      return <span className="text-[9px] text-amber-600 font-semibold block">✓ Đã chuyển hoàn kho</span>;
    }
    if (shipStatus === 'IN_TRANSIT' && serverOrderStatus === 'SHIPPING') {
      return <span className="text-[9px] text-blue-600 font-semibold block">✓ Đang giao bưu cục</span>;
    }
    if (shipStatus === 'PICKED_UP' && (serverOrderStatus === 'SHIPPING' || serverOrderStatus === 'PREPARING')) {
      return <span className="text-[9px] text-indigo-600 font-semibold block">✓ Bưu tá đã nhận</span>;
    }
    if ((shipStatus === 'PREPARING' || shipStatus === 'WAITING_PICKUP') && (serverOrderStatus === 'PREPARING' || serverOrderStatus === 'CONFIRMED')) {
      return <span className="text-[9px] text-purple-600 font-semibold block">✓ Kho đang đóng gói</span>;
    }
    return <span className="text-[9px] text-slate-500 font-medium block">✓ Đã liên kết CSDL</span>;
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
              <Truck size={18} />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900 flex items-center gap-2">
                Quản lý Vận đơn & Giao nhận
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cập nhật tiến trình giao nhận và tự động đồng bộ thời gian thực sang Đơn hàng & Kho vận
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Thông báo Toast */}
      {toastMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs animate-in slide-in-from-top-2">
          <CheckCircle size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {loadError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-rose-600 flex-shrink-0" />
            <span>Lỗi tải dữ liệu vận đơn: {loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadBackendShipments}
            className="px-3 py-1.5 bg-white hover:bg-rose-100 border border-rose-300 text-rose-700 rounded-lg font-bold inline-flex items-center gap-1.5 transition"
          >
            <RefreshCw size={13} />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* 2. Thẻ chỉ số tổng quan KPI vận đơn (Tiến trình: Đang chuẩn bị -> Đã lấy hàng -> Đang giao -> Giao thành công -> Giao thất bại) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div 
          onClick={() => setStatusFilter('ALL')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'ALL' ? 'bg-blue-50/80 border-blue-300 ring-2 ring-blue-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tổng vận đơn</span>
          <strong className="text-lg font-black text-slate-900 mt-0.5 block">{totalCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Tất cả kiện hàng CSDL</span>
        </div>

        <div 
          onClick={() => setStatusFilter('PREPARING')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'PREPARING' ? 'bg-purple-50/80 border-purple-300 ring-2 ring-purple-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Đang chuẩn bị</span>
          <strong className="text-lg font-black text-purple-700 mt-0.5 block">{preparingCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Chờ đóng gói và bàn giao</span>
        </div>

        <div 
          onClick={() => setStatusFilter('PICKED_UP')}
          className={`p-3.5 rounded-xl border transition cursor-pointer ${
            statusFilter === 'PICKED_UP' ? 'bg-blue-50/80 border-blue-300 ring-2 ring-blue-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[11px] font-semibold text-blue-600 block">Đã lấy hàng</span>
          <strong className="text-lg font-bold text-blue-700 mt-0.5 block">{pickedUpCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Bưu tá đã nhận hàng</span>
        </div>

        <div 
          onClick={() => setStatusFilter('IN_TRANSIT')}
          className={`p-3.5 rounded-xl border transition cursor-pointer ${
            statusFilter === 'IN_TRANSIT' ? 'bg-indigo-50/80 border-indigo-300 ring-2 ring-indigo-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[11px] font-semibold text-indigo-600 block">Đang giao</span>
          <strong className="text-lg font-bold text-indigo-700 mt-0.5 block">{inTransitCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Đang vận chuyển</span>
        </div>

        <div 
          onClick={() => setStatusFilter('DELIVERED')}
          className={`p-3.5 rounded-xl border transition cursor-pointer ${
            statusFilter === 'DELIVERED' ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-600 block">Giao thành công</span>
          <strong className="text-lg font-bold text-emerald-700 mt-0.5 block">{deliveredCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Khách đã nhận hàng</span>
        </div>

        <div 
          onClick={() => setStatusFilter('DELIVERY_FAILED')}
          className={`p-3.5 rounded-2xl border transition cursor-pointer ${
            statusFilter === 'DELIVERY_FAILED' ? 'bg-rose-50/80 border-rose-300 ring-2 ring-rose-500/20' : 'bg-white border-slate-200/80 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block">Giao thất bại</span>
          <strong className="text-lg font-black text-rose-700 mt-0.5 block">{failedCount}</strong>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Chờ xử lý hoàn kho</span>
        </div>
      </div>

      {/* 3. Thanh tìm kiếm và bộ lọc */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative max-w-md w-full">
          <input
            type="text"
            placeholder="Tìm theo mã vận đơn, mã đơn (#DH...), tên khách, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 pl-9 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
          />
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 text-xs">
          <select
            value={carrierFilter}
            onChange={(e) => setCarrierFilter(e.target.value)}
            className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs font-medium focus:bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">Tất cả đối tác vận chuyển</option>
            {carriers.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs font-medium focus:bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">Tất cả trạng thái vận đơn</option>
            <option value="PREPARING">Đang chuẩn bị hàng</option>
            <option value="PICKED_UP">Đã lấy hàng</option>
            <option value="IN_TRANSIT">Đang giao hàng</option>
            <option value="DELIVERED">Giao thành công</option>
            <option value="DELIVERY_FAILED">Giao thất bại</option>
          </select>

          {(searchTerm || statusFilter !== 'ALL' || carrierFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
                setCarrierFilter('ALL');
              }}
              className="h-9 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition"
            >
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* 4. Bảng danh sách vận đơn */}
      {selectedShipmentIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs">
          <div className="font-bold text-blue-900">
            Đã chọn <span className="font-mono text-blue-700">{selectedShipmentIds.length}</span> vận đơn
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={bulkStatusTarget}
              onChange={(e) => setBulkStatusTarget(e.target.value as 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'DELIVERY_FAILED')}
              className="h-9 px-3 bg-white border border-blue-300 rounded-xl text-slate-800 text-xs font-semibold focus:outline-none focus:border-blue-600"
            >
              <option value="PICKED_UP">Đã lấy hàng</option>
              <option value="IN_TRANSIT">Đang giao hàng</option>
              <option value="DELIVERED">Giao thành công</option>
              <option value="DELIVERY_FAILED">Giao thất bại</option>
            </select>
            {bulkStatusTarget === 'DELIVERY_FAILED' && (
              <input
                type="text"
                placeholder="Nguyên nhân thất bại (sai địa chỉ, không nghe máy...)"
                value={bulkFailReason}
                onChange={(e) => setBulkFailReason(e.target.value)}
                className="h-9 px-3 w-72 bg-white border border-rose-300 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-rose-500"
              />
            )}
            <button
              type="button"
              disabled={isBulkUpdating}
              onClick={handleBulkUpdateShipments}
              className="h-9 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-xl transition inline-flex items-center gap-1.5"
            >
              <CheckCircle2 size={14} />
              <span>{isBulkUpdating ? 'Đang xử lý...' : 'Duyệt hàng loạt'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedShipmentIds([])}
              className="h-9 px-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold rounded-xl transition"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả vận đơn trên trang"
                    checked={(() => {
                      const selectable = paginatedShipments.filter(s => !isTerminalShipment(s.status));
                      return selectable.length > 0 && selectable.every(s => selectedShipmentIds.includes(s.shipmentId));
                    })()}
                    onChange={(e) => {
                      const selectableIds = paginatedShipments.filter(s => !isTerminalShipment(s.status)).map(s => s.shipmentId);
                      if (e.target.checked) {
                        setSelectedShipmentIds(prev => Array.from(new Set([...prev, ...selectableIds])));
                      } else {
                        setSelectedShipmentIds(prev => prev.filter(id => !selectableIds.includes(id)));
                      }
                    }}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4">Mã VĐ & Đơn hàng</th>
                <th className="py-3.5 px-4">Hãng vận chuyển</th>
                <th className="py-3.5 px-4">Người nhận & Địa chỉ</th>
                <th className="py-3.5 px-4">Tiền thu COD</th>
                <th className="py-3.5 px-4 text-center">Trạng thái Vận đơn</th>
                <th className="py-3.5 px-4 text-center">Đồng bộ Đơn hàng</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedShipments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400">
                    <Truck size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="font-medium text-xs">Không tìm thấy bưu kiện vận đơn nào phù hợp với bộ lọc.</p>
                  </td>
                </tr>
              ) : (
                paginatedShipments.map((ship) => (
                  <tr key={ship.shipmentId} className={`hover:bg-slate-50/60 transition ${selectedShipmentIds.includes(ship.shipmentId) ? 'bg-blue-50/40' : ''}`}>
                    <td className="py-3.5 px-3 text-center">
                      <input
                        type="checkbox"
                        disabled={isTerminalShipment(ship.status)}
                        checked={selectedShipmentIds.includes(ship.shipmentId)}
                        onChange={() => handleToggleSelectShipment(ship.shipmentId)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                    
                    {/* Cột 1: Mã vận đơn & Mã đơn hàng */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="space-y-0.5">
                        <div className="font-mono font-black text-blue-700 text-xs flex items-center gap-1.5">
                          <span>{ship.trackingCode}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Đơn: <strong className="font-mono text-slate-800 font-bold">#{ship.orderCode}</strong>
                        </div>
                      </div>
                    </td>

                    {/* Cột 2: Hãng vận chuyển */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div>
                        <span className="font-bold text-slate-800 block">{ship.carrier}</span>
                        <span className="text-[10px] text-slate-400 block font-mono">
                          {ship.updatedAt ? new Date(ship.updatedAt).toLocaleDateString('vi-VN') : 'Mới cập nhật'}
                        </span>
                      </div>
                    </td>

                    {/* Cột 3: Người nhận & Địa chỉ */}
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900">
                          {ship.recipientName} • <span className="font-mono text-slate-600">{ship.recipientPhone}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate" title={ship.shippingAddress}>
                          {ship.shippingAddress}
                        </div>
                      </div>
                    </td>

                    {/* Cột 4: Thu hộ COD */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {Number(ship.codAmount) > 0 ? (
                        <div>
                          <strong className="font-mono font-bold text-slate-900 text-xs">
                            {formatVND(ship.codAmount)}
                          </strong>
                          <span className="text-[10px] text-slate-400 block">Thu tiền mặt (COD)</span>
                        </div>
                      ) : (
                        <div>
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold">
                            Đã thanh toán Online
                          </span>
                          <span className="text-[10px] text-slate-400 block mt-0.5">0₫</span>
                        </div>
                      )}
                    </td>

                    {/* Cột 5: Trạng thái Vận đơn */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="space-y-1 inline-block">
                        {getStatusBadge(ship.status)}
                        {ship.failReason && (
                          <div className="text-[10px] text-rose-600 max-w-[170px] truncate mx-auto font-medium" title={ship.failReason}>
                            Lý do: {ship.failReason}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Cột 6: Đơn hàng đồng bộ */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="space-y-0.5 inline-block">
                        {getOrderStatusBadge(ship.orderCode, ship.orderStatus)}
                        {getSyncStatusText(ship.status, ship.orderStatus)}
                      </div>
                    </td>

                    {/* Cột 7: Nút thao tác trực tiếp theo đúng bước kế tiếp (+1) */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isTerminalShipment(ship.status) ? (
                        <span className="px-3 py-1.5 bg-slate-100 text-slate-500 border border-slate-200 rounded-xl font-bold text-xs inline-flex items-center gap-1.5">
                          <PackageCheck size={13} />
                          <span>Đã chốt</span>
                        </span>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {getNextAllowedShipmentStatuses(ship.status).map((nextTarget) => {
                            const isBusy = updatingShipmentId === ship.shipmentId;
                            if (nextTarget === 'PICKED_UP') {
                              return (
                                <button
                                  key={nextTarget}
                                  type="button"
                                  disabled={updatingShipmentId !== null}
                                  onClick={() => handleQuickTransition(ship, 'PICKED_UP')}
                                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition shadow-2xs"
                                  title="Xác nhận shipper đã lấy hàng từ kho"
                                >
                                  <Boxes size={13} />
                                  <span>{isBusy ? 'Đang xử lý...' : 'Đã lấy hàng'}</span>
                                </button>
                              );
                            }
                            if (nextTarget === 'IN_TRANSIT') {
                              return (
                                <button
                                  key={nextTarget}
                                  type="button"
                                  disabled={updatingShipmentId !== null}
                                  onClick={() => handleQuickTransition(ship, 'IN_TRANSIT')}
                                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition shadow-2xs"
                                  title="Chuyển vận đơn sang trạng thái Đang giao hàng"
                                >
                                  <Truck size={13} />
                                  <span>{isBusy ? 'Đang xử lý...' : 'Đang giao hàng'}</span>
                                </button>
                              );
                            }
                            if (nextTarget === 'DELIVERED') {
                              return (
                                <button
                                  key={nextTarget}
                                  type="button"
                                  disabled={updatingShipmentId !== null}
                                  onClick={() => handleQuickTransition(ship, 'DELIVERED')}
                                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs inline-flex items-center gap-1 transition shadow-2xs"
                                  title="Xác nhận giao thành công & hoàn tất đơn hàng"
                                >
                                  <CheckCircle2 size={13} />
                                  <span>{isBusy ? 'Đang xử lý...' : 'Giao thành công'}</span>
                                </button>
                              );
                            }
                            return (
                              <button
                                key={nextTarget}
                                type="button"
                                disabled={updatingShipmentId !== null}
                                onClick={() => handleQuickTransition(ship, 'DELIVERY_FAILED')}
                                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 disabled:opacity-60 text-rose-700 hover:text-white border border-rose-200 rounded-xl font-bold text-xs inline-flex items-center gap-1 transition shadow-2xs"
                                title="Ghi nhận giao thất bại và chuyển hoàn về kho"
                              >
                                <XCircle size={13} />
                                <span>Giao thất bại</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang vận đơn */}
        <PortalPagination
          currentPage={currentPage}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 10, 20, 50]}
        />
      </div>

      {/* 5. Modal xác nhận lý do Giao hàng thất bại (chỉ mở khi bấm nút Giao thất bại) */}
      {failingShipment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form 
            onSubmit={handleConfirmFailDelivery} 
            className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 text-xs animate-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
                  <XCircle size={17} />
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    Xác nhận Giao hàng thất bại
                  </h4>
                  <span className="text-[11px] font-mono text-rose-600 font-bold">
                    {failingShipment.trackingCode} (Đơn #{failingShipment.orderCode})
                  </span>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setFailingShipment(null)} 
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X size={17} />
              </button>
            </div>

            {/* Thông tin nhanh đơn hàng & bưu kiện */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/90 grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400 block">Người nhận:</span>
                <strong className="text-slate-800">{failingShipment.recipientName} ({failingShipment.recipientPhone})</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Hãng vận chuyển:</span>
                <strong className="text-slate-800">{failingShipment.carrier}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block">Địa chỉ giao:</span>
                <span className="text-slate-700 truncate block">{failingShipment.shippingAddress}</span>
              </div>
            </div>

            {/* Nhập lý do thất bại */}
            <div className="space-y-2 bg-rose-50/60 p-3.5 rounded-xl border border-rose-200">
              <label className="block text-rose-900 font-bold">
                Lý do giao thất bại (*):
              </label>
              
              {/* Gợi ý lý do nhanh */}
              <div className="flex flex-wrap gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => setFailReason('Shipper đã liên hệ 3 lần trong 2 ngày nhưng số thuê bao không liên lạc được')}
                  className="px-2 py-1 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 rounded-lg text-[10px] font-medium transition"
                >
                  Không liên lạc được (3 lần)
                </button>
                <button
                  type="button"
                  onClick={() => setFailReason('Khách hàng từ chối nhận máy khi shipper giao tới (Đổi ý không mua)')}
                  className="px-2 py-1 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 rounded-lg text-[10px] font-medium transition"
                >
                  Khách từ chối nhận
                </button>
                <button
                  type="button"
                  onClick={() => setFailReason('Địa chỉ người nhận không chính xác, shipper không tìm thấy nhà')}
                  className="px-2 py-1 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 rounded-lg text-[10px] font-medium transition"
                >
                  Sai địa chỉ
                </button>
                <button
                  type="button"
                  onClick={() => setFailReason('Khách hàng không chuẩn bị đủ tiền mặt thanh toán COD')}
                  className="px-2 py-1 bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 rounded-lg text-[10px] font-medium transition"
                >
                  Không đủ tiền mặt
                </button>
              </div>

              <textarea
                required
                rows={2}
                placeholder="Nhập hoặc chỉnh sửa chi tiết nguyên nhân bưu tá ghi nhận..."
                value={failReason}
                onChange={(e) => setFailReason(e.target.value)}
                className="w-full p-2.5 bg-white border border-rose-300 rounded-xl text-slate-800 text-xs focus:border-rose-500 focus:outline-none"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex gap-2 justify-end pt-3 border-t border-slate-200">
              <button 
                type="button" 
                onClick={() => setFailingShipment(null)} 
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button 
                type="submit" 
                disabled={updatingShipmentId !== null}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5"
              >
                <XCircle size={14} />
                <span>{updatingShipmentId !== null ? 'Đang xử lý...' : 'Xác nhận Giao thất bại'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
