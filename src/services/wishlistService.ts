import { apiClient } from './apiClient';

export interface WishlistItem {
  wishlistId: number;
  productId: number;
  productName: string;
  slug?: string;
  thumbnailUrl: string;
  basePrice: number;
  priceFrom: number;
  status: string;
  images: string[];
  specs: string[];
  variantCount: number;
  addedAt: string;
}

export interface WishlistResponse {
  items: WishlistItem[];
  total: number;
  pageInfo: {
    page: number;
    size: number;
    totalPages: number;
    totalElements: number;
    hasNext: boolean;
  };
}

export interface WishlistToggleResponse {
  productId: number;
  isFavorite: boolean;
  message: string;
}

export const wishlistService = {
  /**
   * API 13.1: GET /api/v1/wishlists
   * Lấy danh sách sản phẩm yêu thích (Client - Auth)
   */
  async getWishlist(
    pageOrParams: number | { page?: number; size?: number } = 1,
    sizeArg: number = 10
  ): Promise<WishlistResponse> {
    const page = typeof pageOrParams === 'object' ? (pageOrParams.page ?? 1) : pageOrParams;
    const size = typeof pageOrParams === 'object' ? (pageOrParams.size ?? 10) : sizeArg;
    const res = await apiClient.get<{
      success: boolean;
      data: WishlistResponse;
    }>('/wishlists', {
      params: { page, size },
    });

    if (!res.data?.data) {
      throw new Error('Không thể tải danh sách yêu thích từ máy chủ.');
    }
    return res.data.data;
  },

  /**
   * API 13.2: POST /api/v1/wishlists/toggle
   * Thêm hoặc bỏ yêu thích sản phẩm (Client - Auth)
   */
  async toggleWishlist(productId: number): Promise<WishlistToggleResponse> {
    const res = await apiClient.post<{
      success: boolean;
      data: WishlistToggleResponse;
    }>('/wishlists/toggle', { productId });

    if (!res.data?.data) {
      throw new Error('Không thể cập nhật danh sách yêu thích trên máy chủ.');
    }
    return res.data.data;
  },
};
