import { apiClient } from './apiClient';
import { Product, ProductVariant, Brand, AdminProductDetailResponse, ProductSpecGroup, VariantSchemaField } from '../types/product';
import { ProductReview } from '../types/review';
import { sharedStore } from './sharedStore';
import { reviewService } from './feedbackService';
import { resolveColorHex } from '../utils/colorUtils';
import { normalizeImageMimeType } from './brandService';

export { normalizeImageMimeType };

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

type BackendProductImageDto = string | { imageUrl?: string; isPrimary?: boolean };

interface BackendSpecItemDto {
  specName?: string;
  name?: string;
  specValue?: string;
  value?: string;
}

interface BackendSpecGroupDto {
  groupName?: string;
  items?: BackendSpecItemDto[];
}

interface BackendVariantDto {
  variantId?: number;
  sku?: string;
  variantName?: string;
  color?: string;
  colorHex?: string;
  ramGb?: number | null;
  romGb?: number | null;
  connectionType?: string;
  attributes?: Record<string, string | number | boolean | null>;
  compareAtPrice?: number;
  listPrice?: number;
  salePrice?: number;
  promoPrice?: number;
  price?: number;
  availableQty?: number;
  onHandQty?: number;
  reservedQty?: number;
  imageUrl?: string;
  isActive?: boolean;
  status?: string;
}

interface BackendCategoryRefDto {
  categoryId?: number;
  name?: string;
  effectiveVisible?: boolean;
  parentId?: number | null;
  parentName?: string;
  rootCategoryId?: number;
  rootCategoryName?: string;
}

interface BackendBrandRefDto {
  brandId?: number;
  name?: string;
}

interface BackendProductDto {
  productId: number;
  name: string;
  brand?: BackendBrandRefDto | string;
  brandName?: string;
  brandId?: number;
  category?: BackendCategoryRefDto | string;
  categoryName?: string;
  categoryId?: number;
  images?: BackendProductImageDto[];
  primaryImage?: string;
  thumbnail?: string;
  specs?: BackendSpecGroupDto[];
  specGroups?: ProductSpecGroup[];
  variantSchema?: VariantSchemaField[];
  variants?: BackendVariantDto[];
  availableColors?: string[];
  maxPrice?: number;
  originalPrice?: number;
  minPrice?: number;
  salePrice?: number;
  rating?: number;
  reviewCount?: number;
  description?: string;
  status?: string;
  isAvailable?: boolean;
  warrantyPolicy?: string;
  highlights?: string[];
  isInstallment0?: boolean;
  isFlashSale?: boolean;
  promotion?: Record<string, unknown>;
  soldCount?: number;
}

interface BackendPromotionVariantDto {
  productId?: number;
  variantId?: number;
  sku?: string;
  promoPrice?: number;
  listPrice?: number;
}

interface BackendPromotionDto {
  promotionId?: number;
  status?: string;
  variants?: BackendPromotionVariantDto[];
}

interface BackendBrandDto {
  brandId: number;
  name: string;
  logoUrl?: string;
  description?: string;
  slug: string;
  totalProducts?: number;
  categoryIds?: number[];
}

interface ProductListDataDto {
  items?: BackendProductDto[];
  total?: number;
  pagination?: {
    currentPage?: number;
    pageSize?: number;
    totalItems?: number;
    totalPages?: number;
  };
}

interface CompareRootCategoryDto {
  categoryId?: number;
  rootCategoryId?: number;
  categoryName?: string;
  rootCategoryName?: string;
  name?: string;
  variantSchema?: VariantSchemaField[];
}

interface ConfirmUploadResponseDataDto {
  uploadId?: string;
  objectKey?: string;
  bucket?: string;
  accessUrl?: string;
  imageUrl?: string;
  canonicalUrl?: string;
}

interface ProductQueryParams {
  page: number;
  limit: number;
  search?: string;
  brandId?: number;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  ram?: number;
  rom?: number;
  sortBy?: string;
  status?: string;
}

export interface ProductFilterParams {
  category?: string;
  brand?: string;
  brands?: string[];
  isFlashSale?: boolean;
  minPrice?: number;
  maxPrice?: number;
  rom?: number;
  ram?: number;
  cpu?: string;
  requirement?: string;
  connectionType?: string;
  minDiscount?: number;
  isInstallment0?: boolean;
  search?: string;
  sort?: 'price_asc' | 'price_desc' | 'newest' | 'best_seller' | 'discount_desc' | 'rating_desc';
  page?: number;
  limit?: number;
  brandId?: number;
  categoryId?: number;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'best_seller' | 'discount_desc' | 'rating_desc';
}

export interface CreateProductImagePayload {
  imageUrl: string;
  isPrimary: boolean;
  sortOrder: number;
  uploadId?: string;
  objectKey?: string;
}

export interface CreateProductSpecPayload {
  groupName: string;
  specName: string;
  specValue: string;
  sortOrder?: number;
}

export interface CreateProductVariantPayload {
  sku: string;
  color?: string;
  ramGb?: number;
  romGb?: number;
  connectionType?: string;
  attributes?: Record<string, unknown>;
  listPrice: number;
  salePrice?: number;
  compareAtPrice?: number;
  initialOnHandQty: number;
  minThreshold?: number;
}

export interface CreateAdminProductPayload {
  categoryId: number;
  brandId: number;
  name: string;
  description?: string;
  warrantyPolicy?: string;
  status?: 'ACTIVE' | 'INACTIVE' | string;
  images?: CreateProductImagePayload[];
  specs?: CreateProductSpecPayload[];
  variants: CreateProductVariantPayload[];
}

export interface UpdateAdminProductPayload {
  name?: string;
  categoryId?: number;
  brandId?: number;
  description?: string;
  warrantyPolicy?: string;
  specs?: Array<{
    specId?: number;
    groupName: string;
    specName: string;
    specValue: string;
    sortOrder?: number;
  }>;
  images?: Array<{
    imageId?: number;
    uploadId?: string;
    objectKey?: string;
    imageUrl: string;
    isPrimary: boolean;
    sortOrder: number;
  }>;
}

export interface AddAdminVariantPayload {
  sku: string;
  color?: string;
  ramGb?: number;
  romGb?: number;
  connectionType?: string;
  attributes?: Record<string, unknown>;
  listPrice: number;
  salePrice?: number;
  compareAtPrice?: number;
  initialOnHandQty: number;
  minThreshold?: number;
  imageUrl?: string;
}

export interface UpdateAdminVariantPayload {
  sku?: string;
  listPrice?: number;
  salePrice?: number;
  compareAtPrice?: number;
  isActive?: boolean;
  color?: string;
  ramGb?: number;
  romGb?: number;
  connectionType?: string;
  imageUrl?: string;
  attributes?: Record<string, unknown>;
  minThreshold?: number;
}

const mapApiProductToFrontend = (it: BackendProductDto): Product => {
  const categoryObj = typeof it.category === 'object' && it.category !== null ? it.category : undefined;
  const brandObj = typeof it.brand === 'object' && it.brand !== null ? it.brand : undefined;
  const brandName = brandObj?.name || it.brandName || (typeof it.brand === 'string' ? it.brand : 'Khác');
  const categoryName = categoryObj?.name || it.categoryName || (typeof it.category === 'string' ? it.category : 'Điện thoại');
  const primaryObj = Array.isArray(it.images)
    ? it.images.find((img): img is { imageUrl?: string; isPrimary?: boolean } => typeof img === 'object' && img !== null && Boolean(img.isPrimary))
    : undefined;
  const firstImg = Array.isArray(it.images) && it.images.length > 0 ? it.images[0] : undefined;
  const primaryFromImages =
    primaryObj?.imageUrl || (typeof firstImg === 'string' ? firstImg : firstImg?.imageUrl) || '';
  const thumbnail = it.primaryImage || it.thumbnail || primaryFromImages || '';
  let gallery =
    it.images && it.images.length > 0
      ? it.images
          .map((img) => (typeof img === 'string' ? img : img?.imageUrl || ''))
          .filter(Boolean)
      : [thumbnail].filter(Boolean);
  if (thumbnail && gallery.includes(thumbnail)) {
    gallery = [thumbnail, ...gallery.filter((g) => g !== thumbnail)];
  }

  const specGroups: ProductSpecGroup[] = it.specs && Array.isArray(it.specs)
    ? it.specs.map((g) => ({
        groupName: g.groupName || 'Thông số chung',
        items: (g.items || []).map((s) => ({
          name: s.specName || s.name || '',
          value: s.specValue || s.value || '',
        })),
      }))
    : (it.specGroups || []);

  const variants: ProductVariant[] = it.variants && Array.isArray(it.variants) && it.variants.length > 0
    ? it.variants.map((v, idx) => {
        const avail = v.availableQty !== undefined ? Number(v.availableQty) : 20;
        const onHand = v.onHandQty !== undefined ? Number(v.onHandQty) : avail;
        const reserved = v.reservedQty !== undefined ? Number(v.reservedQty) : Math.max(0, onHand - avail);
        const rawCompareAt = Number(v.compareAtPrice || v.listPrice || 0);
        const rawSale = Number(v.salePrice || v.promoPrice || v.price || 0);
        const effectiveSalePrice = rawSale > 0 ? rawSale : (rawCompareAt > 0 ? rawCompareAt : Number(it.salePrice || it.minPrice || 0));
        let effectiveListPrice = rawCompareAt > 0 ? rawCompareAt : Number(it.originalPrice || it.maxPrice || 0);
        if (effectiveListPrice < effectiveSalePrice) {
          effectiveListPrice = effectiveSalePrice > 0 ? Math.round(effectiveSalePrice * 1.15) : effectiveSalePrice;
        }

        const resolvedColor = v.color || (it.availableColors?.[idx] || 'Mặc định');
        return {
          variantId: v.variantId || (it.productId * 100 + idx + 1),
          productId: it.productId,
          sku: v.sku || `${it.productId}-VAR-${idx + 1}`,
          variantName: v.variantName,
          color: resolvedColor,
          colorHex: v.colorHex || resolveColorHex(resolvedColor),
          ramGb:
            v.ramGb !== undefined && v.ramGb !== null
              ? Number(v.ramGb)
              : v.attributes?.ramGb
              ? Number(v.attributes.ramGb)
              : 0,
          romGb:
            v.romGb !== undefined && v.romGb !== null
              ? Number(v.romGb)
              : v.attributes?.romGb
              ? Number(v.attributes.romGb)
              : 0,
          connectionType: v.connectionType || '5G',
          attributes: v.attributes,
          listPrice: effectiveListPrice,
          salePrice: effectiveSalePrice,
          availableQty: avail,
          onHandQty: onHand,
          reservedQty: reserved,
          imageUrl: v.imageUrl || thumbnail,
          isActive: v.isActive !== undefined ? v.isActive : (v.status ? v.status === 'ACTIVE' : true),
        };
      })
    : (it.availableColors || ['Mặc định']).map((color, cIdx) => ({
        variantId: it.productId * 100 + cIdx + 1,
        productId: it.productId,
        sku: `${it.name.replace(/\s+/g, '-').toUpperCase()}-${cIdx + 1}`,
        color,
        colorHex: resolveColorHex(color),
        ramGb: 0,
        romGb: 0,
        connectionType: undefined,
        listPrice: Number(it.maxPrice || it.originalPrice || it.minPrice || it.salePrice || 0),
        salePrice: Number(it.salePrice ?? it.minPrice ?? it.originalPrice ?? 0),
        availableQty: 20,
        onHandQty: 20,
        reservedQty: 0,
        imageUrl: thumbnail,
        isActive: it.isAvailable ?? true,
      }));

  // Tính toán số sao trung bình thực tế từ Database API hoặc đánh giá cục bộ
  let finalRating = 0;
  let finalReviewCount = 0;

  // 1. Ưu tiên điểm đánh giá thực tế từ Database Backend
  if (typeof it.rating === 'number' && it.rating > 0) {
    finalRating = Number(Number(it.rating).toFixed(1));
    finalReviewCount = typeof it.reviewCount === 'number' ? it.reviewCount : 0;
  }

  // 2. Kết hợp với đánh giá cục bộ trong sharedStore (nếu backend chưa cập nhật kịp)
  const prodReviews = sharedStore.getReviews(it.productId, false);
  if (prodReviews && prodReviews.length > 0) {
    if (finalReviewCount === 0) {
      finalReviewCount = prodReviews.length;
      const totalScore = prodReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0);
      finalRating = Number((totalScore / finalReviewCount).toFixed(1));
    } else {
      finalReviewCount = Math.max(finalReviewCount, prodReviews.length);
    }
  }

  return {
    productId: it.productId,
    name: it.name,
    brandName,
    categoryName,
    categoryId: categoryObj?.categoryId || it.categoryId,
    categoryEffectiveVisible: categoryObj?.effectiveVisible ?? true,
    parentCategoryId: categoryObj?.parentId ?? undefined,
    rootCategoryId: categoryObj?.rootCategoryId || (categoryObj?.parentId ? categoryObj.parentId : (categoryObj?.categoryId || it.categoryId)),
    rootCategoryName: categoryObj?.rootCategoryName || (categoryObj?.parentName ? categoryObj.parentName : categoryName),
    brandId: brandObj?.brandId || it.brandId,
    description: it.description,
    status: it.status || (it.isAvailable !== false ? 'ACTIVE' : 'INACTIVE'),
    warrantyPolicy: it.warrantyPolicy || 'Bảo hành 12 tháng chính hãng',
    thumbnail,
    gallery,
    variants,
    rating: finalRating,
    reviewCount: finalReviewCount,
    specGroups,
    highlights: it.highlights || [
      `Màn hình: ${it.specs?.[0]?.items?.[0]?.specValue || 'OLED'}`,
      `Hiệu năng: ${it.specs?.[1]?.items?.[0]?.specValue || 'Chip cao cấp'}`
    ],
    isInstallment0: it.isInstallment0 ?? true,
    isFlashSale: it.isFlashSale ?? Boolean(it.promotion),
    soldCount: it.soldCount ?? 0,
    variantSchema: Array.isArray(it.variantSchema) ? it.variantSchema : undefined,
  };
};


let activePromosCache: { data: BackendPromotionDto[]; ts: number } | null = null;
let activePromosInflight: Promise<BackendPromotionDto[]> | null = null;
const ACTIVE_PROMOS_TTL_MS = 15_000;

const fetchActivePromotionsRaw = async (): Promise<BackendPromotionDto[]> => {
  const now = Date.now();
  if (activePromosCache && now - activePromosCache.ts < ACTIVE_PROMOS_TTL_MS) {
    return activePromosCache.data;
  }
  if (activePromosInflight) return activePromosInflight;

  activePromosInflight = (async () => {
    try {
      const res = await apiClient.get<ApiEnvelope<BackendPromotionDto[]>>('/promotions/active');
      if (Array.isArray(res.data?.data)) {
        activePromosCache = { data: res.data.data, ts: Date.now() };
        return res.data.data;
      }
    } catch {
      // Fallback sang sharedStore nếu backend offline
    }
    return sharedStore.getPromotions().filter((p) => p.status === 'ACTIVE');
  })().finally(() => {
    activePromosInflight = null;
  });

  return activePromosInflight;
};

let allProductsCache: { data: Product[]; ts: number } | null = null;
let allProductsInflight: Promise<Product[]> | null = null;
const PRODUCTS_CACHE_TTL_MS = 15_000;

export const invalidateProductServiceCache = () => {
  activePromosCache = null;
  allProductsCache = null;
};

const fetchProductItemsPage = async (
  endpoint: string,
  queryParams: ProductQueryParams
): Promise<{ items: BackendProductDto[]; totalPages: number } | null> => {
  const response = await apiClient.get<ApiEnvelope<ProductListDataDto | BackendProductDto[]>>(endpoint, {
    params: queryParams,
  });
  const rawData = response.data?.data;
  if (!rawData) return null;
  const items = Array.isArray(rawData) ? rawData : rawData.items;
  if (!Array.isArray(items)) return null;
  const totalPages = Array.isArray(rawData)
    ? 1
    : Math.max(1, Number(rawData.pagination?.totalPages ?? 1) || 1);
  return { items, totalPages };
};

const mapProductDtosToFrontend = async (
  items: BackendProductDto[],
  enrichDetails: boolean
): Promise<Product[]> => {
  if (!enrichDetails) {
    return items.map(mapApiProductToFrontend);
  }
  return Promise.all(
    items.map(async (it: BackendProductDto) => {
      if (Array.isArray(it.variants) && it.variants.length > 0) {
        return mapApiProductToFrontend(it);
      }
      try {
        const det = await apiClient.get<ApiEnvelope<BackendProductDto>>('/products/' + it.productId);
        if (Array.isArray(det.data?.data?.variants) && det.data.data.variants.length > 0) {
          return mapApiProductToFrontend({
            ...it,
            ...det.data.data,
            variants: det.data.data.variants,
          });
        }
      } catch {
        // ignore per-product fallback fetch errors
      }
      return mapApiProductToFrontend(it);
    })
  );
};

const fetchAllProductPages = async (
  endpoint: string,
  baseQueryParams: Omit<ProductQueryParams, 'page' | 'limit'>,
  enrichDetails: boolean
): Promise<Product[] | null> => {
  const firstPage = await fetchProductItemsPage(endpoint, {
    ...baseQueryParams,
    page: 1,
    limit: 50,
  });
  if (!firstPage) return null;

  let allItems = [...firstPage.items];
  if (firstPage.totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: firstPage.totalPages - 1 }, (_, idx) =>
        fetchProductItemsPage(endpoint, {
          ...baseQueryParams,
          page: idx + 2,
          limit: 50,
        })
      )
    );
    for (const pg of restPages) {
      if (pg?.items?.length) {
        allItems = allItems.concat(pg.items);
      }
    }
  }

  const seenIds = new Set<number>();
  const uniqueItems = allItems.filter((item) => {
    const pid = Number(item.productId);
    if (!Number.isFinite(pid)) return true;
    if (seenIds.has(pid)) return false;
    seenIds.add(pid);
    return true;
  });

  return mapProductDtosToFrontend(uniqueItems, enrichDetails);
};

export const applyActivePromotionsToProducts = async (
  products: Product[],
  preloadedPromos?: BackendPromotionDto[]
): Promise<Product[]> => {
  if (!products.length) return products;
  const promos = preloadedPromos ?? (await fetchActivePromotionsRaw());
  if (!promos.length) return products;

  const promoByVariantId = new Map<number, { promoPrice: number; listPrice: number }>();
  const promoBySku = new Map<string, { promoPrice: number; listPrice: number }>();
  const flashProductIds = new Set<number>();

  for (const promo of promos) {
    for (const v of promo?.variants || []) {
      const promoPrice = Number(v.promoPrice || 0);
      if (promoPrice <= 0) continue;
      const listPrice = Number(v.listPrice || 0);
      if (v.productId) flashProductIds.add(Number(v.productId));

      const vid = Number(v.variantId || 0);
      if (vid > 0) {
        const cur = promoByVariantId.get(vid);
        if (!cur || promoPrice < cur.promoPrice) {
          promoByVariantId.set(vid, { promoPrice, listPrice });
        }
      }
      if (v.sku) {
        const skuKey = String(v.sku).toUpperCase();
        const cur = promoBySku.get(skuKey);
        if (!cur || promoPrice < cur.promoPrice) {
          promoBySku.set(skuKey, { promoPrice, listPrice });
        }
      }
    }
  }

  return products.map((prod) => {
    let hasPromo = flashProductIds.has(Number(prod.productId));
    const nextVariants = (prod.variants || []).map((vr) => {
      const match =
        promoByVariantId.get(Number(vr.variantId)) ||
        (vr.sku ? promoBySku.get(vr.sku.toUpperCase()) : undefined);
      if (!match) return vr;
      hasPromo = true;
      const baseListPrice = Math.max(Number(vr.listPrice || 0), Number(vr.salePrice || 0), match.listPrice);
      return {
        ...vr,
        listPrice: baseListPrice,
        salePrice: match.promoPrice,
      };
    });
    return hasPromo ? { ...prod, isFlashSale: true, variants: nextVariants } : prod;
  });
};

import {
  SmartSearchParsed,
  stripVietnameseAccents,
  parseSmartSearchQuery,
} from './smartSearchParser';
export type { SmartSearchParsed };
export { stripVietnameseAccents, parseSmartSearchQuery };

export const productService = {
  /**
   * API 4.1: GET /api/v1/products
   * Danh sách sản phẩm kèm bộ lọc đa tiêu chí
   */
  async getProducts(params?: ProductFilterParams): Promise<Product[]> {
    const classifyProductCategory = (p: Product): 'phone' | 'laptop' | 'tablet' | 'accessory' => {
      const pName = (p.name || '').toLowerCase();
      const cName = (p.categoryName || '').toLowerCase();
      const catId = Number(p.categoryId || 0);
      const hasRom = Array.isArray(p.variants) && p.variants.some(v => (v.romGb || 0) >= 32);

      // 1. Nhận diện chính xác theo tên sản phẩm (chống lệch danh mục do dữ liệu test cũ)
      if (
        pName.includes('tai nghe') || pName.includes('airpods') || pName.includes('earbuds') ||
        pName.includes('củ sạc') || pName.includes('sạc dự phòng') || pName.includes('pin dự phòng') ||
        pName.includes('cáp') || pName.includes('dây sạc') || pName.includes('loa ') ||
        pName.includes('loa bluetooth') || pName.includes('ốp lưng') || pName.includes('bao da') ||
        pName.includes('kính cường lực') || pName.includes('magsafe') || pName.includes('anker') ||
        pName.includes('marshall') || pName.includes('chuột') || pName.includes('bàn phím') ||
        pName.includes('adapter') || pName.includes('hub ') || pName.includes('phụ kiện')
      ) {
        return 'accessory';
      }

      if (
        pName.includes('laptop') || pName.includes('lap top') || pName.includes('macbook') ||
        pName.includes('mac book') || pName.includes('thinkpad') || pName.includes('zenbook') ||
        pName.includes('vivobook') || pName.includes('legion') || pName.includes('ideapad') ||
        pName.includes('rog ') || pName.includes('tuf ') || pName.includes('máy tính xách tay')
      ) {
        return 'laptop';
      }

      if (
        pName.includes('ipad') || pName.includes('i pad') || pName.includes('galaxy tab') ||
        pName.includes('samsung tab') || pName.includes('xiaomi pad') || pName.includes('redmi pad') ||
        pName.includes('matepad') || pName.includes('máy tính bảng') || pName.includes('tablet')
      ) {
        return 'tablet';
      }

      if (
        pName.includes('iphone') || pName.includes('i phone') || pName.includes('điện thoại') ||
        pName.includes('smartphone') || pName.includes('galaxy s') || pName.includes('galaxy z') ||
        pName.includes('galaxy a') || pName.includes('redmi note') || pName.includes('xiaomi 1') ||
        pName.includes('oppo') || pName.includes('vivo') || pName.includes('realme') || pName.includes('pixel')
      ) {
        return 'phone';
      }

      // 2. Nhận diện theo tên danh mục hoặc ID danh mục
      if (
        catId === 4 || catId === 12 || catId === 13 || catId === 14 ||
        cName.includes('phụ kiện') || cName.includes('âm thanh') || cName.includes('tai nghe') ||
        cName.includes('sạc') || cName.includes('cáp') || cName.includes('loa')
      ) {
        return hasRom ? 'phone' : 'accessory';
      }

      if (
        catId === 3 || catId === 10 || catId === 11 ||
        cName.includes('laptop') || cName.includes('macbook') || cName.includes('pc') || cName.includes('máy tính xách tay')
      ) {
        return 'laptop';
      }

      if (
        catId === 2 || catId === 8 || catId === 9 ||
        cName.includes('máy tính bảng') || cName.includes('tablet') || cName.includes('ipad')
      ) {
        return 'tablet';
      }

      return 'phone';
    };

    const matchesCategory = (p: Product, catKey?: string) => {
      if (!catKey || catKey === 'all') return true;
      if (catKey === 'phone' || catKey === 'laptop' || catKey === 'tablet' || catKey === 'accessory') {
        return classifyProductCategory(p) === catKey;
      }
      return (p.categoryName || '').toLowerCase().includes(catKey.toLowerCase());
    };

    let fetchedProducts: Product[] | null = null;

    try {
      // Backend giới hạn pageSize <= 50 mỗi trang; tải toàn bộ các trang để lọc/phân trang chính xác
      const baseQueryParams: Omit<ProductQueryParams, 'page' | 'limit'> = {};
      if (params?.search) baseQueryParams.search = params.search;
      if (params?.brandId) baseQueryParams.brandId = params.brandId;
      if (params?.categoryId) baseQueryParams.categoryId = params.categoryId;
      if (params?.minPrice !== undefined) baseQueryParams.minPrice = params.minPrice;
      if (params?.maxPrice !== undefined) baseQueryParams.maxPrice = params.maxPrice;
      if (params?.ram) baseQueryParams.ram = params.ram;
      if (params?.rom) baseQueryParams.rom = params.rom;
      if (params?.sortBy) baseQueryParams.sortBy = params.sortBy;
      else if (params?.sort) baseQueryParams.sortBy = params.sort;

      const isUnfilteredBaseQuery =
        params?.page === undefined &&
        !params?.search &&
        !params?.categoryId &&
        !params?.brandId &&
        params?.minPrice === undefined &&
        params?.maxPrice === undefined &&
        params?.ram === undefined &&
        params?.rom === undefined;

      if (isUnfilteredBaseQuery) {
        const now = Date.now();
        if (allProductsCache && now - allProductsCache.ts < PRODUCTS_CACHE_TTL_MS) {
          fetchedProducts = allProductsCache.data;
        } else {
          if (!allProductsInflight) {
            allProductsInflight = (async () => {
              const prods = await fetchAllProductPages('/products', baseQueryParams, true);
              if (!prods) return [];
              const withPromos = await applyActivePromotionsToProducts(prods);
              allProductsCache = { data: withPromos, ts: Date.now() };
              sharedStore.setProducts(withPromos);
              return withPromos;
            })().finally(() => {
              allProductsInflight = null;
            });
          }
          fetchedProducts = await allProductsInflight;
        }
      } else if (params?.page === undefined) {
        const prods = await fetchAllProductPages('/products', baseQueryParams, true);
        if (prods) {
          fetchedProducts = await applyActivePromotionsToProducts(prods);
        }
      } else {
        const singlePage = await fetchProductItemsPage('/products', {
          ...baseQueryParams,
          page: params.page,
          limit: Math.min(50, Math.max(1, params?.limit || 50)),
        });
        if (singlePage) {
          const prods = await mapProductDtosToFrontend(singlePage.items, true);
          fetchedProducts = await applyActivePromotionsToProducts(prods);
        }
      }
    } catch (err) {
      console.warn('[productService.getProducts] Backend offline or failed', err);
      return [];
    }

    if (fetchedProducts === null) {
      return [];
    }

    let results = [...fetchedProducts];

    const parsedSearch = params?.search ? parseSmartSearchQuery(params.search) : null;
    const effectiveCategory = params?.category && params.category !== 'all'
      ? params.category
      : parsedSearch?.category;
    const effectiveMinPrice = params?.minPrice !== undefined ? params.minPrice : parsedSearch?.minPrice;
    const effectiveMaxPrice = params?.maxPrice !== undefined ? params.maxPrice : parsedSearch?.maxPrice;
    const effectiveRom = params?.rom !== undefined ? params.rom : parsedSearch?.rom;
    const effectiveRam = params?.ram !== undefined ? params.ram : parsedSearch?.ram;
    const effectiveCpu = params?.cpu || parsedSearch?.cpu;
    const effectiveConn = params?.connectionType || parsedSearch?.connectionType;
    const effectiveReq = params?.requirement || parsedSearch?.requirement;
    const effectiveFlashSale = params?.isFlashSale !== undefined ? params.isFlashSale : parsedSearch?.isFlashSale;
    const effectiveInstallment = params?.isInstallment0 !== undefined ? params.isInstallment0 : parsedSearch?.isInstallment0;

    // 1. Lọc danh mục (khớp trực tiếp hoặc thuộc danh mục cha/gốc khi Backend trả về cả nhánh con)
    if (params?.categoryId) {
      const targetId = Number(params.categoryId);
      results = results.filter(
        p =>
          Number(p.categoryId) === targetId ||
          Number(p.parentCategoryId) === targetId ||
          Number(p.rootCategoryId) === targetId
      );
    } else if (effectiveCategory && effectiveCategory !== 'all') {
      const catFiltered = results.filter(p => matchesCategory(p, effectiveCategory));
      if (catFiltered.length > 0 || !params?.search) {
        results = catFiltered;
      }
    }

    // 2. Lọc thương hiệu (hỗ trợ chọn đồng thời nhiều hãng)
    if (params?.brands && params.brands.length > 0) {
      const lowerList = params.brands.map(b => b.toLowerCase().trim());
      results = results.filter(p => lowerList.includes(p.brandName.toLowerCase().trim()));
    } else if (params?.brand && params.brand !== 'all') {
      const brandList = params.brand.split(',').map(b => b.toLowerCase().trim()).filter(Boolean);
      if (brandList.length > 0) {
        results = results.filter(p => brandList.includes(p.brandName.toLowerCase().trim()));
      }
    }

    // 3. Lọc Flash sale
    if (effectiveFlashSale !== undefined) {
      const flashFiltered = results.filter(p => Boolean(p.isFlashSale) === Boolean(effectiveFlashSale));
      if (flashFiltered.length > 0 || !params?.search) {
        results = flashFiltered;
      }
    }

    // 4. Lọc theo khoảng giá
    if (effectiveMinPrice !== undefined && effectiveMaxPrice !== undefined) {
      results = results.filter(p => p.variants.some(v => v.salePrice >= effectiveMinPrice && v.salePrice <= effectiveMaxPrice));
    } else {
      if (effectiveMinPrice !== undefined) {
        results = results.filter(p => p.variants.some(v => v.salePrice >= effectiveMinPrice));
      }
      if (effectiveMaxPrice !== undefined) {
        results = results.filter(p => p.variants.some(v => v.salePrice <= effectiveMaxPrice));
      }
    }

    // 4B. Nếu tìm kiếm với ý định "giá rẻ" mà không gõ số tiền cụ thể: ưu tiên lọc phân khúc giá thấp
    if (parsedSearch?.isCheapIntent && effectiveMaxPrice === undefined && results.length > 1) {
      const budgetCap =
        effectiveCategory === 'laptop' ? 20_000_000 :
        effectiveCategory === 'accessory' ? 2_000_000 :
        effectiveCategory === 'tablet' ? 12_000_000 : 15_000_000;
      const underCap = results.filter(p => p.variants.some(v => v.salePrice <= budgetCap));
      if (underCap.length > 0) {
        results = underCap;
      } else {
        const sortedByPrice = [...results].sort(
          (a, b) => (a.variants[0]?.salePrice || 0) - (b.variants[0]?.salePrice || 0)
        );
        results = sortedByPrice.slice(0, Math.max(1, Math.ceil(sortedByPrice.length * 0.6)));
      }
    }

    // 5. Lọc theo dung lượng ROM / Ổ cứng SSD
    if (effectiveRom) {
      results = results.filter(p => p.variants.some(v => v.romGb === effectiveRom));
    }

    // 6. Lọc theo dung lượng RAM
    if (effectiveRam) {
      results = results.filter(p => p.variants.some(v => v.ramGb === effectiveRam));
    }

    // 7. Lọc theo CPU (Apple Silicon, Intel, AMD)
    if (effectiveCpu) {
      const lowerCpu = effectiveCpu.toLowerCase();
      results = results.filter(p => {
        const text = `${p.name} ${p.description || ''} ${JSON.stringify(p.specGroups || [])}`.toLowerCase();
        return text.includes(lowerCpu);
      });
    }

    // 8. Lọc theo Chuẩn kết nối (USB-C, Lightning, MagSafe, Bluetooth, Wifi, 5G...)
    if (effectiveConn) {
      const lowerConn = effectiveConn.toLowerCase();
      results = results.filter(p => 
        p.variants.some(v => 
          v.connectionType?.toLowerCase().includes(lowerConn) ||
          lowerConn.includes(v.connectionType?.toLowerCase() || '') ||
          v.variantName?.toLowerCase().includes(lowerConn) ||
          JSON.stringify(v.attributes || {}).toLowerCase().includes(lowerConn)
        ) ||
        JSON.stringify(p.specGroups || []).toLowerCase().includes(lowerConn) ||
        p.name.toLowerCase().includes(lowerConn) ||
        p.description?.toLowerCase().includes(lowerConn)
      );
    }

    // 9. Lọc theo Nhu cầu sử dụng
    if (effectiveReq) {
      const req = effectiveReq.toLowerCase();
      const reqFiltered = results.filter(p => {
        const text = `${p.name} ${p.description || ''} ${p.categoryName || ''} ${JSON.stringify(p.specGroups || [])} ${JSON.stringify(p.highlights || [])} ${JSON.stringify(p.variants || [])}`.toLowerCase();
        if (req === 'gaming') {
          return text.includes('gaming') || text.includes('rog') || text.includes('tuf') || text.includes('legion') || text.includes('120hz') || text.includes('144hz') || text.includes('tản nhiệt') || text.includes('rtx') || text.includes('a17 pro') || text.includes('a18 pro') || text.includes('snapdragon 8') || text.includes('m3 pro') || text.includes('m3 max');
        }
        if (req === 'camera') {
          return text.includes('camera') || text.includes('leica') || text.includes('zoom') || text.includes('chụp ảnh') || text.includes('nhiếp ảnh') || text.includes('lyt-900') || text.includes('48mp') || text.includes('50mp') || text.includes('200mp');
        }
        if (req === 'battery') {
          return text.includes('5000') || text.includes('6000') || text.includes('30 giờ') || text.includes('pin trâu') || text.includes('sạc nhanh') || text.includes('gan') || text.includes('pro max') || text.includes('ultra');
        }
        if (req === 'foldable') {
          return text.includes('fold') || text.includes('flip') || text.includes('gập');
        }
        if (req === 'office') {
          return text.includes('văn phòng') || text.includes('mỏng nhẹ') || text.includes('macbook') || text.includes('air') || text.includes('zenbook') || text.includes('ipad');
        }
        if (req === 'graphic') {
          return text.includes('đồ họa') || text.includes('macbook pro') || text.includes('creators') || text.includes('m3') || text.includes('rtx') || text.includes('xdr') || text.includes('ultra');
        }
        if (req === 'anc') {
          return text.includes('chống ồn') || text.includes('anc') || text.includes('xm5') || text.includes('pro');
        }
        return text.includes(req);
      });
      if (reqFiltered.length > 0 || !params?.search) {
        results = reqFiltered;
      }
    }

    // 10. Lọc theo % giảm giá tối thiểu
    if (params?.minDiscount) {
      results = results.filter(p => {
        return p.variants.some(v => {
          if (!v.listPrice || v.listPrice <= v.salePrice) return false;
          const disc = Math.round(((v.listPrice - v.salePrice) / v.listPrice) * 100);
          return disc >= params.minDiscount!;
        });
      });
    }

    // 11. Lọc theo Trả góp 0%
    if (effectiveInstallment) {
      results = results.filter(p => p.isInstallment0);
    }

    // 13. Sắp xếp đa dạng (ưu tiên sort do người dùng chọn, hoặc sort gợi ý từ câu tìm kiếm như "giá rẻ" -> price_asc)
    const explicitSort = params?.sortBy || params?.sort;
    const s = (explicitSort && explicitSort !== 'newest')
      ? explicitSort
      : (parsedSearch?.suggestedSort || explicitSort || 'newest');
    switch (s) {
      case 'price_asc':
        results.sort((a, b) => (a.variants[0]?.salePrice || 0) - (b.variants[0]?.salePrice || 0));
        break;
      case 'price_desc':
        results.sort((a, b) => (b.variants[0]?.salePrice || 0) - (a.variants[0]?.salePrice || 0));
        break;
      case 'best_seller':
        results.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
        break;
      case 'rating_desc':
        results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'discount_desc':
        results.sort((a, b) => {
          const discA = a.variants[0]?.listPrice ? Math.max(0, a.variants[0].listPrice - a.variants[0].salePrice) : 0;
          const discB = b.variants[0]?.listPrice ? Math.max(0, b.variants[0].listPrice - b.variants[0].salePrice) : 0;
          return discB - discA;
        });
        break;
      case 'newest':
      default:
        results.sort((a, b) => b.productId - a.productId);
        break;
    }

    return results;
  },

  /**
   * Gợi ý sản phẩm trực tiếp trên thanh tìm kiếm (Live Search Autocomplete)
   */
  async getSearchSuggestions(query: string, limit: number = 5): Promise<{ items: Product[]; total: number }> {
    const q = (query || '').trim();
    if (!q) return { items: [], total: 0 };
    try {
      const response = await apiClient.get<ApiEnvelope<ProductListDataDto | BackendProductDto[]>>('/products', {
        params: { search: q, limit: Math.max(limit, 10) },
      });
      const rawData = response.data?.data;
      const rawItems = Array.isArray(rawData) ? rawData : rawData?.items;
      if (Array.isArray(rawItems)) {
        const mapped = rawItems.map(mapApiProductToFrontend);
        const withPromos = await applyActivePromotionsToProducts(mapped);
        return {
          items: withPromos.slice(0, limit),
          total: (!Array.isArray(rawData) ? rawData?.total : undefined) ?? withPromos.length,
        };
      }
    } catch {
      // Fallback sang tìm kiếm cục bộ từ cache nếu có
    }
    return { items: [], total: 0 };
  },

  /**
   * API 4.2: GET /api/v1/products/featured
   * Danh sách sản phẩm nổi bật (FLASH_SALE hoặc BEST_SELLER)
   */
  async getFeaturedProducts(type: 'FLASH_SALE' | 'BEST_SELLER' = 'FLASH_SALE', limit: number = 8): Promise<Product[]> {
    try {
      const res = await apiClient.get<ApiEnvelope<BackendProductDto[]>>('/products/featured', { params: { type, limit } });
      if (res.data?.data && Array.isArray(res.data.data)) {
        return res.data.data.map(mapApiProductToFrontend);
      }
    } catch (err) {
      console.warn('[productService.getFeaturedProducts] Backend offline or failed', err);
    }
    return [];
  },

  /**
   * API 4.3: GET /api/v1/products/{id}
   * Chi tiết sản phẩm (Specs, Images & SKU Variants)
   */
  async getProductById(id: number): Promise<Product | null> {
    try {
      const response = await apiClient.get<ApiEnvelope<BackendProductDto>>(`/products/${id}`);
      if (response.data?.data) {
        const mapped = mapApiProductToFrontend(response.data.data);
        const [withPromos] = await applyActivePromotionsToProducts([mapped]);
        const finalProd = withPromos || mapped;
        sharedStore.syncExternalProduct(finalProd);
        return finalProd;
      }
    } catch (err) {
      console.warn('[productService.getProductById] Backend offline or failed', err);
    }
    return null;
  },

  /**
   * API 4.4: GET /api/v1/products/{id}/related
   * Gợi ý sản phẩm liên quan (ưu tiên cùng danh mục con, nếu không đủ thì chuyển sang cùng danh mục cha)
   */
  async getRelatedProducts(id: number, limit: number = 4): Promise<Product[]> {
    try {
      const res = await apiClient.get<ApiEnvelope<BackendProductDto[]>>(`/products/${id}/related`, { params: { limit } });
      if (res.data?.data && Array.isArray(res.data.data)) {
        return res.data.data.map(mapApiProductToFrontend);
      }
    } catch (err) {
      console.warn('[productService.getRelatedProducts] Backend offline or failed', err);
    }
    return [];
  },

  /**
   * API 4.4: GET /api/v1/admin/products/{id}
   * Chi tiết sản phẩm quản trị (bất kể ACTIVE hay INACTIVE) kèm tồn kho, specsId và schema
   */
  async getAdminProductDetail(id: number): Promise<AdminProductDetailResponse | null> {
    try {
      const res = await apiClient.get<ApiEnvelope<AdminProductDetailResponse>>(`/admin/products/${id}`);
      if (res.data?.data) {
        return res.data.data;
      }
    } catch (err) {
      console.warn('[productService.getAdminProductDetail] Fallback to sharedStore', err);
    }
    const local = sharedStore.getProductById(id);
    if (!local) return null;
    const invs = sharedStore.getInventories().filter(i => i.productId === id);
    const invMap = new Map(invs.map(i => [i.variantId, i]));

    return {
      productId: local.productId,
      name: local.name,
      categoryId: local.categoryId || 1,
      categoryName: local.categoryName,
      brandId: local.brandId || 1,
      brandName: local.brandName,
      description: local.description || '',
      warrantyPolicy: local.warrantyPolicy || '',
      status: local.status || 'ACTIVE',
      effectiveVariantSchema: local.variantSchema,
      images: (local.gallery && local.gallery.length > 0 ? local.gallery : [local.thumbnail]).map((img, idx) => ({
        imageId: idx + 1,
        imageUrl: img,
        objectKey: img,
        bucket: 'products',
        isPrimary: local.thumbnail ? img === local.thumbnail : idx === 0,
        sortOrder: idx + 1
      })),
      specs: (local.specGroups || []).flatMap(g => (g.items || []).map((it, idx) => ({
        specId: idx + 1,
        groupName: g.groupName,
        specName: it.name,
        specValue: it.value,
        sortOrder: it.sortOrder || idx + 1
      }))),
      variants: (local.variants || []).map(v => {
        const inv = invMap.get(v.variantId);
        return {
          variantId: v.variantId,
          sku: v.sku,
          variantName: v.variantName,
          color: v.color,
          ramGb: v.ramGb,
          romGb: v.romGb,
          connectionType: v.connectionType,
          attributes: v.attributes,
          listPrice: v.listPrice,
          isActive: v.isActive !== false,
          hasTransactions: false,
          inventory: inv ? {
            inventoryId: inv.inventoryId || v.variantId,
            onHandQty: inv.onHandQty,
            reservedQty: inv.reservedQty,
            availableQty: inv.availableQty,
            minThreshold: inv.minThreshold || 5
          } : undefined
        };
      })
    };
  },

  /**
   * API 4.5: POST /api/v1/admin/products
   * Khai báo sản phẩm mới (Master-Detail)
   */
  async createAdminProduct(payload: CreateAdminProductPayload): Promise<Record<string, unknown> | null> {
    const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/admin/products', payload);
    invalidateProductServiceCache();
    return res.data?.data ?? null;
  },

  /**
   * API 4.6: PUT /api/v1/admin/products/{id}
   * Cập nhật thông tin chung & Thông số kỹ thuật
   */
  async updateAdminProduct(id: number, payload: UpdateAdminProductPayload): Promise<Record<string, unknown> | null> {
    const res = await apiClient.put<ApiEnvelope<Record<string, unknown>>>(`/admin/products/${id}`, payload);
    invalidateProductServiceCache();
    return res.data?.data ?? null;
  },

  /**
   * DELETE /api/v1/products/{productId}/images/{imageId}
   * Xóa ảnh sản phẩm & object MinIO sau khi DB commit
   */
  async deleteAdminProductImage(productId: number, imageId: number): Promise<void> {
    await apiClient.delete(`/products/${productId}/images/${imageId}`);
    invalidateProductServiceCache();
  },

  /**
   * API 4.7: POST /api/v1/admin/products/{id}/variants
   * Thêm biến thể SKU mới cho sản phẩm có sẵn
   */
  async addAdminVariant(productId: number, payload: AddAdminVariantPayload): Promise<Record<string, unknown> | null> {
    try {
      const legacyStock = (payload as AddAdminVariantPayload & { initialStock?: number }).initialStock;
      const res = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(`/admin/products/${productId}/variants`, {
        ...payload,
        initialOnHandQty: payload.initialOnHandQty ?? legacyStock ?? 0,
      });
      invalidateProductServiceCache();
      return res.data?.data ?? null;
    } catch (err: unknown) {
      console.error('[productService.addAdminVariant] Failed to add variant', err);
      throw err;
    }
  },

  /**
   * API 4.8: PUT /api/v1/admin/products/variants/{varId}
   * Cập nhật giá niêm yết hoặc Bật/Tắt biến thể SKU
   */
  async updateAdminVariant(varId: number, payload: UpdateAdminVariantPayload): Promise<Record<string, unknown> | null> {
    try {
      const res = await apiClient.put<ApiEnvelope<Record<string, unknown>>>(`/admin/products/variants/${varId}`, payload);
      invalidateProductServiceCache();
      return res.data?.data ?? null;
    } catch (err: unknown) {
      console.warn('[productService.updateAdminVariant] error', err);
      throw err;
    }
  },

  /**
   * API 4.10: GET /api/v1/admin/products
   * Quản trị danh sách sản phẩm (STAFF / ADMIN) - lấy đầy đủ cả sản phẩm và biến thể ACTIVE/INACTIVE
   */
  async getAdminProducts(params?: ProductFilterParams & { status?: string }): Promise<Product[]> {
    try {
      const baseQueryParams: Omit<ProductQueryParams, 'page' | 'limit'> = {
        status: params?.status || 'ALL',
      };
      if (params?.search) baseQueryParams.search = params.search;
      if (params?.brandId) baseQueryParams.brandId = params.brandId;
      if (params?.categoryId) baseQueryParams.categoryId = params.categoryId;
      if (params?.minPrice !== undefined) baseQueryParams.minPrice = params.minPrice;
      if (params?.maxPrice !== undefined) baseQueryParams.maxPrice = params.maxPrice;
      if (params?.ram) baseQueryParams.ram = params.ram;
      if (params?.rom) baseQueryParams.rom = params.rom;
      if (params?.sortBy) baseQueryParams.sortBy = params.sortBy;

      let prods: Product[] | null = null;
      if (params?.page === undefined) {
        prods = await fetchAllProductPages('/admin/products', baseQueryParams, false);
      } else {
        const singlePage = await fetchProductItemsPage('/admin/products', {
          ...baseQueryParams,
          page: params.page,
          limit: Math.min(50, Math.max(1, params?.limit || 50)),
        });
        if (singlePage) {
          prods = await mapProductDtosToFrontend(singlePage.items, false);
        }
      }

      if (prods) {
        sharedStore.setProducts(prods);
        return prods;
      }
    } catch (err) {
      console.warn('[productService.getAdminProducts] Error fetching admin products, fallback to sharedStore', err);
    }
    return sharedStore.getProducts();
  },

  /**
   * API 4.9: PATCH /api/v1/admin/products/{id}/status
   * Bật/Tắt trạng thái kinh doanh của sản phẩm
   */
  async updateProductStatus(
    id: number,
    status: 'ACTIVE' | 'INACTIVE',
    reason?: string,
    reactivateAllVariants?: boolean
  ): Promise<Record<string, unknown> | null> {
    const res = await apiClient.patch<ApiEnvelope<Record<string, unknown>>>(`/admin/products/${id}/status`, {
      status,
      reason,
      ...(reactivateAllVariants !== undefined ? { reactivateAllVariants } : {}),
    });
    sharedStore.updateProductStatus(id, status);
    invalidateProductServiceCache();
    return res.data?.data ?? null;
  },

  // Lấy danh sách thương hiệu (API 3.6: GET /api/v1/brands)
  async getBrands(category?: string): Promise<Brand[]> {
    try {
      const response = await apiClient.get<ApiEnvelope<BackendBrandDto[]>>('/brands');
      if (response.data?.data && Array.isArray(response.data.data)) {
        sharedStore.syncExternalBrands(response.data.data);
        return response.data.data.map((b: BackendBrandDto) => ({
          brandId: b.brandId,
          name: b.name,
          logoUrl: b.logoUrl,
          description: b.description,
          slug: b.slug,
          productCount: b.totalProducts || 0,
          categoryIds: b.categoryIds || [],
          categorySlugs: ['phone', 'laptop', 'tablet', 'accessory']
        }));
      }
      return sharedStore.getBrands(category);
    } catch {
      return sharedStore.getBrands(category);
    }
  },

  // Lấy đánh giá của sản phẩm (API 12.1)
  async getReviews(productId: number): Promise<ProductReview[]> {
    try {
      const res = await reviewService.getProductReviews(productId);
      return res.items;
    } catch {
      return sharedStore.getReviews(productId);
    }
  },

  // Gửi đánh giá mới với kiểm tra điều kiện đã mua hàng và hoàn tất (API 12.2)
  async submitReview(review: {
    orderItemId?: number;
    productId: number;
    productName?: string;
    userName: string;
    phone: string;
    rating: number;
    comment: string;
    images?: string[];
    /** File ảnh gốc người dùng chọn — được tải lên MinIO rồi gửi uploadIds cho backend. */
    imageFiles?: File[];
  }): Promise<{ success: boolean; message: string; review?: ProductReview }> {
    const { imageFiles = [], ...rest } = review;
    if (review.orderItemId) {
      let uploadIds: string[] = [];
      if (imageFiles.length > 0) {
        try {
          uploadIds = await reviewService.uploadReviewImages(imageFiles);
        } catch (err: any) {
          console.warn('[productService.submitReview] Upload ảnh đánh giá thất bại', err);
          return {
            success: false,
            message:
              err?.response?.data?.message ||
              err?.message ||
              'Không tải được ảnh đánh giá lên. Vui lòng thử lại.',
          };
        }
      }
      const res = await reviewService.createReview({
        orderItemId: review.orderItemId,
        rating: review.rating,
        comment: review.comment,
        ...(uploadIds.length > 0 ? { uploadIds } : {}),
      });
      return res;
    }
    return sharedStore.submitReview(rest);
  },

  // Lấy danh sách sản phẩm so sánh (hỗ trợ Backend API và fallback sharedStore khi offline)
  async getCompareProducts(ids: number[]): Promise<{
    rootCategory?: CompareRootCategoryDto;
    products: Product[];
  }> {
    if (!ids || ids.length === 0) {
      return { products: [] };
    }
    try {
      const res = await apiClient.get<
        ApiEnvelope<{
          rootCategory?: CompareRootCategoryDto;
          products?: BackendProductDto[];
        }>
      >('/products/compare', {
        params: { ids: ids.join(',') },
      });
      if (res.data?.success && res.data?.data) {
        const compareData = res.data.data;
        const rawProducts = compareData.products || [];
        const products = rawProducts.map(mapApiProductToFrontend);
        return {
          rootCategory: compareData.rootCategory,
          products,
        };
      }
      if (res.data?.success === false) {
        throw new Error(res.data?.message || 'Không thể so sánh các sản phẩm đã chọn.');
      }
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { status?: number; data?: { message?: string; error?: string } };
        message?: string;
      };
      const status = axiosErr?.response?.status;
      if (status && status >= 400 && status < 500) {
        const msg =
          axiosErr.response?.data?.message ||
          axiosErr.response?.data?.error ||
          axiosErr.message ||
          'Không thể so sánh các sản phẩm đã chọn.';
        throw new Error(msg);
      }
      console.warn('Backend compare API error, falling back to local store:', err);
    }
    const prods = sharedStore.getProducts();
    const matched = prods.filter(p => ids.includes(p.productId));
    return {
      products: matched,
    };
  },

  // =========================================================================
  // Storage APIs cho Sản phẩm (MinIO Presigned URL)
  // =========================================================================
  async createPresignedUrls(payload: {
    storageType: 'PRODUCTS' | 'BRANDS' | 'REVIEWS' | 'RETURNS';
    productId?: number;
    files: Array<{ fileName: string; contentType: string; fileSize: number }>;
  }): Promise<{
    success: boolean;
    data: Array<{
      uploadId: string;
      uploadUrl: string;
      objectKey: string;
      imageUrl?: string;
      requiredHeaders?: Record<string, string>;
    }>;
    message?: string;
  }> {
    const res = await apiClient.post<{
      success: boolean;
      data: Array<{
        uploadId: string;
        uploadUrl: string;
        objectKey: string;
        imageUrl?: string;
        requiredHeaders?: Record<string, string>;
      }>;
      message?: string;
    }>('/storage/presigned-urls', payload);
    return res.data;
  },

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

  async confirmUpload(payload: {
    uploadId: string;
    objectKey: string;
    isPrimary?: boolean;
    sortOrder?: number;
  }): Promise<{ success: boolean; data: ConfirmUploadResponseDataDto; message?: string }> {
    const res = await apiClient.post<{ success: boolean; data: ConfirmUploadResponseDataDto; message?: string }>('/storage/confirm', payload);
    return res.data;
  },
};
