import { apiClient } from './apiClient';

export interface StorageApiResponse<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
  error?: string;
  timestamp?: string;
}

export interface StoragePresignedUploadItem {
  uploadId: string;
  uploadUrl: string;
  bucket?: string;
  objectKey: string;
  originalFileName?: string;
  contentType?: string;
  fileSize?: number;
  expiresAt?: string;
  expiresAtEpochMs?: number;
  expiresInSeconds?: number;
  requiredHeaders?: Record<string, string>;
}

export interface StorageFileResponse {
  uploadId: string;
  imageUrl?: string;
  canonicalUrl?: string;
  accessUrl?: string;
  bucket?: string;
  objectKey: string;
  originalFileName?: string;
  contentType?: string;
  fileSize?: number;
  isPrimary?: boolean;
  sortOrder?: number;
  status?: string;
}

const EXT_TO_IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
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

export const storageService = {
  async createPresignedUrls(payload: {
    storageType: 'PRODUCTS' | 'BRANDS' | 'REVIEWS' | 'RETURNS' | string;
    productId?: number;
    brandId?: number;
    files: Array<{ fileName: string; contentType: string; fileSize: number }>;
  }): Promise<StorageApiResponse<StoragePresignedUploadItem[]>> {
    const res = await apiClient.post<StorageApiResponse<StoragePresignedUploadItem[]>>(
      '/storage/presigned-urls',
      payload
    );
    return res.data;
  },

  async uploadBinaryToMinio(
    uploadUrl: string,
    file: File | Blob,
    requiredHeaders?: Record<string, string>,
    errorContext?: string
  ): Promise<void> {
    const fileName = file instanceof File ? file.name : undefined;
    const contentType =
      requiredHeaders?.['Content-Type'] ||
      requiredHeaders?.['content-type'] ||
      normalizeImageMimeType(file.type, fileName);

    let response: Response;
    try {
      response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          ...requiredHeaders,
          'Content-Type': contentType,
        },
        body: file,
      });
    } catch {
      let origin = '';
      try {
        origin = ` (${new URL(uploadUrl).origin})`;
      } catch {
        // ignore invalid URL
      }
      const prefix = errorContext ? `${errorContext}: ` : '';
      throw new Error(
        `${prefix}Không kết nối được tới máy chủ lưu trữ ảnh${origin} (lỗi mạng hoặc CORS). Vui lòng thử lại.`
      );
    }

    if (!response.ok) {
      const prefix = errorContext ? `${errorContext} ` : 'Tải lên MinIO thất bại ';
      throw new Error(`${prefix}(HTTP ${response.status})`);
    }
  },

  async confirmUpload(payload: {
    uploadId: string;
    objectKey: string;
    isPrimary?: boolean;
    sortOrder?: number;
  }): Promise<StorageApiResponse<StorageFileResponse>> {
    const res = await apiClient.post<StorageApiResponse<StorageFileResponse>>(
      '/storage/confirm',
      payload
    );
    return res.data;
  },

  async uploadImageFile(options: {
    storageType: 'PRODUCTS' | 'BRANDS' | 'REVIEWS' | 'RETURNS' | string;
    file: File | Blob;
    fileName?: string;
    productId?: number;
    brandId?: number;
    isPrimary?: boolean;
    sortOrder?: number;
    errorContext?: string;
  }): Promise<{ uploadId: string; objectKey: string; imageUrl: string }> {
    const rawName =
      options.fileName ||
      (options.file instanceof File ? options.file.name : '') ||
      `image-${Date.now()}.png`;
    const contentType = normalizeImageMimeType(options.file.type, rawName);
    const defaultExt = MIME_TO_EXT[contentType] || 'png';
    const fileName = rawName.includes('.') ? rawName : `${rawName}.${defaultExt}`;

    const presignedRes = await this.createPresignedUrls({
      storageType: options.storageType,
      ...(options.productId !== undefined ? { productId: options.productId } : {}),
      ...(options.brandId !== undefined ? { brandId: options.brandId } : {}),
      files: [
        {
          fileName,
          contentType,
          fileSize: options.file.size,
        },
      ],
    });

    const item = presignedRes.data?.[0];
    if (!item || !item.uploadUrl) {
      throw new Error('Không nhận được liên kết tải lên từ máy chủ MinIO!');
    }

    await this.uploadBinaryToMinio(
      item.uploadUrl,
      options.file,
      item.requiredHeaders,
      options.errorContext
    );

    const confirmRes = await this.confirmUpload({
      uploadId: item.uploadId,
      objectKey: item.objectKey,
      ...(options.isPrimary !== undefined ? { isPrimary: options.isPrimary } : {}),
      ...(options.sortOrder !== undefined ? { sortOrder: options.sortOrder } : {}),
    });

    const finalUrl =
      confirmRes.data?.imageUrl ||
      confirmRes.data?.canonicalUrl ||
      confirmRes.data?.accessUrl;
    if (!finalUrl) {
      throw new Error('Máy chủ không trả về đường dẫn ảnh sau khi xác nhận!');
    }

    return {
      uploadId: confirmRes.data?.uploadId || item.uploadId,
      objectKey: confirmRes.data?.objectKey || item.objectKey,
      imageUrl: finalUrl,
    };
  },
};
