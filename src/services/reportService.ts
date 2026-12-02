import { apiClient } from './apiClient';

export interface TopSellingItemResponse {
  rank: number;
  productId: number;
  variantId?: number;
  sku: string;
  productName: string;
  color?: string;
  rom?: string;
  imageUrl?: string;
  unitPrice: number;
  unitsSold: number;
  totalRevenue: number;
  revenueShare: number;
  onHandQty: number;
  availableQty: number;
  orderCount: number;
}

export interface SlowMovingItemResponse {
  productId: number;
  variantId?: number;
  sku: string;
  productName: string;
  color?: string;
  rom?: string;
  imageUrl?: string;
  onHandQty: number;
  availableQty: number;
  unitPrice: number;
  unitsSold: number;
  tiedCapital: number;
  daysInStock: number;
  severity: 'CRITICAL' | 'WARNING' | 'ATTENTION';
  recommendedPolicy: string;
  suggestedDiscountPercent: number;
}

export interface SlowMovingReportResponse {
  items: SlowMovingItemResponse[];
  totalCount: number;
  totalSlowCapital: number;
  totalSlowStock: number;
  criticalCount?: number;
  warningCount?: number;
  attentionCount?: number;
  analyzedAt?: string;
}

export interface RevenueTimelinePoint {
  label: string;
  date?: string;
  dateKey?: string;
  revenue: number;
  orderCount: number;
}

export interface RevenueCategoryBreakdown {
  categoryId: number;
  categoryName: string;
  revenue: number;
  unitsSold: number;
  percentage: number;
}

export interface RevenueBrandBreakdown {
  brandId: number;
  brandName: string;
  revenue: number;
  unitsSold: number;
  percentage: number;
}

export interface RevenueAnalyticsResponse {
  period: 'DAY' | 'WEEK' | 'MONTH';
  allTimeTotalRevenue?: number;
  allTimeTotalOrders?: number;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  monthOverMonthGrowthPercent?: number | null;
  timeline: RevenueTimelinePoint[];
  byCategory: RevenueCategoryBreakdown[];
  byBrand: RevenueBrandBreakdown[];
}

export const reportService = {
  /**
   * API Báo cáo biểu đồ doanh thu theo Ngày, Tuần, Tháng, Danh mục và Thương hiệu từ CSDL
   */
  async getRevenueAnalytics(period: 'DAY' | 'WEEK' | 'MONTH' = 'DAY'): Promise<RevenueAnalyticsResponse> {
    const res = await apiClient.get('/admin/reports/revenue-analytics', { params: { period } });
    const body = res.data;
    const data = body?.data || body;
    if (data && (Array.isArray(data.timeline) || Array.isArray(data.byCategory))) {
      const formattedTimeline: RevenueTimelinePoint[] = Array.isArray(data.timeline)
        ? data.timeline.map((t: any) => ({
            label: t.label || t.date || '',
            date: t.date || t.dateKey || '',
            dateKey: t.date || t.dateKey || t.label || '',
            revenue: Number(t.revenue) || 0,
            orderCount: Number(t.orderCount) || 0,
          }))
        : [];

      const formattedCategory: RevenueCategoryBreakdown[] = Array.isArray(data.byCategory)
        ? data.byCategory.map((c: any) => ({
            categoryId: Number(c.categoryId) || 0,
            categoryName: c.categoryName || 'Khác',
            revenue: Number(c.revenue) || 0,
            unitsSold: Number(c.unitsSold) || 0,
            percentage: Number(c.percentage) || 0,
          }))
        : [];

      const formattedBrand: RevenueBrandBreakdown[] = Array.isArray(data.byBrand)
        ? data.byBrand.map((b: any) => ({
            brandId: Number(b.brandId) || 0,
            brandName: b.brandName || 'Khác',
            revenue: Number(b.revenue) || 0,
            unitsSold: Number(b.unitsSold) || 0,
            percentage: Number(b.percentage) || 0,
          }))
        : [];

      return {
        period: (data.period as any) || period,
        allTimeTotalRevenue:
          data.allTimeTotalRevenue !== undefined && data.allTimeTotalRevenue !== null
            ? Number(data.allTimeTotalRevenue) || 0
            : undefined,
        allTimeTotalOrders:
          data.allTimeTotalOrders !== undefined && data.allTimeTotalOrders !== null
            ? Number(data.allTimeTotalOrders) || 0
            : undefined,
        totalRevenue: Number(data.totalRevenue) || 0,
        totalOrders: Number(data.totalOrders) || 0,
        averageOrderValue: Number(data.averageOrderValue) || 0,
        monthOverMonthGrowthPercent:
          data.monthOverMonthGrowthPercent !== undefined &&
          data.monthOverMonthGrowthPercent !== null &&
          data.monthOverMonthGrowthPercent !== '' &&
          Number.isFinite(Number(data.monthOverMonthGrowthPercent))
            ? Number(data.monthOverMonthGrowthPercent)
            : null,
        timeline: formattedTimeline,
        byCategory: formattedCategory,
        byBrand: formattedBrand,
      };
    }

    throw new Error('Dữ liệu báo cáo doanh thu từ máy chủ không hợp lệ.');
  },

  /**
   * API Báo cáo Top 10 sản phẩm/biến thể bán chạy nhất & doanh thu cao nhất
   */
  async getTopSelling(params?: {
    metric?: 'REVENUE' | 'UNITS';
    scope?: 'VARIANT' | 'PRODUCT';
    limit?: number;
    timeRange?: 'ALL' | 'MONTH' | '7DAYS';
    categoryId?: number;
  }): Promise<TopSellingItemResponse[]> {
    const res = await apiClient.get('/admin/reports/top-selling', { params });
    const body = res.data;
    return body?.data || body || [];
  },

  /**
   * API Báo cáo hàng bán chậm, tồn kho lâu ngày để có chính sách xả hàng
   */
  async getSlowMoving(params?: {
    minDays?: number;
    maxUnitsSold?: number;
    keyword?: string;
    severity?: string;
    sortBy?: 'CAPITAL' | 'STOCK' | 'AGE';
    categoryId?: number;
  }): Promise<SlowMovingReportResponse> {
    const res = await apiClient.get('/admin/reports/slow-moving', { params });
    const body = res.data;
    const raw = body?.data || body;
    const items: SlowMovingItemResponse[] = Array.isArray(raw?.items) ? raw.items : [];
    return {
      items,
      totalCount: typeof raw?.totalCount === 'number' ? raw.totalCount : items.length,
      totalSlowCapital: Number(raw?.totalSlowCapital ?? 0),
      totalSlowStock: Number(raw?.totalSlowStock ?? 0),
      criticalCount: raw?.criticalCount ?? items.filter((i) => i.severity === 'CRITICAL').length,
      warningCount: raw?.warningCount ?? items.filter((i) => i.severity === 'WARNING').length,
      attentionCount: raw?.attentionCount ?? items.filter((i) => i.severity === 'ATTENTION').length,
      analyzedAt: raw?.analyzedAt || new Date().toISOString(),
    };
  }
};
