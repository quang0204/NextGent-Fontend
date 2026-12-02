import { apiClient } from './apiClient';
import { VariantSchemaField } from '../types/product';

export interface CategoryItem {
  categoryId: number;
  parentId: number | null;
  parentName?: string;
  name: string;
  slug: string;
  description: string;
  isVisible: boolean;
  productCount: number;
  variantSchema?: VariantSchemaField[];
  effectiveVariantSchema?: VariantSchemaField[];
  children?: CategoryItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryPayload {
  parentId?: number | null;
  name: string;
  slug?: string;
  description?: string;
  isVisible?: boolean;
  variantSchema?: VariantSchemaField[];
}

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
  error?: string;
  timestamp?: string;
}

const categoriesCache = new Map<string, { data: ApiResponse<CategoryItem[]>; ts: number }>();
const categoriesInflight = new Map<string, Promise<ApiResponse<CategoryItem[]>>>();
const CATEGORIES_TTL_MS = 20_000;

const invalidateCategoriesCache = () => {
  categoriesCache.clear();
};

export const categoryService = {
  // API 3.1: Lấy cây danh mục phân cấp cha/con (Public/Admin)
  async getCategories(includeHidden = true): Promise<ApiResponse<CategoryItem[]>> {
    const key = String(includeHidden);
    const cached = categoriesCache.get(key);
    if (cached && Date.now() - cached.ts < CATEGORIES_TTL_MS) {
      return cached.data;
    }
    const inflight = categoriesInflight.get(key);
    if (inflight) return inflight;

    const req = apiClient
      .get<ApiResponse<CategoryItem[]>>('/categories', { params: { includeHidden } })
      .then((res) => {
        categoriesCache.set(key, { data: res.data, ts: Date.now() });
        return res.data;
      })
      .finally(() => {
        categoriesInflight.delete(key);
      });

    categoriesInflight.set(key, req);
    return req;
  },

  // API 3.2: Chi tiết 1 danh mục sản phẩm (Public/Admin)
  async getCategoryById(id: number): Promise<ApiResponse<CategoryItem>> {
    const res = await apiClient.get<ApiResponse<CategoryItem>>(`/categories/${id}`);
    return res.data;
  },

  // API 3.3: Tạo mới danh mục sản phẩm (STAFF / ADMIN)
  async createCategory(payload: CategoryPayload): Promise<ApiResponse<CategoryItem>> {
    const res = await apiClient.post<ApiResponse<CategoryItem>>('/admin/categories', payload);
    invalidateCategoriesCache();
    return res.data;
  },

  // API 3.4: Cập nhật thông tin danh mục (STAFF / ADMIN)
  async updateCategory(id: number, payload: CategoryPayload): Promise<ApiResponse<CategoryItem>> {
    const res = await apiClient.put<ApiResponse<CategoryItem>>(`/admin/categories/${id}`, payload);
    invalidateCategoriesCache();
    return res.data;
  },

  // API 3.5: Xóa danh mục (duy nhất ADMIN)
  async deleteCategory(id: number): Promise<ApiResponse<null>> {
    const res = await apiClient.delete<ApiResponse<null>>(`/admin/categories/${id}`);
    invalidateCategoriesCache();
    return res.data;
  },
};
