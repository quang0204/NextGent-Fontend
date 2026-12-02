import { apiClient } from './apiClient';
import {
  storageService,
  normalizeImageMimeType,
  StoragePresignedUploadItem,
  StorageFileResponse as SharedStorageFileResponse,
} from './storageService';

export { normalizeImageMimeType };

export interface BrandItem {
  brandId: number;
  name: string;
  slug: string;
  logoUrl?: string;
  description: string;
  isVisible: boolean;
  totalProducts: number;
  categoryIds?: number[];
}

export interface BrandPayload {
  name: string;
  slug?: string;
  logoUrl?: string;
  logoUploadId?: string;
  description?: string;
  isVisible?: boolean;
  categoryIds?: number[];
}

export type PresignedUploadItem = StoragePresignedUploadItem;
export type StorageFileResponse = SharedStorageFileResponse & { brandId?: number };

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
  error?: string;
  timestamp?: string;
}

const brandsCache = new Map<string, { data: ApiResponse<BrandItem[]>; ts: number }>();
const brandsInflight = new Map<string, Promise<ApiResponse<BrandItem[]>>>();
const BRANDS_TTL_MS = 20_000;

const invalidateBrandsCache = () => {
  brandsCache.clear();
};

export const brandService = {
  // API 3.6: Danh sách thương hiệu đối tác (Public/Admin, hỗ trợ categoryId)
  async getBrands(includeHidden = true, categoryId?: number): Promise<ApiResponse<BrandItem[]>> {
    const key = `${includeHidden}:${categoryId ?? 'all'}`;
    const cached = brandsCache.get(key);
    if (cached && Date.now() - cached.ts < BRANDS_TTL_MS) {
      return cached.data;
    }
    const inflight = brandsInflight.get(key);
    if (inflight) return inflight;

    const params: Record<string, any> = { includeHidden };
    if (categoryId !== undefined && categoryId !== null) {
      params.categoryId = categoryId;
    }
    const req = apiClient
      .get<ApiResponse<BrandItem[]>>('/brands', { params })
      .then((res) => {
        brandsCache.set(key, { data: res.data, ts: Date.now() });
        return res.data;
      })
      .finally(() => {
        brandsInflight.delete(key);
      });

    brandsInflight.set(key, req);
    return req;
  },

  // API 3.8: Thêm mới thương hiệu (STAFF / ADMIN)
  async createBrand(payload: BrandPayload): Promise<ApiResponse<BrandItem>> {
    const res = await apiClient.post<ApiResponse<BrandItem>>('/admin/brands', payload);
    invalidateBrandsCache();
    return res.data;
  },

  // API 3.9: Cập nhật thương hiệu (STAFF / ADMIN)
  async updateBrand(id: number, payload: BrandPayload): Promise<ApiResponse<BrandItem>> {
    const res = await apiClient.put<ApiResponse<BrandItem>>(`/admin/brands/${id}`, payload);
    invalidateBrandsCache();
    return res.data;
  },

  // API 3.10: Xóa thương hiệu (duy nhất ADMIN)
  async deleteBrand(id: number): Promise<ApiResponse<null>> {
    const res = await apiClient.delete<ApiResponse<null>>(`/admin/brands/${id}`);
    invalidateBrandsCache();
    return res.data;
  },

  // API Xóa riêng logo thương hiệu (STAFF / ADMIN)
  async deleteBrandLogo(id: number): Promise<ApiResponse<null>> {
    const res = await apiClient.delete<ApiResponse<null>>(`/admin/brands/${id}/logo`);
    invalidateBrandsCache();
    return res.data;
  },

  // Storage API 1: Tạo liên kết Presigned URL tải ảnh trực tiếp lên MinIO
  createPresignedUrls(payload: {
    storageType: 'BRANDS';
    brandId?: number;
    files: Array<{ fileName: string; contentType: string; fileSize: number }>;
  }): Promise<ApiResponse<PresignedUploadItem[]>> {
    return storageService.createPresignedUrls(payload);
  },

  // Storage API 2: Tải dữ liệu nhị phân trực tiếp lên MinIO bằng HTTP PUT
  uploadBinaryToMinio(
    uploadUrl: string,
    file: File | Blob,
    requiredHeaders?: Record<string, string>
  ): Promise<void> {
    return storageService.uploadBinaryToMinio(uploadUrl, file, requiredHeaders);
  },

  // Storage API 3: Xác nhận tải lên hoàn tất và kiểm tra magic bytes
  confirmUpload(payload: { uploadId: string; objectKey: string }): Promise<ApiResponse<StorageFileResponse>> {
    return storageService.confirmUpload(payload);
  },
};
