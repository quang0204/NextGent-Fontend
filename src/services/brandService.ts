import { apiClient } from './apiClient';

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

export interface PresignedUploadItem {
  uploadId: string;
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
  requiredHeaders?: Record<string, string>;
}

const EXT_TO_IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

/**
 * Chuẩn hóa MIME type trước khi xin presigned URL và upload PUT lên MinIO.
 * Đảm bảo khớp logic normalizeMimeType phía Backend (image/jpg -> image/jpeg, lowercase).
 */
export function normalizeImageMimeType(mimeType?: string | null, fileName?: string): string {
  const clean = (mimeType || '').trim().toLowerCase().split(';')[0].trim();
  if (clean === 'image/jpg') {
    return 'image/jpeg';
  }
  if (clean.startsWith('image/')) {
    return clean;
  }
  const ext = (fileName || '').split('.').pop()?.trim().toLowerCase();
  if (ext && EXT_TO_IMAGE_MIME[ext]) {
    return EXT_TO_IMAGE_MIME[ext];
  }
  return 'image/png';
}

export interface StorageFileResponse {
  uploadId: string;
  objectKey: string;
  canonicalUrl: string;
  accessUrl: string;
  brandId?: number;
  status: string;
}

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

  // API 3.7: Chi tiết thương hiệu (Public/Admin)
  async getBrandById(id: number): Promise<ApiResponse<BrandItem>> {
    const res = await apiClient.get<ApiResponse<BrandItem>>(`/brands/${id}`);
    return res.data;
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
  async createPresignedUrls(payload: {
    storageType: 'BRANDS';
    brandId?: number;
    files: Array<{ fileName: string; contentType: string; fileSize: number }>;
  }): Promise<ApiResponse<PresignedUploadItem[]>> {
    const res = await apiClient.post<ApiResponse<PresignedUploadItem[]>>('/storage/presigned-urls', payload);
    return res.data;
  },

  // Storage API 2: Tải dữ liệu nhị phân trực tiếp lên MinIO bằng HTTP PUT
  async uploadBinaryToMinio(
    uploadUrl: string,
    file: File | Blob,
    requiredHeaders?: Record<string, string>
  ): Promise<void> {
    const fileName = file instanceof File ? file.name : undefined;
    const contentType =
      requiredHeaders?.['Content-Type'] ||
      requiredHeaders?.['content-type'] ||
      normalizeImageMimeType(file.type, fileName);

    const response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        ...requiredHeaders,
        'Content-Type': contentType,
      },
      body: file,
    });
    if (!response.ok) {
      throw new Error(`Tải lên MinIO thất bại (HTTP ${response.status})`);
    }
  },

  // Storage API 3: Xác nhận tải lên hoàn tất và kiểm tra magic bytes
  async confirmUpload(payload: { uploadId: string; objectKey: string }): Promise<ApiResponse<StorageFileResponse>> {
    const res = await apiClient.post<ApiResponse<StorageFileResponse>>('/storage/confirm', payload);
    return res.data;
  },
};
