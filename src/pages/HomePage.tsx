import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { productService, applyActivePromotionsToProducts } from '../services/productService';
import { categoryService, CategoryItem } from '../services/categoryService';
import { promotionService, getCountdownParts } from '../services/promotionService';
import { Product, Brand } from '../types/product';
import { resolveBrandLogo } from '../utils/brandUtils';
import {
  DEFAULT_ROOT_CATEGORIES,
  resolveLegacyCategoryKey,
  getRootCategoryPath,
  collectCategoryTreeIds,
  getCategoryIcon,
  productMatchesCategoryBranch,
  rankHotProducts,
} from '../utils/categoryUtils';
import { ProductCard } from '../components/product/ProductCard';
import { FlashSaleCountdown } from '../components/common/FlashSaleCountdown';
import { ProductCardSkeleton } from '../components/product/ProductCardSkeleton';
import { formatVND } from '../components/common/PriceDisplay';
import { 
  Zap, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  ChevronRight, 
  ChevronLeft,
  ChevronDown, 
  CreditCard,
  Cpu,
  Laptop,
  Flame,
  Star,
  Pause,
  Play
} from 'lucide-react';

const SECTION_META_BY_KEY: Record<string, { title: string; subtitle: string; ctaText: string }> = {
  phone: {
    title: 'Điện thoại nổi bật & Bán chạy',
    subtitle: 'Điện thoại chính hãng 100% • Bảo hành 12 tháng • Hỗ trợ trả góp 0%',
    ctaText: 'Xem tất cả điện thoại',
  },
  laptop: {
    title: 'Laptop',
    subtitle: 'Thiết kế mỏng nhẹ cho văn phòng, đồ họa và chơi game hiệu năng cao',
    ctaText: 'Xem tất cả Laptop',
  },
  tablet: {
    title: 'Máy tính bảng',
    subtitle: 'Màn hình sắc nét, phục vụ học tập, làm việc và giải trí tiện lợi',
    ctaText: 'Xem tất cả máy tính bảng',
  },
  accessory: {
    title: 'Phụ kiện công nghệ chính hãng',
    subtitle: 'Củ cáp sạc nhanh, tai nghe không dây, pin dự phòng và loa di động',
    ctaText: 'Xem tất cả phụ kiện',
  },
};

interface HeroBannerSlide {
  id: number;
  title: string;
  subtitle: string;
  tag: string;
  bottomBadge: string;
  bottomText: string;
  minioUrl: string;
  fallbackUrl: string;
  targetUrl: string;
  ctaText: string;
  type: 'FLASH_SALE' | 'LAPTOP_PC' | string;
  icon: typeof Zap;
}

interface BackendBannerDto {
  id?: number;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  targetUrl?: string;
  ctaText?: string;
  type?: string;
}

const HERO_BANNERS: HeroBannerSlide[] = [
  {
    id: 1,
    title: 'GIỜ VÀNG FLASH SALE',
    subtitle: 'Săn ưu đãi cực hấp dẫn – Đón công nghệ mới',
    tag: 'Ưu đãi hôm nay',
    bottomBadge: 'FLASH SALE',
    bottomText: 'Giảm đến 50% • Cam kết chính hãng 100% • Giữ giá 30 phút',
    minioUrl: '/banners/banner1.jpg',
    fallbackUrl: '/banners/banner1.png',
    targetUrl: '/products?sale=true',
    ctaText: 'Săn Flash Sale ngay',
    type: 'FLASH_SALE',
    icon: Zap,
  },
  {
    id: 2,
    title: 'Laptop hiệu năng cao',
    subtitle: 'Hiệu năng vượt trội • Phục vụ học tập và công việc',
    tag: 'Đón đầu công nghệ',
    bottomBadge: 'HIỆU NĂNG CAO',
    bottomText: 'Trả góp 0% lãi suất • Bảo hành 24 tháng • Quà tặng tới 2.000.000đ',
    minioUrl: '/banners/banner2.jpg',
    fallbackUrl: '/banners/banner2.png',
    targetUrl: '/products?category=laptop',
    ctaText: 'Khám phá ngay',
    type: 'LAPTOP_PC',
    icon: Laptop,
  },
];

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState<number>(12);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [categoriesTree, setCategoriesTree] = useState<CategoryItem[]>(DEFAULT_ROOT_CATEGORIES);
  const [banners, setBanners] = useState<HeroBannerSlide[]>(HERO_BANNERS);

  // Flash Sale Auto-slide & Navigation Controls
  const flashSaleSliderRef = useRef<HTMLDivElement>(null);
  const [isFlashSalePaused, setIsFlashSalePaused] = useState(false);
  const [isFlashSaleFocused, setIsFlashSaleFocused] = useState(false);
  const [isFlashSaleManuallyPaused, setIsFlashSaleManuallyPaused] = useState(false);
  const [isFlashSaleInView, setIsFlashSaleInView] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [flashSaleEndAt, setFlashSaleEndAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handleChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      // API 3.1, 4.2 & 6.1: Nạp danh mục gốc, banner, sản phẩm, thương hiệu, Flash Sale và khuyến mãi
      const [allProducts, allBrands, featuredFlashSale, activePromos, topSellers, catsRes, bannersRes] = await Promise.all([
        productService.getProducts(),
        productService.getBrands(),
        productService.getFeaturedProducts('FLASH_SALE', 12).catch(() => []),
        promotionService.getActivePromotions().catch(() => []),
        productService.getFeaturedProducts('BEST_SELLER', 24).catch(() => []),
        categoryService.getCategories(false).catch(() => ({ data: [] })),
        apiClient.get<{ success?: boolean; data?: BackendBannerDto[] }>('/banners').catch(() => null),
      ]);
      const rawBanners = bannersRes?.data?.data;
      if (Array.isArray(rawBanners) && rawBanners.length > 0) {
        const mappedBanners: HeroBannerSlide[] = rawBanners.map((b, idx) => {
          const fallback =
            HERO_BANNERS.find((hb) => hb.type === b.type || hb.id === Number(b.id)) ||
            HERO_BANNERS[idx % HERO_BANNERS.length];
          const bannerType = b.type || fallback.type;
          const isFlash = bannerType === 'FLASH_SALE';
          return {
            id: Number(b.id) || idx + 1,
            title: b.title || fallback.title,
            subtitle: b.subtitle || fallback.subtitle,
            tag: fallback.tag,
            bottomBadge: isFlash
              ? 'FLASH SALE'
              : bannerType === 'LAPTOP_PC'
              ? 'HIỆU NĂNG CAO'
              : (b.title || fallback.bottomBadge),
            bottomText: b.subtitle || fallback.bottomText,
            minioUrl: b.imageUrl || fallback.minioUrl,
            fallbackUrl: fallback.fallbackUrl,
            targetUrl: b.targetUrl || fallback.targetUrl,
            ctaText: b.ctaText || fallback.ctaText,
            type: bannerType,
            icon: isFlash ? Zap : Laptop,
          };
        });
        setBanners(mappedBanners);
        setCurrentBannerSlide(0);
      }
      let mergedProducts = [...allProducts];
      // Backend fallback trả best-seller (không có promotion) khi không có chiến dịch đang chạy -> bỏ qua
      if (featuredFlashSale && featuredFlashSale.length > 0) {
        featuredFlashSale.filter(fp => fp.isFlashSale).forEach(fp => {
          const idx = mergedProducts.findIndex(p => p.productId === fp.productId);
          if (idx !== -1) {
            mergedProducts[idx] = { ...mergedProducts[idx], isFlashSale: true };
          } else {
            mergedProducts.unshift({ ...fp, isFlashSale: true });
          }
        });
      }
      let finalBestSellers = topSellers;
      if (activePromos && activePromos.length > 0) {
        const soonestEnd = activePromos
          .map(p => p.endAt)
          .filter(d => Boolean(d) && new Date(d).getTime() > Date.now())
          .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];
        if (soonestEnd) setFlashSaleEndAt(soonestEnd);
        mergedProducts = await applyActivePromotionsToProducts(mergedProducts, activePromos);
        finalBestSellers = await applyActivePromotionsToProducts(topSellers, activePromos);
      }
      setProducts(mergedProducts);
      setBrands(allBrands);
      setBestSellers(finalBestSellers);
      if (catsRes && Array.isArray(catsRes.data) && catsRes.data.length > 0) {
        const visibleRoots = catsRes.data.filter((c) => c.isVisible !== false);
        if (visibleRoots.length > 0) setCategoriesTree(visibleRoots);
      }
      setIsLoading(false);
    };
    fetchData();
  }, []);

  // Hero Banner Auto-slide & Navigation Controls
  const [currentBannerSlide, setCurrentBannerSlide] = useState(0);
  const [isBannerHovered, setIsBannerHovered] = useState(false);
  const [isBannerFocused, setIsBannerFocused] = useState(false);
  const [isBannerManuallyPaused, setIsBannerManuallyPaused] = useState(false);

  const isBannerAutoPaused =
    isBannerHovered || isBannerFocused || isBannerManuallyPaused || prefersReducedMotion;

  useEffect(() => {
    if (isBannerAutoPaused || banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBannerSlide(prev => (prev + 1) % banners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isBannerAutoPaused, banners.length]);

  const handlePrevBanner = () => {
    if (banners.length === 0) return;
    setCurrentBannerSlide(prev => (prev === 0 ? banners.length - 1 : prev - 1));
  };

  const handleNextBanner = () => {
    if (banners.length === 0) return;
    setCurrentBannerSlide(prev => (prev + 1) % banners.length);
  };

  const flashSaleProducts = useMemo(() => products.filter((p) => p.isFlashSale), [products]);
  // Phân bổ sản phẩm theo toàn bộ danh mục gốc từ DB: Chọn lọc tối đa 4 sản phẩm NỔI BẬT & BÁN CHẠY NHẤT
  const categorySections = useMemo(() => {
    const baseList = selectedBrand === 'all'
      ? products
      : products.filter(p => p.brandName.toLowerCase() === selectedBrand.toLowerCase());

    const bestSellerIds = new Set(bestSellers.map(b => b.productId));

    return categoriesTree
      .filter(cat => cat.isVisible !== false)
      .map(cat => {
        const branchIds = collectCategoryTreeIds(cat);
        const ranked = rankHotProducts(
          baseList.filter(p => productMatchesCategoryBranch(p, cat.categoryId, branchIds)),
          bestSellerIds
        );
        const legacyKey = resolveLegacyCategoryKey(cat);
        const meta = legacyKey ? SECTION_META_BY_KEY[legacyKey] : undefined;

        return {
          id: String(cat.categoryId),
          title: meta?.title || `${cat.name} nổi bật & Bán chạy`,
          subtitle: meta?.subtitle || cat.description || `${cat.name} chính hãng • Bảo hành 12 tháng • Giá tốt mỗi ngày`,
          icon: getCategoryIcon(cat),
          targetUrl: getRootCategoryPath(cat),
          ctaText: meta?.ctaText || `Xem tất cả ${cat.name}`,
          totalCount: ranked.length,
          items: ranked.slice(0, 4),
        };
      })
      .filter(sec => sec.items.length > 0);
  }, [products, selectedBrand, bestSellers, categoriesTree]);

  // Quan sát khi người dùng cuộn màn hình đến khu vực Flash Sale
  useEffect(() => {
    const el = flashSaleSliderRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsFlashSaleInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsFlashSaleInView(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [flashSaleProducts.length]);

  // Điều khiển thanh trượt Flash Sale tự động chạy mượt mà và cho phép bấm chuyển slide
  const scrollNext = () => {
    if (!flashSaleSliderRef.current) return;
    const container = flashSaleSliderRef.current;
    const firstCard = container.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard?.offsetWidth || 245;
    const gap = 16; // gap-4 = 16px
    const step = cardWidth + gap;
    const maxScroll = container.scrollWidth - container.clientWidth;

    if (container.scrollLeft >= maxScroll - 10) {
      container.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      container.scrollBy({ left: step, behavior: 'smooth' });
    }
  };

  const scrollPrev = () => {
    if (!flashSaleSliderRef.current) return;
    const container = flashSaleSliderRef.current;
    const firstCard = container.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard?.offsetWidth || 245;
    const gap = 16;
    const step = cardWidth + gap;

    if (container.scrollLeft <= 10) {
      container.scrollTo({ left: container.scrollWidth, behavior: 'smooth' });
    } else {
      container.scrollBy({ left: -step, behavior: 'smooth' });
    }
  };

  // Tự động lướt ngay khi người dùng cuộn tới (không delay), lặp lại mượt mà mỗi 2.2 giây
  useEffect(() => {
    if (
      !isFlashSaleInView ||
      isFlashSalePaused ||
      isFlashSaleFocused ||
      isFlashSaleManuallyPaused ||
      prefersReducedMotion ||
      flashSaleProducts.length <= 1
    ) {
      return;
    }

    // Kích hoạt lướt ngay sau 400ms khi vừa lướt đến vùng Flash Sale
    const kickTimer = setTimeout(() => {
      scrollNext();
    }, 400);

    const timer = setInterval(() => {
      scrollNext();
    }, 2200);

    return () => {
      clearTimeout(kickTimer);
      clearInterval(timer);
    };
  }, [
    isFlashSaleInView,
    isFlashSalePaused,
    isFlashSaleFocused,
    isFlashSaleManuallyPaused,
    prefersReducedMotion,
    flashSaleProducts.length,
  ]);

  return (
    <div className="space-y-12 pb-20">
      <h1 className="sr-only">NextGen — Hệ thống bán lẻ điện thoại &amp; công nghệ chính hãng</h1>
      
      {/* 1. HERO BANNER SECTION - 2 Banner MinIO lướt tự động, full viền không bị đen hai bên, thanh CTA cùng hàng với text */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div 
          className="relative rounded-2xl overflow-hidden group bg-[#0052cc] select-none"
          onMouseEnter={() => setIsBannerHovered(true)}
          onMouseLeave={() => setIsBannerHovered(false)}
          onFocus={() => setIsBannerFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsBannerFocused(false);
            }
          }}
        >
          {/* Banner Slides Carousel Track */}
          <div 
            className="flex transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${currentBannerSlide * 100}%)` }}
          >
            {banners.map((banner, bannerIdx) => {
              const Icon = banner.icon;
              return (
                <div
                  key={banner.id}
                  className="w-full flex-shrink-0 flex flex-col bg-[#0052cc] overflow-hidden"
                >
                  {/* Ảnh Banner nguyên vẹn, không bị thanh điều khiển đè lên chữ */}
                  <Link
                    to={banner.targetUrl}
                    aria-label={banner.title}
                    className="block relative w-full aspect-[16/9] sm:aspect-[2.05/1] md:aspect-[2.15/1] bg-[#0052cc] overflow-hidden cursor-pointer"
                  >
                    <img
                      key={`${banner.id}-${currentBannerSlide === bannerIdx ? 'active' : 'idle'}`}
                      src={banner.minioUrl}
                      alt={banner.title}
                      width={1280}
                      height={640}
                      loading={bannerIdx === 0 ? 'eager' : 'lazy'}
                      decoding={bannerIdx === 0 ? 'sync' : 'async'}
                      fetchPriority={bannerIdx === 0 ? 'high' : 'low'}
                      style={{ animationPlayState: isBannerAutoPaused ? 'paused' : 'running' }}
                      className={`w-full h-full object-cover object-center select-none ${
                        currentBannerSlide === bannerIdx ? 'ng-hero-kenburns' : ''
                      }`}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (banner.fallbackUrl && !img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = '1';
                          img.src = banner.fallbackUrl;
                        }
                      }}
                    />
                  </Link>

                  {/* Thanh thông điệp & Nút hành động tông xanh đồng bộ với banner */}
                  <div className="bg-[#0052cc] px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-2.5 sm:gap-3 text-white flex-1 min-w-0 w-full md:w-auto">
                      <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 animate-pulse motion-reduce:animate-none ${
                        banner.type === 'FLASH_SALE'
                          ? 'bg-amber-400 text-[#0b1222]'
                          : 'bg-[#ffffff] text-[#0052cc]'
                      }`}>
                        <Icon size={18} className={banner.type === 'FLASH_SALE' ? 'fill-[#0b1222]' : ''} />
                      </span>

                      <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                        <span className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide px-3 py-1 rounded-md shrink-0 flex items-center gap-1.5 ${
                          banner.type === 'FLASH_SALE'
                            ? 'bg-amber-400 text-[#0b1222]'
                            : 'bg-[#ffffff] text-[#0052cc]'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full animate-ping motion-reduce:animate-none ${
                            banner.type === 'FLASH_SALE' ? 'bg-red-600' : 'bg-[#0064e0]'
                          }`} />
                          {banner.bottomBadge}
                        </span>
                        <span className="text-sm sm:text-base font-bold uppercase tracking-wide text-white truncate">
                          {banner.bottomText}
                        </span>
                      </div>
                    </div>

                    <div className="hidden lg:flex items-center gap-2 px-3 shrink-0">
                      {banners.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setCurrentBannerSlide(idx);
                          }}
                          aria-label={`Chuyển tới ảnh trình chiếu ${idx + 1}`}
                          className={`relative h-2 rounded-full overflow-hidden transition-all duration-200 cursor-pointer ${
                            currentBannerSlide === idx 
                              ? 'w-9 bg-white/30' 
                              : 'w-2 bg-white/45 hover:bg-white/85'
                          }`}
                        >
                          {currentBannerSlide === idx && (
                            <span
                              key={`dot-progress-${currentBannerSlide}`}
                              style={{ animationPlayState: isBannerAutoPaused ? 'paused' : 'running' }}
                              className="ng-hero-progress absolute inset-0 bg-amber-400 rounded-full"
                            />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="shrink-0 w-full md:w-auto">
                      <Link
                        to={banner.targetUrl}
                        viewTransition
                        className={`ng-sheen-cta ng-tactile inline-flex items-center justify-center gap-1.5 w-full md:w-auto px-5 py-2.5 rounded-lg font-extrabold text-sm sm:text-base uppercase tracking-wide transition-colors cursor-pointer ${
                          banner.type === 'FLASH_SALE'
                            ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1222]'
                            : 'bg-[#ffffff] hover:bg-[#eff6ff] text-[#0052cc]'
                        }`}
                      >
                        <Icon size={17} className={banner.type === 'FLASH_SALE' ? 'fill-[#0b1222]' : ''} />
                        <span>{banner.ctaText}</span>
                        <ChevronRight size={17} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Nút Tạm dừng / Tiếp tục trình chiếu banner */}
          {banners.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsBannerManuallyPaused((prev) => !prev);
              }}
              aria-label={isBannerManuallyPaused ? 'Tiếp tục trình chiếu banner' : 'Tạm dừng trình chiếu banner'}
              aria-pressed={isBannerManuallyPaused}
              className="absolute top-3 left-3 sm:top-4 sm:left-4 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center transition-colors z-20 cursor-pointer"
            >
              {isBannerManuallyPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}

          {/* Nút điều hướng trước / sau */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handlePrevBanner();
            }}
            aria-label="Ảnh trước"
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleNextBanner();
            }}
            aria-label="Ảnh tiếp theo"
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 z-20 cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>

          {/* Chấm phân trang cho di động */}
          <div className="lg:hidden absolute top-3 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-1.5 bg-black/60 px-2.5 py-1.5 rounded-full border border-white/15">
            {banners.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCurrentBannerSlide(idx);
                }}
                aria-label={`Chuyển tới ảnh trình chiếu ${idx + 1}`}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  currentBannerSlide === idx 
                    ? 'w-5 bg-white' 
                    : 'w-2 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </div>
      </section>



      {/* 3. KHU VỰC GIỜ VÀNG FLASH SALE */}
      {flashSaleProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-[#0b0f19] dark:bg-[#111827] border-2 border-amber-400/60 rounded-xl sm:rounded-2xl p-4 sm:p-7 text-white relative overflow-hidden">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-amber-400/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-400 flex items-center justify-center text-[#0b0f19] flex-shrink-0">
                  <Zap size={20} className="fill-[#0b0f19] text-[#0b0f19]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-amber-400">
                      GIỜ VÀNG FLASH SALE
                    </h2>
                    <span className="text-[11px] bg-amber-400 text-[#0b0f19] font-bold px-2.5 py-0.5 rounded-md">
                      Hôm nay
                    </span>
                  </div>
                  <p className="text-xs text-white/75 mt-0.5">
                    Số lượng giới hạn, khóa giữ chỗ kho khả dụng 30 phút ngay khi đặt mua
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                <FlashSaleCountdown endAt={flashSaleEndAt} />
                {flashSaleProducts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setIsFlashSaleManuallyPaused((prev) => !prev)}
                    aria-label={isFlashSaleManuallyPaused ? 'Tiếp tục trượt Flash Sale' : 'Tạm dừng trượt Flash Sale'}
                    aria-pressed={isFlashSaleManuallyPaused}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {isFlashSaleManuallyPaused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                )}
              </div>
            </div>

            {/* Flash Sale Horizontal Slider (1 Hàng ngang - Tự động lướt mỗi 3s) */}
            <div 
              className="relative group/slider"
              onMouseEnter={() => setIsFlashSalePaused(true)}
              onMouseLeave={() => setIsFlashSalePaused(false)}
              onFocus={() => setIsFlashSaleFocused(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsFlashSaleFocused(false);
                }
              }}
            >
              {/* Floating Left Arrow (button-icon-circular) */}
              <button
                type="button"
                onClick={scrollPrev}
                aria-label="Trượt sang trái"
                className="absolute -left-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-canvas text-ink hover:bg-surface-soft border border-hairline-soft shadow-xs hidden sm:flex items-center justify-center transition-all"
              >
                <ChevronLeft size={18} />
              </button>

              {/* Running Cards Row Container */}
              <div
                ref={flashSaleSliderRef}
                className="flex items-stretch gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-proximity py-2 px-1"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {flashSaleProducts.map((product) => (
                  <div
                    key={product.productId}
                    className="w-[200px] sm:w-[210px] md:w-[220px] flex-shrink-0 snap-start flex flex-col h-auto self-stretch"
                  >
                    <ProductCard product={product} compact={true} />
                  </div>
                ))}
              </div>

              {/* Floating Right Arrow (button-icon-circular) */}
              <button
                type="button"
                onClick={scrollNext}
                aria-label="Trượt sang phải"
                className="absolute -right-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-canvas text-ink hover:bg-surface-soft border border-hairline-soft shadow-xs hidden sm:flex items-center justify-center transition-all"
              >
                <ChevronRight size={18} />
              </button>
            </div>

          </div>
        </section>
      )}

      {/* 4. MAIN CATEGORY SECTIONS (Từng ngành hàng: 4 sản phẩm bán chạy nhất + nút Xem tất cả) */}
      <div className="space-y-12 sm:space-y-16">
        {isLoading ? (
          <div className="space-y-12 sm:space-y-16">
            {[1, 2].map((idx) => (
              <section key={idx} className="max-w-7xl mx-auto px-4 sm:px-6 animate-pulse motion-reduce:animate-none">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6 pb-4 border-b border-hairline-soft">
                  <div className="space-y-2">
                    <div className="h-6 w-48 bg-surface-soft rounded-lg" />
                    <div className="h-4 w-72 bg-surface-soft rounded" />
                  </div>
                  <div className="h-9 w-32 bg-surface-soft rounded-full" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ProductCardSkeleton key={i} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : categorySections.length === 0 ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="py-16 bg-surface-soft rounded-xxxl border border-hairline-soft text-center text-steel text-sm px-4">
              <p className="text-ink-deep font-bold text-base">Không tìm thấy sản phẩm nào</p>
              <p className="text-steel text-xs mt-1">Vui lòng chọn thương hiệu khác để xem thêm thiết bị.</p>
              <button
                type="button"
                onClick={() => setSelectedBrand('all')}
                className="mt-4 px-4 py-2 rounded-full text-xs font-bold bg-ink-deep text-canvas hover:opacity-90 transition-opacity"
              >
                Xem tất cả thương hiệu
              </button>
            </div>
          </section>
        ) : (
          categorySections.map((sec) => {
            const Icon = sec.icon;
            return (
              <section key={sec.id} className="max-w-7xl mx-auto px-4 sm:px-6">
                {/* Block Header: Tiêu đề + Brand tags + Nút Xem tất cả */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6 pb-4 border-b border-hairline-soft">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-medium text-ink-deep tracking-tight flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Icon size={20} />
                      </span>
                      <span>{sec.title}</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-steel mt-1">
                      {sec.subtitle}
                    </p>
                  </div>

                  {/* Nút Xem tất cả */}
                  <div className="flex items-center justify-end">
                    <Link
                      to={sec.targetUrl}
                      className="text-xs sm:text-sm font-bold text-primary hover:text-primary-deep inline-flex items-center gap-1 group bg-primary/5 hover:bg-primary/10 px-3.5 py-1.5 rounded-full transition-all shrink-0"
                    >
                      <span>{sec.ctaText}</span>
                      <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </div>
                </div>

                {/* 4 Cards Grid (Chuẩn 4 cột Desktop - 2 cột Mobile) */}
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 items-stretch">
                  {sec.items.map((p) => (
                    <ProductCard key={p.productId} product={p} />
                  ))}
                </div>

                {/* Nút Xem tất cả cho Mobile nằm gọn ở đáy thẻ */}
                <div className="mt-5 md:hidden text-center">
                  <Link
                    to={sec.targetUrl}
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-xl border border-hairline-soft bg-surface-soft/60 hover:bg-surface-soft text-ink font-bold text-xs transition-colors"
                  >
                    <span>Xem tất cả {sec.totalCount} {sec.title.toLowerCase()}</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </section>
            );
          })
        )}
      </div>

    </div>
  );
};
