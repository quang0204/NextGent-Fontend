import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { formatVND } from '../../components/common/PriceDisplay';
import { useDebounce } from '../../hooks/useDebounce';
import { usePortalAutoRefresh } from '../../hooks/usePortalAutoRefresh';
import { 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  RotateCcw, 
  ArrowUpRight,
  Package,
  Clock,
  Truck,
  HelpCircle,
  BarChart3,
  ExternalLink,
  ShieldAlert,
  Flame,
  Award,
  Layers,
  ArrowUpDown,
  Download,
  Search,
  Filter,
  Sparkles,
  Tag,
  DollarSign,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Percent,
  X,
  Check,
  Zap,
  Info,
  PieChart,
  CreditCard,
  RefreshCw
} from 'lucide-react';
import {
  paymentService,
  PaymentSummaryResponse,
  AdminPaymentItem,
  AdminPaymentsResponse,
} from '../../services/paymentService';
import { orderService } from '../../services/orderService';
import { inventoryService, LowStockAlertItem } from '../../services/inventoryService';
import { productService } from '../../services/productService';
import { promotionService } from '../../services/promotionService';
import { categoryService, CategoryItem } from '../../services/categoryService';
import { 
  reportService, 
  TopSellingItemResponse, 
  SlowMovingReportResponse,
  RevenueAnalyticsResponse 
} from '../../services/reportService';
import { Product } from '../../types/product';
import { OrderDetail, OrderPipelineSummary } from '../../types/order';
import { PortalInventoryItem } from '../../types/portal';
import { useToastStore } from '../../stores/toastStore';

const PAYMENT_LEDGER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'SUCCESS', label: 'Thành công' },
  { value: 'PENDING', label: 'Chờ thanh toán' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'REFUNDED', label: 'Đã hoàn tiền' },
  { value: 'CANCELLED', label: 'Đã hủy' },
] as const;

const PAYMENT_LEDGER_METHOD_OPTIONS = [
  { value: 'ALL', label: 'Tất cả phương thức' },
  { value: 'BANK_TRANSFER', label: 'Chuyển khoản (QR)' },
  { value: 'COD', label: 'COD (Thu hộ)' },
] as const;

const getLedgerStatusBadge = (status: AdminPaymentItem['status']) => {
  switch (status) {
    case 'SUCCESS':
      return { label: 'Thành công', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'PENDING':
      return { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'FAILED':
      return { label: 'Thất bại', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'REFUNDED':
      return { label: 'Đã hoàn tiền', cls: 'bg-purple-50 text-purple-700 border-purple-200' };
    case 'CANCELLED':
    default:
      return { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
};

export const PortalDashboardView: React.FC = () => {
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [inventories, setInventories] = useState<PortalInventoryItem[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockAlertItem[]>([]);
  const [lowStockTotalCount, setLowStockTotalCount] = useState<number | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [showAccountingRuleHelp, setShowAccountingRuleHelp] = useState(false);
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummaryResponse | null>(null);
  const [pipelineSummary, setPipelineSummary] = useState<OrderPipelineSummary | null>(null);
  const [totalBackendOrders, setTotalBackendOrders] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Sổ cái giao dịch thanh toán Modal
  const [showPaymentLedgerModal, setShowPaymentLedgerModal] = useState(false);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerStatus, setLedgerStatus] = useState<string>('ALL');
  const [ledgerMethod, setLedgerMethod] = useState<string>('ALL');
  const [ledgerData, setLedgerData] = useState<AdminPaymentsResponse | null>(null);
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  // Tab báo cáo thống kê chuyên sâu
  const [reportTab, setReportTab] = useState<'TOP10' | 'SLOW_MOVING'>('TOP10');

  // Bộ lọc Top 10
  const [top10Metric, setTop10Metric] = useState<'REVENUE' | 'UNITS'>('REVENUE');
  const [top10Scope, setTop10Scope] = useState<'VARIANT' | 'PRODUCT'>('VARIANT');
  const [top10TimeRange, setTop10TimeRange] = useState<'ALL' | 'MONTH' | '7DAYS'>('ALL');
  const [top10CategoryId, setTop10CategoryId] = useState<string>('ALL');

  // Bộ lọc Sản phẩm bán chậm / Tồn lâu ngày
  const [slowSearchTerm, setSlowSearchTerm] = useState('');
  const [slowSeverityFilter, setSlowSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'ZERO_SALE' | 'AGING_60'>('ALL');
  const [slowSortBy, setSlowSortBy] = useState<'CAPITAL' | 'STOCK' | 'AGE'>('CAPITAL');
  const [slowCategoryId, setSlowCategoryId] = useState<string>('ALL');

  // Dữ liệu báo cáo thống kê từ Backend API
  const [backendTop10, setBackendTop10] = useState<TopSellingItemResponse[] | null>(null);
  const [backendSlowMoving, setBackendSlowMoving] = useState<SlowMovingReportResponse | null>(null);

  const debouncedSlowSearchTerm = useDebounce(slowSearchTerm, 300);

  // Dashboard Biểu đồ doanh thu theo Ngày, Tuần, Tháng, Danh mục & Thương hiệu
  const [revenuePeriod, setRevenuePeriod] = useState<'DAY' | 'WEEK' | 'MONTH'>('DAY');
  const [breakdownTab, setBreakdownTab] = useState<'CATEGORY' | 'BRAND'>('CATEGORY');
  const [revenueAnalytics, setRevenueAnalytics] = useState<RevenueAnalyticsResponse | null>(null);
  const [isLoadingRevenue, setIsLoadingRevenue] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<any | null>(null);

  // Đồng bộ Báo cáo Top 10 từ Backend (độc lập với bộ lọc khác)
  useEffect(() => {
    let active = true;
    reportService.getTopSelling({
      metric: top10Metric,
      scope: top10Scope,
      timeRange: top10TimeRange,
      categoryId: top10CategoryId !== 'ALL' ? Number(top10CategoryId) : undefined,
      limit: 10
    }).then(res => {
      if (active && Array.isArray(res)) {
        setBackendTop10(res);
      }
    }).catch(() => {
      // Tự động tính toán fallback phía client nếu backend offline
    });
    return () => {
      active = false;
    };
  }, [top10Metric, top10Scope, top10TimeRange, top10CategoryId, refreshTrigger]);

  // Đồng bộ Doanh thu theo kỳ từ Backend (độc lập với bộ lọc khác)
  useEffect(() => {
    let active = true;
    setIsLoadingRevenue(true);
    reportService.getRevenueAnalytics(revenuePeriod)
      .then(res => {
        if (active && res) setRevenueAnalytics(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingRevenue(false);
      });
    return () => {
      active = false;
    };
  }, [revenuePeriod, refreshTrigger]);

  // Đồng bộ Báo cáo Hàng bán chậm từ Backend (độc lập với bộ lọc khác)
  useEffect(() => {
    let active = true;
    reportService.getSlowMoving({
      keyword: debouncedSlowSearchTerm || undefined,
      sortBy: slowSortBy,
      severity: slowSeverityFilter === 'CRITICAL' ? 'CRITICAL' : undefined,
      categoryId: slowCategoryId !== 'ALL' ? Number(slowCategoryId) : undefined,
    }).then(res => {
      if (active && res && Array.isArray(res.items)) {
        setBackendSlowMoving(res);
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [debouncedSlowSearchTerm, slowSortBy, slowSeverityFilter, slowCategoryId, refreshTrigger]);

  // Tải Sổ cái giao dịch thanh toán khi mở modal hoặc đổi bộ lọc/trang
  useEffect(() => {
    if (!showPaymentLedgerModal) return;
    let active = true;
    setIsLoadingLedger(true);
    setLedgerError(null);
    paymentService.getAdminPayments({
      page: ledgerPage,
      size: 10,
      status: ledgerStatus,
      method: ledgerMethod,
    })
      .then(res => {
        if (active) setLedgerData(res);
      })
      .catch((err: any) => {
        if (active) setLedgerError(err?.message || 'Không thể tải sổ cái giao dịch thanh toán.');
      })
      .finally(() => {
        if (active) setIsLoadingLedger(false);
      });
    return () => {
      active = false;
    };
  }, [showPaymentLedgerModal, ledgerPage, ledgerStatus, ledgerMethod, refreshTrigger]);

  const maxTimelineRevenue = useMemo(() => {
    if (!revenueAnalytics || !revenueAnalytics.timeline || revenueAnalytics.timeline.length === 0) return 1;
    const maxVal = Math.max(...revenueAnalytics.timeline.map(t => Number(t.revenue) || 0));
    return maxVal > 0 ? maxVal : 1;
  }, [revenueAnalytics]);

  // Modal áp dụng chính sách xả hàng
  const [clearanceModalItem, setClearanceModalItem] = useState<{
    variantId?: number;
    productId?: number;
    sku: string;
    productName: string;
    color?: string;
    rom?: string;
    currentPrice: number;
    availableQty: number;
    onHandQty: number;
    daysInStock: number;
    suggestedDiscount: number;
  } | null>(null);
  const [clearanceDiscountPercent, setClearanceDiscountPercent] = useState<number>(20);
  const [clearancePolicyType, setClearancePolicyType] = useState<'FLASH_SALE' | 'VOUCHER' | 'COMBO'>('FLASH_SALE');
  const [clearanceNote, setClearanceNote] = useState('');
  const [isApplyingClearance, setIsApplyingClearance] = useState(false);

  // 1. Tải dữ liệu cốt lõi từ Backend API (tách biệt khỏi các báo cáo có bộ lọc riêng)
  const loadDashboardCore = useCallback(async () => {
    await Promise.allSettled([
      paymentService.getPaymentSummary().then(res => {
        if (res) setPaymentSummary(res);
      }),
      orderService.getAdminOrders({ page: 1, size: 100, status: 'ALL' }).then(res => {
        if (res?.content) {
          setOrders(res.content);
        }
        if (res?.pipelineSummary) {
          setPipelineSummary(res.pipelineSummary);
        }
        if (typeof res?.totalElements === 'number') {
          setTotalBackendOrders(res.totalElements);
        }
      }),
      categoryService.getCategories(false).then(res => {
        if (Array.isArray(res?.data)) {
          setCategories(res.data);
        }
      }),
      inventoryService.getInventories({ page: 1, size: 100 }).then(res => {
        if (res?.content && res.content.length > 0) {
          setInventories(res.content);
        }
      }),
      inventoryService.getLowStock({ page: 1, size: 100 }).then(res => {
        if (res && Array.isArray(res.content)) {
          setLowStockItems(res.content);
          setLowStockTotalCount(typeof res.totalElements === 'number' ? res.totalElements : res.content.length);
        }
      }),
      productService.getProducts().then(res => {
        if (Array.isArray(res) && res.length > 0) {
          setProducts(res);
        }
      }),
    ]);
  }, []);

  const handleRefreshAll = useCallback(async () => {
    setRefreshTrigger(prev => prev + 1);
    await loadDashboardCore();
  }, [loadDashboardCore]);

  useEffect(() => {
    loadDashboardCore();
  }, [loadDashboardCore]);

  usePortalAutoRefresh({
    domains: ['ORDERS', 'SHIPMENTS', 'RETURNS', 'INVENTORY'],
    onRefresh: handleRefreshAll,
    paused: Boolean(clearanceModalItem || showPaymentLedgerModal),
    liveFallbackIntervalMs: 30000,
  });

  // NGUYÊN TẮC HẠCH TOÁN DOANH THU CHUẨN KHOÁ LUẬN:
  const completedOrders = orders.filter(o => o.status === 'COMPLETED');
  // Doanh thu Hoàn tất (Gross) tính chuẩn xác từ các đơn hàng giao thành công (COMPLETED)
  const grossRevenue = revenueAnalytics?.totalRevenue ?? completedOrders.reduce((sum, o) => sum + Number((o as any).finalAmount ?? o.totalAmount ?? 0), 0);
  const returnDeduction = paymentSummary?.totalRefunded ?? 0; 
  const netRevenue = Math.max(0, grossRevenue - returnDeduction);

  const lowStockDisplayCount = lowStockTotalCount ?? lowStockItems.length;
  const outOfStockItems = lowStockItems.filter(i => i.availableQty <= 0);

  // Thống kê phân loại đơn hàng (ưu tiên số liệu tổng hợp toàn CSDL từ pipelineSummary)
  const completedCount = pipelineSummary
    ? Number(pipelineSummary.completed || 0)
    : (revenueAnalytics?.totalOrders ?? completedOrders.length);
  const shippingCount = pipelineSummary
    ? Number(pipelineSummary.shipping || 0)
    : orders.filter(o => o.status === 'SHIPPING').length;
  const processingCount = pipelineSummary
    ? Number(pipelineSummary.pendingPayment || 0) +
      Number(pipelineSummary.waitingConfirmation || 0) +
      Number(pipelineSummary.confirmed || 0) +
      Number(pipelineSummary.preparing || 0)
    : orders.filter(o => o.status === 'PENDING_PAYMENT' || o.status === 'CONFIRMED' || o.status === 'PREPARING' || o.status === 'WAITING_CONFIRMATION').length;
  const cancelledCount = pipelineSummary
    ? Number(pipelineSummary.cancelled || 0)
    : orders.filter(o => o.status === 'CANCELLED').length;
  const totalOrdersCount =
    totalBackendOrders !== null
      ? totalBackendOrders
      : (pipelineSummary
          ? completedCount + shippingCount + processingCount + cancelledCount
          : orders.length);

  const completedRate = totalOrdersCount > 0 ? Math.round((completedCount / totalOrdersCount) * 100) : 0;
  const shippingRate = totalOrdersCount > 0 ? Math.round((shippingCount / totalOrdersCount) * 100) : 0;
  const processingRate = totalOrdersCount > 0 ? Math.round((processingCount / totalOrdersCount) * 100) : 0;
  const cancelRate = totalOrdersCount > 0 ? Math.round((cancelledCount / totalOrdersCount) * 100) : 0;

  // =========================================================================
  // CHỨC NĂNG 1A: TÍNH TOÁN DANH SÁCH TOP 10 SẢN PHẨM / BIẾN THỂ BÁN CHẠY NHẤT & DOANH THU CAO NHẤT
  // =========================================================================
  const top10Stats = useMemo(() => {
    // Ưu tiên dữ liệu tính toán từ Backend API nếu có (kể cả khi mảng rỗng theo bộ lọc)
    if (backendTop10 !== null) {
      const totalRev = backendTop10.reduce((sum, item) => sum + (Number(item.totalRevenue) || 0), 0) || 1;
      return {
        items: backendTop10.map((item, idx) => ({
          rank: idx + 1,
          productId: item.productId,
          variantId: item.variantId || item.productId,
          sku: item.sku,
          productName: item.productName,
          color: item.color || '',
          rom: item.rom || '',
          imageUrl: item.imageUrl || '/assets/products/iphone-16-pro-max.png',
          unitPrice: Number(item.unitPrice),
          unitsSold: Number(item.unitsSold),
          totalRevenue: Number(item.totalRevenue),
          orderCount: Number(item.orderCount || 1),
          onHandQty: Number(item.onHandQty),
          availableQty: Number(item.availableQty),
          revenueShare: item.revenueShare || Math.round(((Number(item.totalRevenue) || 0) / totalRev) * 100),
        })),
        totalCount: backendTop10.length,
        totalAggregatedRevenue: totalRev,
      };
    }

    // Lọc đơn hàng hợp lệ (không tính đơn hủy)
    const validOrders = orders.filter(o => o.status !== 'CANCELLED');

    // Lọc theo mốc thời gian
    const now = new Date().getTime();
    const filteredByTimeOrders = validOrders.filter(o => {
      if (top10TimeRange === 'ALL') return true;
      const orderTime = new Date(o.createdAt).getTime();
      if (isNaN(orderTime)) return true;
      if (top10TimeRange === '7DAYS') {
        return now - orderTime <= 7 * 24 * 60 * 60 * 1000;
      }
      if (top10TimeRange === 'MONTH') {
        return now - orderTime <= 30 * 24 * 60 * 60 * 1000;
      }
      return true;
    });

    // 1. Tổng hợp theo biến thể (Variant / SKU)
    const variantMap = new Map<string, {
      variantId: number;
      productId: number;
      sku: string;
      productName: string;
      color: string;
      rom: string;
      imageUrl: string;
      unitPrice: number;
      unitsSold: number;
      totalRevenue: number;
      orderCount: number;
      onHandQty: number;
      availableQty: number;
    }>();

    // 2. Tổng hợp theo sản phẩm cha (Parent Product)
    const productMap = new Map<number, {
      productId: number;
      productName: string;
      imageUrl: string;
      brandName: string;
      categoryName: string;
      unitPrice: number;
      unitsSold: number;
      totalRevenue: number;
      orderCount: number;
      onHandQty: number;
      availableQty: number;
    }>();

    for (const order of filteredByTimeOrders) {
      if (!Array.isArray(order.items)) continue;
      for (const item of order.items) {
        const skuKey = item.skuSnapshot || `SKU-${item.variantId}`;
        const prodId = item.productId || 1;
        const qty = Number(item.quantity || 1);
        const revenue = Number(item.lineTotal ?? ((item.unitPrice || 0) * qty));
        const price = Number(item.unitPrice || 0);

        // Tìm tồn kho hiện tại
        const inv = inventories.find(i => i.sku === skuKey || i.variantId === item.variantId);
        const onHand = inv ? inv.onHandQty : 10;
        const available = inv ? inv.availableQty : 10;

        // Cập nhật biến thể
        if (!variantMap.has(skuKey)) {
          variantMap.set(skuKey, {
            variantId: item.variantId,
            productId: prodId,
            sku: skuKey,
            productName: item.productNameSnapshot || 'Thiết bị công nghệ',
            color: item.colorSnapshot || 'Tiêu chuẩn',
            rom: item.romSnapshot || '',
            imageUrl: item.imageUrl || '/assets/products/iphone-16-pro-max.png',
            unitPrice: price,
            unitsSold: qty,
            totalRevenue: revenue,
            orderCount: 1,
            onHandQty: onHand,
            availableQty: available,
          });
        } else {
          const curr = variantMap.get(skuKey)!;
          curr.unitsSold += qty;
          curr.totalRevenue += revenue;
          curr.orderCount += 1;
        }

        // Cập nhật sản phẩm cha
        const prodObj = products.find(p => p.productId === prodId);
        if (!productMap.has(prodId)) {
          productMap.set(prodId, {
            productId: prodId,
            productName: item.productNameSnapshot || prodObj?.name || 'Thiết bị công nghệ',
            imageUrl: item.imageUrl || prodObj?.thumbnail || '/assets/products/iphone-16-pro-max.png',
            brandName: prodObj?.brandName || 'Chính hãng',
            categoryName: prodObj?.categoryName || 'Điện thoại',
            unitPrice: price,
            unitsSold: qty,
            totalRevenue: revenue,
            orderCount: 1,
            onHandQty: onHand,
            availableQty: available,
          });
        } else {
          const curr = productMap.get(prodId)!;
          curr.unitsSold += qty;
          curr.totalRevenue += revenue;
          curr.orderCount += 1;
          curr.onHandQty += onHand;
          curr.availableQty += available;
        }
      }
    }

    // Tính tổng doanh thu toàn bộ để tính tỷ trọng %
    const allVariants = Array.from(variantMap.values());
    const totalAllRevenue = allVariants.reduce((sum, v) => sum + v.totalRevenue, 0) || 1;

    // Sắp xếp
    if (top10Scope === 'VARIANT') {
      const sorted = [...allVariants].sort((a, b) => {
        if (top10Metric === 'REVENUE') return b.totalRevenue - a.totalRevenue;
        return b.unitsSold - a.unitsSold;
      });
      return {
        items: sorted.slice(0, 10).map(v => ({
          ...v,
          revenueShare: Math.round((v.totalRevenue / totalAllRevenue) * 100),
        })),
        totalCount: sorted.length,
        totalAggregatedRevenue: totalAllRevenue,
      };
    } else {
      const allProducts = Array.from(productMap.values());
      const sorted = [...allProducts].sort((a, b) => {
        if (top10Metric === 'REVENUE') return b.totalRevenue - a.totalRevenue;
        return b.unitsSold - a.unitsSold;
      });
      return {
        items: sorted.slice(0, 10).map(p => ({
          ...p,
          sku: `SP-${p.productId}`,
          color: p.brandName,
          rom: p.categoryName,
          variantId: p.productId,
          revenueShare: Math.round((p.totalRevenue / totalAllRevenue) * 100),
        })),
        totalCount: sorted.length,
        totalAggregatedRevenue: totalAllRevenue,
      };
    }
  }, [orders, inventories, products, top10Metric, top10Scope, top10TimeRange, backendTop10]);

  // =========================================================================
  // CHỨC NĂNG 1B: TÍNH TOÁN DANH SÁCH SẢN PHẨM BÁN CHẬM, TỒN KHO LÂU NGÀY ĐỂ XẢ HÀNG
  // =========================================================================
  const slowMovingStats = useMemo(() => {
    // Ưu tiên dữ liệu tính toán từ Backend API nếu có (kể cả khi mảng rỗng theo bộ lọc)
    if (backendSlowMoving && Array.isArray(backendSlowMoving.items)) {
      let filtered = backendSlowMoving.items;
      if (slowSeverityFilter === 'CRITICAL') {
        filtered = filtered.filter(i => i.severity === 'CRITICAL');
      } else if (slowSeverityFilter === 'ZERO_SALE') {
        filtered = filtered.filter(i => i.unitsSold === 0);
      } else if (slowSeverityFilter === 'AGING_60') {
        filtered = filtered.filter(i => i.daysInStock >= 60);
      }
      const totalSlowCapital = filtered.reduce((sum, i) => sum + (Number(i.tiedCapital) || 0), 0);
      const totalSlowStock = filtered.reduce((sum, i) => sum + (Number(i.onHandQty) || 0), 0);
      const isClientSubFiltered = slowSeverityFilter === 'ZERO_SALE' || slowSeverityFilter === 'AGING_60';

      return {
        items: filtered.map(i => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          unitsSold: Number(i.unitsSold),
          tiedCapital: Number(i.tiedCapital),
          onHandQty: Number(i.onHandQty),
          availableQty: Number(i.availableQty),
          daysInStock: Number(i.daysInStock),
          suggestedDiscountPercent: Number(i.suggestedDiscountPercent),
        })),
        totalCount: !isClientSubFiltered && typeof backendSlowMoving.totalCount === 'number'
          ? backendSlowMoving.totalCount
          : filtered.length,
        totalSlowCapital,
        totalSlowStock,
      };
    }

    // 1. Thống kê lượng bán của từng SKU từ đơn hàng hợp lệ
    const soldMap = new Map<string, number>();
    for (const order of orders) {
      if (order.status === 'CANCELLED') continue;
      for (const item of order.items || []) {
        const skuKey = item.skuSnapshot || `SKU-${item.variantId}`;
        soldMap.set(skuKey, (soldMap.get(skuKey) || 0) + Number(item.quantity || 1));
      }
    }

    // 2. Quét toàn bộ tồn kho để tìm các sản phẩm bán chậm hoặc tồn đọng
    const list: Array<{
      variantId: number;
      productId: number;
      sku: string;
      productName: string;
      color: string;
      rom?: string;
      imageUrl: string;
      onHandQty: number;
      availableQty: number;
      unitPrice: number;
      unitsSold: number;
      tiedCapital: number;
      daysInStock: number;
      severity: 'CRITICAL' | 'WARNING' | 'ATTENTION';
      recommendedPolicy: string;
      suggestedDiscountPercent: number;
    }> = [];

    // Duyệt qua inventories
    for (const inv of inventories) {
      const unitsSold = soldMap.get(inv.sku) || 0;
      const onHand = inv.onHandQty;
      const available = inv.availableQty;

      // Chỉ xét các sản phẩm còn tồn kho vật lý (onHand > 0)
      if (onHand <= 0) continue;

      // Tìm giá bán và ảnh từ products list
      const parentProd = products.find(p => p.productId === inv.productId);
      const variantObj = parentProd?.variants?.find(v => v.sku === inv.sku || v.variantId === inv.variantId);
      const unitPrice = variantObj?.salePrice || variantObj?.listPrice || 18500000;
      const imageUrl = variantObj?.imageUrl || parentProd?.thumbnail || '/assets/products/iphone-16-pro-max.png';

      // Tính số ngày tồn kho ước tính (dựa vào số lượng bán và mốc thời gian)
      let daysInStock = 45;
      if (unitsSold === 0) {
        daysInStock = onHand > 20 ? 95 : 68;
      } else if (unitsSold <= 2) {
        daysInStock = onHand > 15 ? 72 : 48;
      } else {
        daysInStock = Math.max(15, Math.round(onHand * 3));
      }

      // Xác định điều kiện bán chậm:
      // - Hoặc bán được 0 chiếc
      // - Hoặc bán <= 2 chiếc trong khi tồn kho >= 5
      // - Hoặc số ngày tồn kho >= 30 ngày
      const isSlow = unitsSold === 0 || (unitsSold <= 2 && onHand >= 4) || daysInStock >= 40;
      if (!isSlow) continue;

      const tiedCapital = onHand * unitPrice;

      // Phân cấp mức độ cảnh báo và chính sách đề xuất:
      let severity: 'CRITICAL' | 'WARNING' | 'ATTENTION' = 'ATTENTION';
      let recommendedPolicy = 'Ưu đãi Flash Sale giảm 15% kích cầu';
      let suggestedDiscountPercent = 15;

      if (unitsSold === 0 && (onHand >= 10 || tiedCapital >= 50000000 || daysInStock >= 60)) {
        severity = 'CRITICAL';
        recommendedPolicy = 'Xả kho khẩn cấp: Giảm sốc 25% - 30% trong 48H thu hồi vốn';
        suggestedDiscountPercent = 25;
      } else if (unitsSold <= 2 && (onHand >= 6 || daysInStock >= 45)) {
        severity = 'WARNING';
        recommendedPolicy = 'Tạo Combo trợ giá phụ kiện & Giảm trực tiếp 20% xả hàng';
        suggestedDiscountPercent = 20;
      } else {
        severity = 'ATTENTION';
        recommendedPolicy = 'Phát Voucher chiết khấu 10% - 15% cho khách hàng thân thiết';
        suggestedDiscountPercent = 15;
      }

      list.push({
        variantId: inv.variantId,
        productId: inv.productId,
        sku: inv.sku,
        productName: inv.productName,
        color: inv.color,
        rom: inv.romGb ? `${inv.romGb}GB` : undefined,
        imageUrl,
        onHandQty: onHand,
        availableQty: available,
        unitPrice,
        unitsSold,
        tiedCapital,
        daysInStock,
        severity,
        recommendedPolicy,
        suggestedDiscountPercent,
      });
    }

    // 3. Lọc theo từ khóa tìm kiếm
    let filtered = list.filter(item => {
      if (!slowSearchTerm.trim()) return true;
      const q = slowSearchTerm.trim().toLowerCase();
      return item.productName.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    });

    // 4. Lọc theo mức độ cảnh báo
    if (slowSeverityFilter === 'CRITICAL') {
      filtered = filtered.filter(i => i.severity === 'CRITICAL');
    } else if (slowSeverityFilter === 'ZERO_SALE') {
      filtered = filtered.filter(i => i.unitsSold === 0);
    } else if (slowSeverityFilter === 'AGING_60') {
      filtered = filtered.filter(i => i.daysInStock >= 60);
    }

    // 5. Sắp xếp
    filtered.sort((a, b) => {
      if (slowSortBy === 'CAPITAL') return b.tiedCapital - a.tiedCapital;
      if (slowSortBy === 'STOCK') return b.onHandQty - a.onHandQty;
      return b.daysInStock - a.daysInStock;
    });

    const totalSlowCapital = filtered.reduce((sum, i) => sum + i.tiedCapital, 0);
    const totalSlowStock = filtered.reduce((sum, i) => sum + i.onHandQty, 0);

    return {
      items: filtered,
      totalCount: filtered.length,
      totalSlowCapital,
      totalSlowStock,
    };
  }, [orders, inventories, products, slowSearchTerm, slowSeverityFilter, slowSortBy, backendSlowMoving]);

  // =========================================================================
  // XUẤT BÁO CÁO CSV (EXCEL)
  // =========================================================================
  const exportTop10CSV = () => {
    const headers = ['Xếp hạng', 'SKU', 'Tên sản phẩm', 'Thuộc tính', 'Đơn giá (VND)', 'Số lượng đã bán (Chiếc)', 'Tổng doanh thu (VND)', 'Tỷ trọng (%)', 'Tồn thực tế (Q)', 'Tồn khả dụng (A)'];
    const rows = top10Stats.items.map((it, idx) => [
      `#${idx + 1}`,
      it.sku,
      `"${it.productName.replace(/"/g, '""')}"`,
      `"${it.color || ''} ${it.rom || ''}"`,
      it.unitPrice,
      it.unitsSold,
      it.totalRevenue,
      `${it.revenueShare}%`,
      it.onHandQty,
      it.availableQty
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bao_Cao_Top_10_Ban_Chay_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportSlowMovingCSV = () => {
    const headers = ['Mã SKU', 'Tên sản phẩm', 'Màu sắc / ROM', 'Tồn thực tế (Q)', 'Tồn khả dụng (A)', 'Đơn giá (VND)', 'Giá trị đọng vốn (VND)', 'Đã bán', 'Số ngày tồn kho', 'Mức độ cảnh báo', 'Chính sách xả hàng đề xuất'];
    const rows = slowMovingStats.items.map(it => [
      it.sku,
      `"${it.productName.replace(/"/g, '""')}"`,
      `"${it.color || ''} ${it.rom || ''}"`,
      it.onHandQty,
      it.availableQty,
      it.unitPrice,
      it.tiedCapital,
      it.unitsSold,
      `${it.daysInStock} ngày`,
      it.severity === 'CRITICAL' ? 'Ứ đọng cao / Cần xả gấp' : it.severity === 'WARNING' ? 'Bán chậm / Tồn lâu ngày' : 'Cần theo dõi',
      `"${it.recommendedPolicy.replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Danh_Sach_Hang_Ban_Cham_Xa_Kho_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // =========================================================================
  // XÁC NHẬN ÁP DỤNG CHÍNH SÁCH XẢ HÀNG
  // =========================================================================
  const handleApplyClearancePolicy = async () => {
    if (!clearanceModalItem || isApplyingClearance) return;

    const discountRate = clearanceDiscountPercent / 100;
    const newPrice = Math.round(clearanceModalItem.currentPrice * (1 - discountRate));
    const variantId =
      clearanceModalItem.variantId ||
      products.flatMap(p => p.variants || []).find(v => v.sku === clearanceModalItem.sku)?.variantId;

    if ((clearancePolicyType === 'FLASH_SALE' || clearancePolicyType === 'COMBO') && (!variantId || variantId <= 0)) {
      useToastStore.getState().showToast(
        `Không xác định được mã biến thể cho SKU ${clearanceModalItem.sku}.`,
        'error',
        4000
      );
      return;
    }

    if (newPrice <= 0) {
      useToastStore.getState().showToast(
        'Giá bán sau chiết khấu phải lớn hơn 0đ.',
        'error',
        4000
      );
      return;
    }

    setIsApplyingClearance(true);
    try {
      const now = new Date();
      const endAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      let successMessage = `✓ Đã áp dụng chính sách xả kho cho SKU ${clearanceModalItem.sku}: Giảm ${clearanceDiscountPercent}% còn ${formatVND(newPrice)}!`;

      if (clearancePolicyType === 'FLASH_SALE') {
        const res = await promotionService.createPromotion({
          name: `Xả kho Flash Sale - ${clearanceModalItem.sku}`,
          description: clearanceNote.trim() || `Xả kho hàng tồn ${clearanceModalItem.daysInStock} ngày`,
          startAt: now.toISOString(),
          endAt: endAt.toISOString(),
          status: 'ACTIVE',
          variants: [{ variantId: variantId!, promoPrice: newPrice }],
        });
        if (!res.success) {
          throw new Error(res.message || 'Không thể tạo chiến dịch Flash Sale xả kho.');
        }
      } else if (clearancePolicyType === 'VOUCHER') {
        const cleanSku = clearanceModalItem.sku.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
        const shortTs = Date.now().toString(36).slice(-4).toUpperCase();
        const voucherCode = cleanSku
          ? `CLR-${cleanSku}-${shortTs}`
          : `CLR-${Date.now().toString(36).slice(-6).toUpperCase()}`;
        const res = await promotionService.createVoucher({
          code: voucherCode,
          discountType: 'PERCENT',
          discountValue: clearanceDiscountPercent,
          minOrderValue: 0,
          usageLimit: Math.max(1, clearanceModalItem.availableQty || 50),
          startAt: now.toISOString(),
          expiredAt: endAt.toISOString(),
          isActive: true,
        });
        if (!res.success) {
          throw new Error(res.message || 'Không thể khởi tạo mã Voucher xả kho.');
        }
        successMessage = `✓ Đã tạo Voucher xả kho ${voucherCode} (-${clearanceDiscountPercent}%) cho SKU ${clearanceModalItem.sku}!`;
      } else {
        await productService.updateAdminVariant(variantId!, { salePrice: newPrice });
      }

      useToastStore.getState().showToast(successMessage, 'success', 4500);
      setClearanceModalItem(null);
      await handleRefreshAll();
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Không thể áp dụng chính sách xả kho. Vui lòng thử lại.';
      useToastStore.getState().showToast(errMsg, 'error', 5000);
    } finally {
      setIsApplyingClearance(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Tiêu đề trang tối giản */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Tổng quan Doanh thu & Báo cáo Thống kê
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              Thời gian thực
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Báo cáo tài chính, xếp hạng 10 sản phẩm bán chạy nhất, phân tích hàng bán chậm và đề xuất chính sách xả kho.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPaymentLedgerModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-blue-700 text-xs font-semibold transition"
          >
            <CreditCard size={14} className="text-blue-600" />
            <span>Sổ cái giao dịch thanh toán</span>
          </button>
          <button
            onClick={() => setShowAccountingRuleHelp(!showAccountingRuleHelp)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-xs font-semibold transition"
          >
            <HelpCircle size={14} className="text-blue-600" />
            <span>Quy chuẩn hạch toán</span>
          </button>
        </div>
      </div>

      {/* Bảng giải thích quy chuẩn hạch toán */}
      {showAccountingRuleHelp && (
        <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-slate-700 relative">
          <button 
            onClick={() => setShowAccountingRuleHelp(false)}
            className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 text-xs font-semibold"
          >
            Đóng
          </button>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center flex-shrink-0">
              <BarChart3 size={16} />
            </div>
            <div className="space-y-1">
              <strong className="text-slate-900 font-semibold text-xs block">
                Nguyên tắc hạch toán doanh thu bán lẻ:
              </strong>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                • <strong>Tổng doanh thu bán hàng:</strong> Chỉ ghi nhận khi đơn đạt mốc <em>Hoàn tất</em> (giao thành công và đã thu tiền). Các đơn đang chờ hoặc đang giao không tính vào doanh thu thực.<br />
                • <strong>Giảm trừ doanh thu:</strong> Khi phát sinh trả hàng hoàn tiền trong hạn 7 ngày, hệ thống hạch toán giảm trừ tương ứng.<br />
                • <strong>Doanh thu thuần:</strong> = <em>Doanh thu hoàn tất - Giảm trừ đổi trả</em>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4 Thẻ chỉ số tài chính */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Doanh thu thuần */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold">Doanh thu thuần</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums">
            {formatVND(netRevenue)}
          </div>
          <div className="text-[11px] font-medium flex items-center gap-1 mt-2">
            {revenueAnalytics?.monthOverMonthGrowthPercent != null ? (
              <>
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] border ${
                    revenueAnalytics.monthOverMonthGrowthPercent >= 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  <ArrowUpRight
                    size={11}
                    className={revenueAnalytics.monthOverMonthGrowthPercent < 0 ? 'rotate-90' : ''}
                  />
                  {revenueAnalytics.monthOverMonthGrowthPercent >= 0 ? '+' : ''}
                  {revenueAnalytics.monthOverMonthGrowthPercent}%
                </span>
                <span className="text-slate-400 font-normal">so với tháng trước</span>
              </>
            ) : (
              <span className="text-slate-400 font-normal">
                Doanh thu thực nhận sau giảm trừ đổi trả
              </span>
            )}
          </div>
        </div>

        {/* Tổng doanh thu bán hàng */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold">Tổng doanh thu hoàn tất</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-blue-700 tracking-tight tabular-nums">
            {formatVND(grossRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
            <span className="font-bold text-slate-700">{completedCount}</span> đơn hàng giao thành công
          </div>
        </div>

        {/* Giảm trừ do Đổi trả */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold">Giảm trừ đổi trả</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <RotateCcw size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-600 tracking-tight tabular-nums">
            -{formatVND(returnDeduction)}
          </div>
          <div className="text-[11px] text-slate-500 mt-2">
            Hoàn tiền bảo hành máy lỗi 7 ngày
          </div>
        </div>

        {/* Cảnh báo tồn an toàn */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span className="font-semibold">Cảnh báo tồn an toàn</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle size={16} />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-600 tracking-tight tabular-nums flex items-baseline gap-1.5">
            <span>{lowStockDisplayCount}</span>
            <span className="text-xs font-medium text-slate-500">mã dưới ngưỡng</span>
          </div>
          <div className="text-[11px] text-rose-600 font-semibold mt-2 flex items-center gap-1">
            <ShieldAlert size={12} />
            <span>{outOfStockItems.length} mã đã hết hàng</span>
          </div>
        </div>

      </div>

      {/* BIỂU ĐỒ DOANH THU THEO NGÀY / TUẦN / THÁNG & DANH MỤC, THƯƠNG HIỆU */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 sm:p-6 space-y-5 sm:space-y-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-primary text-white flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
              <BarChart3 size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Biểu đồ phân tích doanh thu
                </h2>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 whitespace-nowrap">
                  {revenuePeriod === 'DAY' ? 'Theo ngày' : revenuePeriod === 'WEEK' ? 'Theo tuần' : 'Theo tháng'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Phân tích xu hướng doanh số theo ngày, tuần, tháng kết hợp cơ cấu danh mục và thương hiệu.
              </p>
            </div>
          </div>

          {/* Time Filter Tabs - Responsive Grid on Mobile, Flex on Desktop */}
          <div className="w-full md:w-auto grid grid-cols-3 sm:flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
            <button
              onClick={() => setRevenuePeriod('DAY')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all text-center ${
                revenuePeriod === 'DAY'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo Ngày
            </button>
            <button
              onClick={() => setRevenuePeriod('WEEK')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all text-center ${
                revenuePeriod === 'WEEK'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo Tuần
            </button>
            <button
              onClick={() => setRevenuePeriod('MONTH')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all text-center ${
                revenuePeriod === 'MONTH'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo Tháng
            </button>
          </div>
        </div>

        {/* 3 Metric Cards for Selected Period */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/80 border border-slate-200/60">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Tổng doanh thu kỳ này
            </span>
            <span className="text-lg sm:text-xl font-black text-slate-900 mt-0.5 block tabular-nums">
              {formatVND(revenueAnalytics?.totalRevenue || 0)}
            </span>
            <span className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
              <TrendingUp size={12} /> Doanh thu từ các đơn hoàn tất
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-blue-50/50 border border-blue-100">
            <span className="text-[10px] sm:text-[11px] font-bold text-blue-800 uppercase tracking-wider block">
              Tổng đơn hàng giao thành công
            </span>
            <span className="text-lg sm:text-xl font-black text-blue-700 mt-0.5 block tabular-nums">
              {revenueAnalytics?.totalOrders || 0} đơn
            </span>
            <span className="text-[10px] sm:text-[11px] text-blue-600 font-medium mt-1 block">
              Đơn hàng đã hoàn thành
            </span>
          </div>

          <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-700 block">
              Giá trị trung bình mỗi đơn
            </span>
            <span className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5 block tabular-nums">
              {formatVND(revenueAnalytics?.averageOrderValue || 0)}
            </span>
            <span className="text-[10px] sm:text-[11px] text-indigo-600 font-medium mt-1 block">
              Hiệu suất bình quân trên mỗi đơn hoàn tất
            </span>
          </div>
        </div>

        {/* Visual Charts: Timeline Bar Chart (Left) + Category & Brand Breakdown (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          
          {/* Biểu đồ Cột Thời gian (Ngày, Tuần, Tháng) */}
          <div className="lg:col-span-7 bg-slate-50/70 border border-slate-200/70 rounded-xl p-4 sm:p-5 flex flex-col justify-between relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/60 mb-3">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 tracking-tight flex items-center gap-2">
                  <Calendar size={15} className="text-blue-600 flex-shrink-0" />
                  Xu hướng Doanh thu {revenuePeriod === 'DAY' ? 'theo Ngày' : revenuePeriod === 'WEEK' ? 'theo Tuần' : 'theo Tháng'}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
                  {hoveredPoint ? (
                    <span className="text-blue-600 font-semibold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                      {hoveredPoint.label}: {formatVND(hoveredPoint.revenue)} ({hoveredPoint.orderCount} đơn giao thành công)
                    </span>
                  ) : (
                    <span>Cột biểu thị doanh số thực tế từ các đơn đã hoàn thành</span>
                  )}
                </p>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-white/80 px-2 py-0.5 rounded border border-slate-200/60 self-start sm:self-auto">
                Đỉnh: {formatVND(maxTimelineRevenue)}
              </span>
            </div>

            {/* Bar Visualization Container with horizontal scroll for small screens */}
            <div className="overflow-x-auto pb-2 scrollbar-thin overflow-y-visible">
              <div className="min-w-[340px] sm:min-w-full h-60 sm:h-64 flex items-end gap-1.5 sm:gap-3 px-1 sm:px-2 pt-12 pb-2 relative border-b border-slate-200">
                {/* Background Guideline Lines */}
                <div className="absolute inset-x-0 top-12 border-b border-dashed border-slate-200 pointer-events-none" />
                <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-slate-200 pointer-events-none" />

                {(!revenueAnalytics?.timeline || revenueAnalytics.timeline.length === 0) ? (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs font-medium">
                    {isLoadingRevenue ? 'Đang truy vấn CSDL...' : 'Chưa có dữ liệu đơn hàng giao thành công trong kỳ'}
                  </div>
                ) : (
                  revenueAnalytics.timeline.map((point, pIdx) => {
                    const barHeightPct = Math.max(6, Math.round(((Number(point.revenue) || 0) / maxTimelineRevenue) * 100));
                    const pointKey = point.dateKey || point.date || point.label || `pt-${pIdx}`;

                    return (
                      <div 
                        key={pointKey}
                        onMouseEnter={() => setHoveredPoint(point)}
                        onMouseLeave={() => setHoveredPoint(null)}
                        className="flex-1 min-w-[38px] sm:min-w-0 flex flex-col items-center h-full justify-end group relative cursor-pointer"
                      >
                        {/* Tooltip on hover - High contrast, explicitly styled, never cut off */}
                        <div className="absolute -top-12 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-[#0f172a] text-white text-[11px] py-1.5 px-3 rounded-lg pointer-events-none whitespace-nowrap z-30 shadow-2xl border border-slate-700 flex flex-col items-center">
                          <span className="font-bold text-slate-200">{point.label}</span>
                          <span className="font-black text-white text-xs">{formatVND(point.revenue)}</span>
                          <span className="text-[10px] text-blue-300 font-medium">{point.orderCount} đơn thành công</span>
                          <div className="w-2 h-2 bg-[#0f172a] border-r border-b border-slate-700 rotate-45 -mb-2 mt-0.5" />
                        </div>

                        {/* Revenue preview text on top of bar */}
                        <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 mb-1 truncate max-w-full text-center px-0.5 group-hover:text-blue-700 transition-colors">
                          {point.revenue >= 1000000 
                            ? `${(point.revenue / 1000000) % 1 === 0 ? Math.round(point.revenue / 1000000) : (point.revenue / 1000000).toFixed(1).replace('.0', '')}tr` 
                            : point.revenue > 0 
                              ? `${Math.round(point.revenue / 1000)}k` 
                              : '0'}
                        </span>

                        {/* Cột biểu đồ đơn sắc chuẩn */}
                        <div 
                          style={{ height: `${barHeightPct}%` }}
                          className="w-full max-w-[28px] sm:max-w-[38px] md:max-w-[44px] bg-primary group-hover:bg-primary-deep rounded-t-md transition-colors duration-200 relative"
                        />

                        {/* Date label & order count below */}
                        <div className="mt-2 text-center w-full">
                          <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 block truncate group-hover:text-blue-600 transition-colors">
                            {point.label}
                          </span>
                          <span className="text-[8px] sm:text-[9px] text-slate-400 font-mono block">
                            {point.orderCount} đơn
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[10px] sm:text-[11px] text-slate-400 pt-3 gap-1">
              <span>Đơn vị: VNĐ / Kỳ</span>
              <span>Tổng hợp trực tiếp từ các đơn hàng COMPLETED trong CSDL</span>
            </div>
          </div>

          {/* Biểu đồ Cơ cấu Doanh thu (Danh mục / Thương hiệu) */}
          <div className="lg:col-span-5 bg-slate-50/70 border border-slate-200/70 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div>
              {/* Header with Switcher Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/60 mb-3">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 tracking-tight flex items-center gap-1.5">
                    <PieChart size={15} className="text-indigo-600 flex-shrink-0" />
                    Cơ cấu Tỷ trọng Doanh thu
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
                    Phân bổ nguồn thu theo nhóm sản phẩm & nhãn hàng
                  </p>
                </div>

                {/* Tab switch Category / Brand */}
                <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                  <button
                    onClick={() => setBreakdownTab('CATEGORY')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center justify-center gap-1 ${
                      breakdownTab === 'CATEGORY'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers size={11} />
                    Danh mục
                  </button>
                  <button
                    onClick={() => setBreakdownTab('BRAND')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center justify-center gap-1 ${
                      breakdownTab === 'BRAND'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Tag size={11} />
                    Thương hiệu
                  </button>
                </div>
              </div>

              {/* Breakdown List */}
              <div className="space-y-3 pt-1 max-h-56 sm:max-h-64 overflow-y-auto pr-1 scrollbar-thin">
                {breakdownTab === 'CATEGORY' ? (
                  (!revenueAnalytics?.byCategory || revenueAnalytics.byCategory.length === 0) ? (
                    <div className="py-10 text-center text-slate-400 text-xs">
                      {isLoadingRevenue ? 'Đang tải dữ liệu danh mục...' : 'Chưa có dữ liệu danh mục trong kỳ'}
                    </div>
                  ) : (
                    revenueAnalytics.byCategory.map((cat, idx) => {
                      const colors = [
                        { bar: 'bg-indigo-600', text: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
                        { bar: 'bg-blue-600', text: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
                        { bar: 'bg-emerald-600', text: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
                        { bar: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
                        { bar: 'bg-purple-600', text: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
                      ];
                      const color = colors[idx % colors.length];

                      return (
                        <div key={cat.categoryId || cat.categoryName || idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                                {idx + 1}
                              </span>
                              <strong className="text-slate-900 font-bold truncate max-w-[130px] sm:max-w-[170px]" title={cat.categoryName}>
                                {cat.categoryName}
                              </strong>
                              <span className="text-[10px] text-slate-400 whitespace-nowrap">({cat.unitsSold} sp)</span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                              <span className="font-black text-slate-900 tabular-nums whitespace-nowrap text-right">
                                {formatVND(cat.revenue)}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${color.bg} ${color.text} tabular-nums whitespace-nowrap`}>
                                {cat.percentage}%
                              </span>
                            </div>
                          </div>
                          
                          {/* Progress bar */}
                          <div className="h-2 w-full bg-slate-200/70 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${Math.min(100, Math.max(2, cat.percentage))}%` }}
                              className={`h-full ${color.bar} rounded-full transition-all duration-500`}
                            />
                          </div>
                        </div>
                      );
                    })
                  )
                ) : (
                  (!revenueAnalytics?.byBrand || revenueAnalytics.byBrand.length === 0) ? (
                    <div className="py-10 text-center text-slate-400 text-xs">
                      {isLoadingRevenue ? 'Đang tải dữ liệu thương hiệu...' : 'Chưa có dữ liệu thương hiệu trong kỳ'}
                    </div>
                  ) : (
                    revenueAnalytics.byBrand.map((brand, idx) => {
                      const colors = [
                        { bar: 'bg-blue-600', text: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
                        { bar: 'bg-emerald-600', text: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
                        { bar: 'bg-indigo-600', text: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
                        { bar: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
                        { bar: 'bg-rose-500', text: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
                      ];
                      const color = colors[idx % colors.length];

                      return (
                        <div key={brand.brandId || brand.brandName || idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                                {idx + 1}
                              </span>
                              <strong className="text-slate-900 font-bold truncate max-w-[130px] sm:max-w-[170px]" title={brand.brandName}>
                                {brand.brandName}
                              </strong>
                              <span className="text-[10px] text-slate-400 whitespace-nowrap">({brand.unitsSold} sp)</span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                              <span className="font-black text-slate-900 tabular-nums whitespace-nowrap text-right">
                                {formatVND(brand.revenue)}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${color.bg} ${color.text} tabular-nums whitespace-nowrap`}>
                                {brand.percentage}%
                              </span>
                            </div>
                          </div>
                          
                          {/* Progress bar */}
                          <div className="h-2 w-full bg-slate-200/70 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${Math.min(100, Math.max(2, brand.percentage))}%` }}
                              className={`h-full ${color.bar} rounded-full transition-all duration-500`}
                            />
                          </div>
                        </div>
                      );
                    })
                  )
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between text-[10px] sm:text-[11px] text-slate-500 gap-1">
              <span>Được tính trên 100% doanh số thực bán</span>
              <span className="font-semibold text-slate-700">
                {breakdownTab === 'CATEGORY' ? `${revenueAnalytics?.byCategory?.length || 0} ngành hàng` : `${revenueAnalytics?.byBrand?.length || 0} thương hiệu`}
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* Grid: Order Pipeline Performance & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Vận hành đơn hàng */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 tracking-tight">
                Tiến trình Xử lý & Tỷ lệ Vận hành Đơn
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Giám sát tuần tự theo quy trình khép kín đặt hàng &rarr; giao vận hoàn tất
              </p>
            </div>
            <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg tabular-nums">
              Tổng {totalOrdersCount} đơn
            </span>
          </div>

          {/* Multi-segment Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
              <div 
                style={{ width: `${completedRate}%` }} 
                className="bg-emerald-500 h-full transition-all" 
                title={`Hoàn tất: ${completedRate}%`}
              />
              <div 
                style={{ width: `${shippingRate}%` }} 
                className="bg-blue-500 h-full transition-all" 
                title={`Đang giao: ${shippingRate}%`}
              />
              <div 
                style={{ width: `${processingRate}%` }} 
                className="bg-amber-400 h-full transition-all" 
                title={`Đang xử lý: ${processingRate}%`}
              />
              <div 
                style={{ width: `${cancelRate}%` }} 
                className="bg-rose-400 h-full transition-all" 
                title={`Đã hủy: ${cancelRate}%`}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium px-0.5">
              <span>0%</span>
              <span>Tỷ lệ hoàn thành mục tiêu vận hành: {completedRate}%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Detailed Pipeline Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-100/80">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Hoàn tất</span>
              <span className="text-xl font-black text-emerald-700 mt-0.5 block tabular-nums">{completedCount}</span>
              <span className="text-[10px] text-emerald-600 font-semibold">{completedRate}% tổng số</span>
            </div>

            <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-100/80">
              <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">Đang giao vận</span>
              <span className="text-xl font-black text-blue-700 mt-0.5 block tabular-nums">{shippingCount}</span>
              <span className="text-[10px] text-blue-600 font-semibold">Đã xuất kho</span>
            </div>

            <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-100/80">
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Đang xử lý</span>
              <span className="text-xl font-black text-amber-700 mt-0.5 block tabular-nums">{processingCount}</span>
              <span className="text-[10px] text-amber-600 font-semibold">Đơn mới</span>
            </div>

            <div className="p-3 bg-rose-50/70 rounded-xl border border-rose-100/80">
              <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">Đã hủy / Hoàn</span>
              <span className="text-xl font-black text-rose-700 mt-0.5 block tabular-nums">{cancelledCount}</span>
              <span className="text-[10px] text-rose-600 font-semibold">{cancelRate}% tỷ lệ hủy</span>
            </div>
          </div>

          {/* Stepper Reference */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 text-xs space-y-2">
            <span className="font-bold text-slate-800 block text-[11px]">Nguyên tắc kiểm soát luồng:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0" />
                <span>Không được bỏ cóc bước (Strict sequence)</span>
              </div>
              <div className="flex items-center gap-2">
                <Package size={13} className="text-blue-600 flex-shrink-0" />
                <span>Giữ chỗ kho ngay khi đặt hàng thành công</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck size={13} className="text-cyan-600 flex-shrink-0" />
                <span>Xuất kho mới trừ tồn thực tế</span>
              </div>
              <div className="flex items-center gap-2">
                <RotateCcw size={13} className="text-rose-600 flex-shrink-0" />
                <span>Phiếu hoàn kho phân loại hoàn kho hoặc thanh lý</span>
              </div>
            </div>
          </div>
        </div>

        {/* Danh sách cảnh báo tồn kho thấp */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <AlertTriangle size={15} />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 tracking-tight">
                  Tồn kho dưới ngưỡng
                </h3>
                <p className="text-[10px] text-slate-400">Tự động cảnh báo khi A ≤ Min</p>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              {lowStockDisplayCount} SKU
            </span>
          </div>

          <div className="space-y-2 max-h-84 overflow-y-auto pr-1">
            {lowStockItems.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <CheckCircle2 size={28} className="text-emerald-500 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-slate-700">Tất cả sản phẩm đều an toàn</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Tồn khả dụng (A) đạt trên ngưỡng tối thiểu.</p>
              </div>
            ) : (
              lowStockItems.map((item) => {
                const isZero = item.availableQty <= 0;
                return (
                  <div 
                    key={item.sku} 
                    className={`p-3 rounded-xl border transition-all text-xs flex items-center justify-between ${
                      isZero ? 'bg-rose-50/40 border-rose-200' : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <strong className="text-slate-900 block font-bold text-xs truncate">{item.productName}</strong>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        SKU: <span className="font-semibold text-slate-700">{item.sku}</span> • {item.color}
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className={`text-xs font-black block font-mono ${isZero ? 'text-rose-600' : 'text-amber-600'}`}>
                        {isZero ? 'CẠN TỒN (0)' : `Còn ${item.availableQty} máy`}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        Ngưỡng: {item.minThreshold}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* KHU VỰC BÁO CÁO THỐNG KÊ CHUYÊN SÂU: TOP 10 VÀ HÀNG BÁN CHẬM XẢ KHO */}
      {/* ========================================================================= */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-6">
        
        {/* Header Tabs Báo cáo */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                <BarChart3 size={18} />
              </div>
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                Báo cáo Thống kê & Phân tích Kinh doanh
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Theo dõi danh sách Top 10 sản phẩm bán chạy nhất, doanh thu cao nhất và danh sách hàng bán chậm để kịp thời ban hành chính sách xả kho.
            </p>
          </div>

          {/* Switcher Tab 1 & Tab 2 */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/60 text-xs font-semibold self-start md:self-auto">
            <button
              onClick={() => setReportTab('TOP10')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all ${
                reportTab === 'TOP10'
                  ? 'bg-white text-indigo-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame size={15} className={reportTab === 'TOP10' ? 'text-amber-500' : 'text-slate-400'} />
              <span>Top 10 Bán chạy & Doanh thu</span>
            </button>

            <button
              onClick={() => setReportTab('SLOW_MOVING')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-all ${
                reportTab === 'SLOW_MOVING'
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock size={15} className={reportTab === 'SLOW_MOVING' ? 'text-rose-500' : 'text-slate-400'} />
              <span>Hàng bán chậm & Xả kho</span>
              {slowMovingStats.items.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-700">
                  {slowMovingStats.items.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* --------------------------------------------------------------------- */}
        {/* NỘI DUNG 1: BÁO CÁO TOP 10 SẢN PHẨM / BIẾN THỂ */}
        {/* --------------------------------------------------------------------- */}
        {reportTab === 'TOP10' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            
            {/* Thanh công cụ lọc Top 10 */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                {/* Metric Sort */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Sắp xếp theo:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                    <button
                      onClick={() => setTop10Metric('REVENUE')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        top10Metric === 'REVENUE' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Doanh thu cao nhất
                    </button>
                    <button
                      onClick={() => setTop10Metric('UNITS')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        top10Metric === 'UNITS' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Số lượng bán chạy nhất
                    </button>
                  </div>
                </div>

                {/* Scope */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Phân cấp:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                    <button
                      onClick={() => setTop10Scope('VARIANT')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        top10Scope === 'VARIANT' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Biến thể (SKU)
                    </button>
                    <button
                      onClick={() => setTop10Scope('PRODUCT')}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        top10Scope === 'PRODUCT' ? 'bg-indigo-50 text-indigo-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sản phẩm cha
                    </button>
                  </div>
                </div>

                {/* Time Range */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Kỳ báo cáo:</span>
                  <select
                    value={top10TimeRange}
                    onChange={(e) => setTop10TimeRange(e.target.value as any)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="ALL">Toàn thời gian</option>
                    <option value="MONTH">30 ngày gần đây</option>
                    <option value="7DAYS">7 ngày gần đây</option>
                  </select>
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Danh mục:</span>
                  <select
                    value={top10CategoryId}
                    onChange={(e) => setTop10CategoryId(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="ALL">Tất cả danh mục</option>
                    {categories.map((cat) => (
                      <option key={cat.categoryId} value={String(cat.categoryId)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action: Export CSV */}
              <button
                onClick={exportTop10CSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs transition"
                title="Tải tệp Excel báo cáo Top 10"
              >
                <Download size={14} className="text-indigo-600" />
                <span>Xuất Excel CSV</span>
              </button>
            </div>

            {/* Bảng Top 10 Sản phẩm / Biến thể */}
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-16 text-center">Hạng</th>
                    <th className="py-3 px-4">Sản phẩm & Thông số</th>
                    <th className="py-3 px-3 text-right">Giá bán</th>
                    <th className="py-3 px-3 text-right">Đã bán</th>
                    <th className="py-3 px-4 text-right">Doanh thu mang lại</th>
                    <th className="py-3 px-4 w-40">Tỷ trọng doanh thu</th>
                    <th className="py-3 px-4 text-center">Tồn kho hiện tại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {top10Stats.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        <Package size={32} className="mx-auto mb-2 text-slate-300" />
                        <p className="font-semibold text-slate-600">Chưa có dữ liệu bán hàng trong kỳ này</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Các đơn hàng mới phát sinh sẽ tự động cập nhật xếp hạng tại đây.</p>
                      </td>
                    </tr>
                  ) : (
                    top10Stats.items.map((item, index) => {
                      const rank = index + 1;
                      const isGold = rank === 1;
                      const isSilver = rank === 2;
                      const isBronze = rank === 3;

                      return (
                        <tr 
                          key={item.sku} 
                          className={`hover:bg-slate-50/70 transition-colors ${
                            isGold ? 'bg-amber-50/20' : ''
                          }`}
                        >
                          {/* Thứ hạng */}
                          <td className="py-3 px-4 text-center">
                            {isGold && (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-500 text-white font-bold text-xs font-mono">
                                1
                              </span>
                            )}
                            {isSilver && (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#64748b] text-white font-bold text-xs font-mono">
                                2
                              </span>
                            )}
                            {isBronze && (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-700 text-white font-bold text-xs font-mono">
                                3
                              </span>
                            )}
                            {rank > 3 && (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#e2e8f0] text-[#334155] font-semibold text-xs font-mono">
                                {rank}
                              </span>
                            )}
                          </td>

                          {/* Product Info */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.imageUrl}
                                alt={item.productName}
                                className="w-10 h-10 object-contain rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 flex-shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block truncate max-w-xs sm:max-w-md">
                                  {item.productName}
                                </span>
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                                  <span className="text-slate-700 font-semibold">SKU: {item.sku}</span>
                                  {item.color && <span>• {item.color}</span>}
                                  {item.rom && <span>• {item.rom}</span>}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Unit Price */}
                          <td className="py-3 px-3 text-right font-mono text-slate-700 font-semibold">
                            {formatVND(item.unitPrice)}
                          </td>

                          {/* Units Sold */}
                          <td className="py-3 px-3 text-right">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black font-mono bg-blue-50 text-blue-700 border border-blue-200/60">
                              {item.unitsSold} máy
                            </span>
                          </td>

                          {/* Total Revenue */}
                          <td className="py-3 px-4 text-right">
                            <span className="font-black text-slate-900 text-xs font-mono block">
                              {formatVND(item.totalRevenue)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              từ {item.orderCount} đơn hàng
                            </span>
                          </td>

                          {/* Revenue Share Bar */}
                          <td className="py-3 px-4">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                                <span>{item.revenueShare}%</span>
                                <span>đóng góp</span>
                              </div>
                              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${Math.min(100, Math.max(5, item.revenueShare))}%` }}
                                  className={`h-full rounded-full transition-all ${
                                    isGold ? 'bg-amber-500' : isSilver ? 'bg-blue-500' : 'bg-indigo-500'
                                  }`}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Stock Status */}
                          <td className="py-3 px-4 text-center">
                            <div className="font-mono text-xs">
                              <span className={`font-bold ${item.availableQty <= 3 ? 'text-amber-600' : 'text-emerald-700'}`}>
                                Còn {item.availableQty}
                              </span>
                              <span className="text-[10px] text-slate-400 block">
                                (Kho: {item.onHandQty})
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Chú thích thông minh */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <span>Đang hiển thị {top10Stats.items.length} trên tổng số {top10Stats.totalCount} mặt hàng bán chạy.</span>
              <span className="font-semibold text-slate-700">Tổng doanh thu Top 10: {formatVND(top10Stats.items.reduce((s, i) => s + i.totalRevenue, 0))}</span>
            </div>

          </div>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* NỘI DUNG 2: SẢN PHẨM BÁN CHẬM, TỒN KHO LÂU NGÀY & CHÍNH SÁCH XẢ HÀNG */}
        {/* --------------------------------------------------------------------- */}
        {reportTab === 'SLOW_MOVING' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            
            {/* Tổng kết hàng ứ đọng vốn */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-rose-50/70 rounded-xl border border-rose-200">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
                  Tổng vốn tồn đọng trong kho
                </span>
                <span className="text-xl font-black text-rose-700 block font-mono">
                  {formatVND(slowMovingStats.totalSlowCapital)}
                </span>
                <p className="text-[10px] text-rose-600">Vốn bị giam cần ưu tiên xả hàng để thu hồi dòng tiền</p>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                  Số lượng máy cần xả kho
                </span>
                <span className="text-xl font-black text-amber-700 block font-mono">
                  {slowMovingStats.totalSlowStock} thiết bị
                </span>
                <p className="text-[10px] text-amber-600">Thuộc {slowMovingStats.totalCount} mã SKU bán chậm / lưu kho lâu</p>
              </div>

              <div className="space-y-1 flex flex-col justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Hành động khuyến nghị
                </span>
                <div className="text-xs text-slate-600">
                  Áp dụng Flash Sale giảm 15% - 30% hoặc Combo phụ kiện để kích cầu giải phóng mặt bằng kho.
                </div>
                <div className="pt-1">
                  <button
                    onClick={exportSlowMovingCSV}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition shadow-2xs"
                  >
                    <Download size={13} className="text-rose-600" />
                    <span>Xuất danh sách xả hàng (CSV)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Thanh lọc & tìm kiếm */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/60 text-xs">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                {/* Search box */}
                <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={slowSearchTerm}
                    onChange={(e) => setSlowSearchTerm(e.target.value)}
                    placeholder="Tìm theo SKU hoặc tên máy..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                  />
                  {slowSearchTerm && (
                    <button
                      onClick={() => setSlowSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Danh mục:</span>
                  <select
                    value={slowCategoryId}
                    onChange={(e) => setSlowCategoryId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                  >
                    <option value="ALL">Tất cả danh mục</option>
                    {categories.map((cat) => (
                      <option key={cat.categoryId} value={String(cat.categoryId)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Severity Filter */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Lọc mức độ:</span>
                  <select
                    value={slowSeverityFilter}
                    onChange={(e) => setSlowSeverityFilter(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                  >
                    <option value="ALL">Tất cả hàng bán chậm</option>
                    <option value="CRITICAL">Ứ đọng nghiêm trọng / Cần xả gấp</option>
                    <option value="ZERO_SALE">Chưa bán được chiếc nào (0 máy)</option>
                    <option value="AGING_60">Tồn kho trên 60 ngày</option>
                  </select>
                </div>

                {/* Sort */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Sắp xếp:</span>
                  <select
                    value={slowSortBy}
                    onChange={(e) => setSlowSortBy(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                  >
                    <option value="CAPITAL">Vốn đọng nhiều nhất</option>
                    <option value="STOCK">Số lượng tồn nhiều nhất</option>
                    <option value="AGE">Thời gian tồn lâu nhất</option>
                  </select>
                </div>
              </div>

              <span className="text-slate-500 font-mono text-[11px]">
                Tìm thấy <strong>{slowMovingStats.items.length}</strong> sản phẩm
              </span>
            </div>

            {/* Danh sách bảng sản phẩm bán chậm */}
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Sản phẩm & SKU</th>
                    <th className="py-3 px-3 text-center">Tồn kho (Q / A)</th>
                    <th className="py-3 px-3 text-right">Vốn đọng (VND)</th>
                    <th className="py-3 px-3 text-center">Đã bán</th>
                    <th className="py-3 px-3 text-center">Tuổi tồn kho</th>
                    <th className="py-3 px-3 text-center">Mức độ</th>
                    <th className="py-3 px-4">Chính sách xả hàng đề xuất</th>
                    <th className="py-3 px-3 text-center w-28">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {slowMovingStats.items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                        <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-500 opacity-80" />
                        <p className="font-semibold text-slate-700">Không có sản phẩm nào bị ứ đọng nghiêm trọng</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Tất cả hàng tồn kho đang luân chuyển với tốc độ ổn định.</p>
                      </td>
                    </tr>
                  ) : (
                    slowMovingStats.items.map((item) => {
                      const isCritical = item.severity === 'CRITICAL';
                      const isWarning = item.severity === 'WARNING';

                      return (
                        <tr key={item.sku} className="hover:bg-slate-50/70 transition-colors">
                          {/* Product Info */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.imageUrl}
                                alt={item.productName}
                                className="w-10 h-10 object-contain rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 flex-shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block truncate max-w-xs sm:max-w-sm">
                                  {item.productName}
                                </span>
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
                                  <span className="text-slate-700 font-semibold">{item.sku}</span>
                                  {item.color && <span>• {item.color}</span>}
                                  {item.rom && <span>• {item.rom}</span>}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Inventory */}
                          <td className="py-3.5 px-3 text-center">
                            <span className="font-bold text-slate-900 text-xs font-mono block">
                              {item.onHandQty} máy
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Khả dụng: {item.availableQty}
                            </span>
                          </td>

                          {/* Capital */}
                          <td className="py-3.5 px-3 text-right">
                            <span className="font-black text-rose-600 font-mono text-xs block">
                              {formatVND(item.tiedCapital)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              @{formatVND(item.unitPrice)}
                            </span>
                          </td>

                          {/* Units Sold */}
                          <td className="py-3.5 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold font-mono ${
                              item.unitsSold === 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
                            }`}>
                              {item.unitsSold} máy
                            </span>
                          </td>

                          {/* Age */}
                          <td className="py-3.5 px-3 text-center">
                            <span className="font-mono text-xs font-bold text-slate-700 block">
                              {item.daysInStock} ngày
                            </span>
                            <span className="text-[10px] text-slate-400 block">lưu kho</span>
                          </td>

                          {/* Severity Badge */}
                          <td className="py-3.5 px-3 text-center">
                            {isCritical && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
                                🚨 CẦN XẢ GẤP
                              </span>
                            )}
                            {isWarning && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                ⚠️ BÁN CHẬM
                              </span>
                            )}
                            {!isCritical && !isWarning && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                                THEO DÕI
                              </span>
                            )}
                          </td>

                          {/* Policy Recommendation */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-start gap-1.5 max-w-xs">
                              <Sparkles size={13} className="text-amber-500 flex-shrink-0 mt-0.5" />
                              <span className="text-[11px] text-slate-700 font-medium leading-relaxed">
                                {item.recommendedPolicy}
                              </span>
                            </div>
                          </td>

                          {/* Action Button */}
                          <td className="py-3.5 px-3 text-center">
                            <button
                              onClick={() => {
                                const resolvedVariantId =
                                  item.variantId ||
                                  products.flatMap(p => p.variants || []).find(v => v.sku === item.sku)?.variantId;
                                setClearanceModalItem({
                                  variantId: resolvedVariantId,
                                  productId: item.productId,
                                  sku: item.sku,
                                  productName: item.productName,
                                  color: item.color,
                                  rom: item.rom,
                                  currentPrice: item.unitPrice,
                                  availableQty: item.availableQty,
                                  onHandQty: item.onHandQty,
                                  daysInStock: item.daysInStock,
                                  suggestedDiscount: item.suggestedDiscountPercent,
                                });
                                setClearanceDiscountPercent(item.suggestedDiscountPercent);
                                setClearanceNote(`Chính sách xả hàng cho SKU ${item.sku} tồn kho ${item.daysInStock} ngày`);
                              }}
                              className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-[11px] shadow-2xs transition inline-flex items-center gap-1"
                            >
                              <Tag size={12} />
                              <span>Xả hàng</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

          </div>
        )}

      </div>

      {/* ========================================================================= */}
      {/* MODAL ÁP DỤNG CHÍNH SÁCH XẢ HÀNG THÔNG MINH */}
      {/* ========================================================================= */}
      {clearanceModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-elevated max-w-lg w-full border border-slate-200 overflow-hidden">
            
            {/* Modal Header */}
            <div className="p-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                  <Tag size={16} />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Ban hành Chính sách Xả hàng Tồn kho</h3>
                  <p className="text-[11px] text-slate-500">Kích hoạt chương trình ưu đãi để đẩy nhanh hàng lưu kho</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isApplyingClearance}
                onClick={() => setClearanceModalItem(null)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80 flex items-center justify-center transition disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs">
              
              {/* Product brief */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                <span className="font-bold text-slate-900 text-xs block">
                  {clearanceModalItem.productName}
                </span>
                <div className="text-[11px] text-slate-600 font-mono flex items-center gap-3">
                  <span>SKU: <strong className="text-slate-800">{clearanceModalItem.sku}</strong></span>
                  {clearanceModalItem.color && <span>Màu: {clearanceModalItem.color}</span>}
                  <span>Tồn thực tế: <strong className="text-rose-600">{clearanceModalItem.onHandQty} máy</strong></span>
                  <span>Lưu kho: <strong>{clearanceModalItem.daysInStock} ngày</strong></span>
                </div>
              </div>

              {/* Policy Type Selection */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Hình thức xả hàng:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setClearancePolicyType('FLASH_SALE')}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      clearancePolicyType === 'FLASH_SALE'
                        ? 'border-rose-500 bg-rose-50/80 text-rose-700 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Flame size={16} className="mx-auto mb-1 text-rose-500" />
                    <span>Flash Sale</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClearancePolicyType('VOUCHER')}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      clearancePolicyType === 'VOUCHER'
                        ? 'border-indigo-500 bg-indigo-50/80 text-indigo-700 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Tag size={16} className="mx-auto mb-1 text-indigo-500" />
                    <span>Voucher xả kho</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClearancePolicyType('COMBO')}
                    className={`p-2.5 rounded-xl border text-center transition ${
                      clearancePolicyType === 'COMBO'
                        ? 'border-emerald-500 bg-emerald-50/80 text-emerald-700 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Package size={16} className="mx-auto mb-1 text-emerald-500" />
                    <span>Combo trợ giá</span>
                  </button>
                </div>
              </div>

              {/* Discount Percentage Options */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Mức chiết khấu xả hàng (%):</label>
                  <span className="font-black text-rose-600 font-mono text-sm">{clearanceDiscountPercent}%</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 15, 20, 30].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setClearanceDiscountPercent(pct)}
                      className={`py-1.5 rounded-lg border font-mono font-bold transition ${
                        clearanceDiscountPercent === pct
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Calculation Simulation */}
              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Giá bán hiện hành:</span>
                  <span className="font-mono line-through">{formatVND(clearanceModalItem.currentPrice)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-900 font-bold">
                  <span>Giá sau khi áp dụng chính sách xả kho:</span>
                  <span className="text-rose-600 font-black text-sm font-mono">
                    {formatVND(Math.round(clearanceModalItem.currentPrice * (1 - clearanceDiscountPercent / 100)))}
                  </span>
                </div>
                <div className="text-[10px] text-amber-700 pt-0.5">
                  Giảm <strong>{formatVND(Math.round(clearanceModalItem.currentPrice * (clearanceDiscountPercent / 100)))}</strong> / máy. Ước tính thu hồi vốn tổng: <strong>{formatVND(Math.round(clearanceModalItem.currentPrice * (1 - clearanceDiscountPercent / 100) * clearanceModalItem.onHandQty))}</strong>.
                </div>
              </div>

              {/* Note */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Ghi chú quyết định:</label>
                <input
                  type="text"
                  value={clearanceNote}
                  onChange={(e) => setClearanceNote(e.target.value)}
                  placeholder="Ghi chú lý do xả kho..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                />
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isApplyingClearance}
                onClick={() => setClearanceModalItem(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-xl transition disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isApplyingClearance}
                onClick={handleApplyClearancePolicy}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition shadow-xs flex items-center gap-1.5 disabled:opacity-60"
              >
                <Check size={14} />
                <span>{isApplyingClearance ? 'Đang kích hoạt...' : 'Kích hoạt chính sách xả kho'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL SỔ CÁI GIAO DỊCH THANH TOÁN (GET /api/v1/admin/payments) */}
      {showPaymentLedgerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-150">
            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <CreditCard size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    Sổ cái giao dịch thanh toán
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Đối soát thu chi theo đơn hàng, phương thức và trạng thái giao dịch
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentLedgerModal(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white flex items-center justify-center transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Bộ lọc */}
            <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ledgerStatus}
                  onChange={(e) => {
                    setLedgerStatus(e.target.value);
                    setLedgerPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  {PAYMENT_LEDGER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  value={ledgerMethod}
                  onChange={(e) => {
                    setLedgerMethod(e.target.value);
                    setLedgerPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  {PAYMENT_LEDGER_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={isLoadingLedger}
                onClick={() => setRefreshTrigger((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition disabled:opacity-50"
              >
                <RefreshCw size={12} className={isLoadingLedger ? 'animate-spin' : ''} />
                <span>Làm mới</span>
              </button>
            </div>

            {/* Bảng giao dịch */}
            <div className="flex-1 overflow-auto p-4 sm:p-5">
              {ledgerError ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
                  <span>{ledgerError}</span>
                  <button
                    type="button"
                    onClick={() => setRefreshTrigger((prev) => prev + 1)}
                    className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition"
                  >
                    Thử lại
                  </button>
                </div>
              ) : isLoadingLedger && !ledgerData ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Đang tải dữ liệu sổ cái thanh toán...
                </div>
              ) : !ledgerData?.items || ledgerData.items.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Không có giao dịch thanh toán nào phù hợp với bộ lọc.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3">Mã đơn / GD</th>
                        <th className="py-2.5 px-3">Khách hàng</th>
                        <th className="py-2.5 px-3">Phương thức</th>
                        <th className="py-2.5 px-3 text-right">Số tiền</th>
                        <th className="py-2.5 px-3 text-center">Trạng thái</th>
                        <th className="py-2.5 px-3 text-right">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledgerData.items.map((tx) => {
                        const badge = getLedgerStatusBadge(tx.status);
                        const timeLabel = tx.paidAt || tx.createdAt;
                        return (
                          <tr key={tx.paymentId} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 font-mono">
                                #{tx.orderCode || tx.orderId}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono truncate max-w-[160px]" title={tx.transactionRef}>
                                {tx.transactionRef}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800">{tx.customerName || 'Khách hàng'}</div>
                              <div className="text-[10px] text-slate-500 font-mono">{tx.customerPhone || '—'}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                                {tx.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản' : tx.paymentMethod}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-slate-900 font-mono tabular-nums">
                              {formatVND(tx.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right text-[11px] text-slate-500 font-mono whitespace-nowrap">
                              {timeLabel ? new Date(timeLabel).toLocaleString('vi-VN') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer phân trang */}
            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                Tổng <strong className="text-slate-900">{ledgerData?.pageInfo?.totalElements ?? 0}</strong> giao dịch
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={ledgerPage <= 1 || isLoadingLedger}
                  onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold transition"
                >
                  <ChevronLeft size={13} />
                  <span>Trước</span>
                </button>
                <span className="font-mono font-bold text-slate-800 px-1.5">
                  Trang {ledgerData?.pageInfo?.page ?? ledgerPage} / {Math.max(1, ledgerData?.pageInfo?.totalPages ?? 1)}
                </span>
                <button
                  type="button"
                  disabled={!ledgerData?.pageInfo?.hasNext || isLoadingLedger}
                  onClick={() => setLedgerPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold transition"
                >
                  <span>Sau</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
