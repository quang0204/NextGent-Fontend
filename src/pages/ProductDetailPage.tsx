import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { productService } from '../services/productService';
import { promotionService, getCountdownParts } from '../services/promotionService';
import { orderService } from '../services/orderService';
import { reviewService } from '../services/feedbackService';
import { useStorefrontRevalidate } from '../hooks/useStorefrontRevalidate';
import { Product, ProductVariant } from '../types/product';
import { ProductReview } from '../types/review';
import { OrderItemSnapshot } from '../types/order';
import { PriceDisplay, formatVND } from '../components/common/PriceDisplay';
import { FlashSaleCountdown } from '../components/common/FlashSaleCountdown';
import { RatingStars } from '../components/common/RatingStars';
import { RatingDistributionCard } from '../components/ui/rating-distribution-card';
import { AnimatedStarPicker } from '../components/ui/animated-star-picker';
import { flyToCart } from '../utils/flyToCart';
import { VariantSelector } from '../components/product/VariantSelector';
import { ProductSpecsTable } from '../components/product/ProductSpecsTable';
import { ProductCard } from '../components/product/ProductCard';
import { useCartStore } from '../stores/cartStore';
import { useWishlistStore } from '../stores/wishlistStore';
import { useCompareStore } from '../stores/compareStore';
import { useToastStore } from '../stores/toastStore';
import { useAuthStore } from '../stores/authStore';
import { 
  ShieldCheck, 
  RotateCcw, 
  Truck, 
  Gift, 
  ShoppingBag, 
  Heart,
  Scale,
  CheckCircle,
  Check,
  MessageSquare, 
  Star,
  Send,
  UserCheck,
  Zap,
  AlertCircle,
  Ban,
  ZoomIn,
  Package
} from 'lucide-react';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  // Stores
  const addItemToCart = useCartStore((state) => state.addItem);
  const setBuyNowItem = useCartStore((state) => state.setBuyNowItem);
  const { isInWishlist, toggleWishlist } = useWishlistStore();
  const { isInCompare, addToCompare, removeFromCompare } = useCompareStore();
  const { showToast } = useToastStore();
  const { user } = useAuthStore();

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerPhone, setReviewerPhone] = useState('');
  const [ratingScore, setRatingScore] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [selectedReviewStar, setSelectedReviewStar] = useState<number | null>(null);
  // shortcut: client-only helpful toggle, persist via backend vote endpoint when review voting is added
  const [helpfulReviewIds, setHelpfulReviewIds] = useState<Record<number, boolean>>({});

  const [flashSaleEndAt, setFlashSaleEndAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isAddingToCart, setIsAddingToCart] = useState(false);

  // Cursor-follow zoom & Sticky bottom quick-buy bar
  const [zoomState, setZoomState] = useState({ active: false, x: 50, y: 50 });
  const [showStickyBuyBar, setShowStickyBuyBar] = useState(false);
  const actionBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = actionBarRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [product?.productId]);

  useEffect(() => {
    const fetchDetail = async () => {
      setIsLoading(true);
      const prodId = id? parseInt(id, 10): 1;
      const [data, related, revs, activePromos] = await Promise.all([
        productService.getProductById(prodId),
        productService.getRelatedProducts(prodId),
        productService.getReviews(prodId),
        promotionService.getActivePromotions().catch(() => [])
      ]);
      const matchedPromo = activePromos.find(pr => pr.variants?.some(v => Number(v.productId) === prodId));
      setFlashSaleEndAt(matchedPromo?.endAt || null);

      if (data) {
        setProduct(data);
        const requestedVariantId = Number(searchParams.get('variantId') || 0);
        const requestedVariant =
          requestedVariantId > 0
            ? data.variants.find((v) => Number(v.variantId) === requestedVariantId)
            : undefined;
        // Ưu tiên biến thể được chỉ định từ đơn hàng/URL; nếu không có thì chọn biến thể còn hàng đầu tiên
        const initialVariant =
          requestedVariant ||
          data.variants.find((v) => {
            const isInactive = v.isActive === false || (v as any).status === 'INACTIVE' || (v as any).status === 'DISCONTINUED';
            const onHand = v.onHandQty !== undefined ? v.onHandQty : (v.availableQty ?? 0);
            const reserved = v.reservedQty ?? 0;
            return !isInactive && Math.max(0, onHand - reserved) > 0;
          }) ||
          data.variants[0];

        setSelectedVariant(initialVariant);
        setActiveImage(initialVariant?.imageUrl || data.thumbnail);
        setRelatedProducts(related);
      }
      setReviews(revs.filter(r => r.status !== 'HIDDEN'));
      setIsLoading(false);
    };
    fetchDetail();
  }, [id, searchParams]);

  // Tự đồng bộ lại giá/tồn kho/đánh giá khi khách quay lại tab sản phẩm (tạm hoãn nếu đang viết đánh giá)
  useStorefrontRevalidate({
    enabled: Boolean(id),
    paused: Boolean(showReviewForm || reviewComment.trim()),
    cooldownMs: 10000,
    onRevalidate: async () => {
      const prodId = id ? parseInt(id, 10) : 1;
      const [data, revs, activePromos] = await Promise.all([
        productService.getProductById(prodId),
        productService.getReviews(prodId),
        promotionService.getActivePromotions().catch(() => []),
      ]);
      const matchedPromo = activePromos.find(pr => pr.variants?.some(v => Number(v.productId) === prodId));
      setFlashSaleEndAt(matchedPromo?.endAt || null);
      if (data) {
        setProduct(data);
        setSelectedVariant(prev =>
          prev
            ? data.variants.find(v => v.variantId === prev.variantId) || data.variants[0]
            : data.variants[0]
        );
      }
      setReviews(revs.filter(r => r.status !== 'HIDDEN'));
    },
  });

  const currentAverageRating = useMemo(() => {
    if (reviews.length > 0) {
      const sum = reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0);
      return Number((sum / reviews.length).toFixed(1));
    }
    return product?.rating || 0;
  }, [reviews, product?.rating]);

  const currentReviewCount = reviews.length > 0 ? reviews.length : (product?.reviewCount || 0);

  // Xác định sản phẩm có thuộc ngành hàng Phụ kiện di động hay không (để ẩn nút So sánh)
  const isAccessory = useMemo(() => {
    if (!product) return false;
    const catName = (product.categoryName || '').toLowerCase();
    const rootCatName = (product.rootCategoryName || '').toLowerCase();
    const rootId = product.rootCategoryId ?? product.parentCategoryId ?? product.categoryId;

    return (
      rootId === 4 ||
      product.categoryId === 4 ||
      product.parentCategoryId === 4 ||
      rootCatName.includes('phụ kiện') ||
      catName.includes('phụ kiện') ||
      catName.includes('tai nghe') ||
      catName.includes('loa') ||
      catName.includes('củ sạc') ||
      catName.includes('cáp') ||
      catName.includes('sạc') ||
      catName.includes('âm thanh')
    );
  }, [product]);

  const parentCategoryUrl = useMemo(() => {
    const rootName = (product?.rootCategoryName || product?.categoryName || '').toLowerCase();
    const rootId = product?.rootCategoryId || product?.categoryId;
    if (rootId === 1 || rootName.includes('điện thoại') || rootName.includes('phone')) {
      return '/products?category=phone';
    }
    if (rootId === 2 || rootName.includes('máy tính bảng') || rootName.includes('tablet')) {
      return '/products?category=tablet';
    }
    if (rootId === 3 || rootName.includes('laptop') || rootName.includes('pc')) {
      return '/products?category=laptop';
    }
    if (rootId === 4 || rootName.includes('phụ kiện') || rootName.includes('accessory') || rootName.includes('âm thanh')) {
      return '/products?category=accessory';
    }
    return rootId ? `/products?categoryId=${rootId}` : '/products';
  }, [product]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-pulse" aria-hidden="true">
        {/* Breadcrumb skeleton */}
        <div className="flex items-center gap-2">
          <div className="h-4 w-16 bg-surface-soft rounded" />
          <span className="text-hairline">/</span>
          <div className="h-4 w-20 bg-surface-soft rounded" />
          <span className="text-hairline">/</span>
          <div className="h-4 w-32 bg-surface-soft rounded" />
        </div>

        {/* Header Title skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline-soft">
          <div className="space-y-2">
            <div className="h-8 w-72 sm:w-96 bg-surface-soft rounded-lg" />
            <div className="h-4 w-48 bg-surface-soft rounded" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 bg-surface-soft rounded-full" />
            <div className="h-9 w-24 bg-surface-soft rounded-full" />
          </div>
        </div>

        {/* Grid skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Gallery (5 cols) */}
          <div className="lg:col-span-5 bg-canvas border border-hairline-soft rounded-xxl p-4 sm:p-6 space-y-4">
            <div className="h-80 sm:h-96 bg-surface-soft rounded-xl" />
            <div className="flex gap-2.5 justify-center">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="w-14 h-14 rounded-lg bg-surface-soft border border-hairline-soft" />
              ))}
            </div>
            <div className="p-4 bg-surface-soft rounded-xl space-y-2">
              <div className="h-3.5 w-full bg-hairline-soft/60 rounded" />
              <div className="h-3.5 w-4/5 bg-hairline-soft/60 rounded" />
              <div className="h-3.5 w-3/4 bg-hairline-soft/60 rounded" />
            </div>
          </div>

          {/* Right Column (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="h-28 bg-surface-soft rounded-xl border border-hairline-soft" />
            <div className="bg-canvas border border-hairline-soft rounded-xl p-5 space-y-4">
              <div className="h-4 w-32 bg-surface-soft rounded" />
              <div className="flex gap-2">
                <div className="h-10 w-24 bg-surface-soft rounded-xl" />
                <div className="h-10 w-24 bg-surface-soft rounded-xl" />
                <div className="h-10 w-24 bg-surface-soft rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-14 bg-surface-soft rounded-xl" />
              <div className="h-14 bg-surface-soft rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product ||!selectedVariant) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-steel">
        <p className="text-base text-ink font-medium">Không tìm thấy sản phẩm yêu cầu.</p>
        <Link to="/" className="inline-block mt-3 text-xs font-bold text-primary hover:underline">
          Quay lại trang chủ &rarr;
        </Link>
      </div>
    );
  }

  const isProductInactive = product.status === 'INACTIVE' || product.status === 'DISCONTINUED' || (product as any).isActive === false;
  const isVariantInactive = selectedVariant.isActive === false || (selectedVariant as any).status === 'INACTIVE' || (selectedVariant as any).status === 'DISCONTINUED';

  const onHandDisplay = selectedVariant.onHandQty !== undefined 
    ? selectedVariant.onHandQty 
    : (selectedVariant.availableQty ?? 0);
  const reservedDisplay = selectedVariant.reservedQty !== undefined 
    ? selectedVariant.reservedQty 
    : 0;
  const effectiveAvailableQty = Math.max(0, onHandDisplay - reservedDisplay);
  const isOutOfStock = effectiveAvailableQty <= 0 && !isProductInactive && !isVariantInactive;
  const isActionDisabled = isProductInactive || isVariantInactive || effectiveAvailableQty <= 0;

  const flashCountdown = getCountdownParts(flashSaleEndAt, nowMs);
  const isFavorited = isInWishlist(product.productId);
  const isCompared = isInCompare(product.productId);

  const handleAddToCart = async (e?: React.MouseEvent<HTMLElement>) => {
    if (isAddingToCart) return;
    if (isProductInactive) {
      showToast('Sản phẩm này hiện đã ngừng kinh doanh!', 'error');
      return;
    }
    if (isVariantInactive) {
      showToast('Phiên bản này hiện đã ngừng bán! Vui lòng chọn phiên bản khác.', 'error');
      return;
    }
    if (effectiveAvailableQty <= 0) {
      showToast('Phiên bản này hiện đang hết hàng!', 'error');
      return;
    }

    const triggerEl = e?.currentTarget ?? null;
    flyToCart(triggerEl, selectedVariant.imageUrl);
    setIsAddingToCart(true);
    try {
      const res = await addItemToCart({
        id: `${product.productId}-${selectedVariant.variantId}`,
        productId: product.productId,
        variantId: selectedVariant.variantId,
        productName: product.name,
        sku: selectedVariant.sku,
        color: selectedVariant.color,
        storage: !selectedVariant.romGb || selectedVariant.romGb <= 0 ? 'Tiêu chuẩn' : `${selectedVariant.romGb}GB`,
        price: selectedVariant.salePrice,
        originalPrice: selectedVariant.listPrice,
        imageUrl: selectedVariant.imageUrl,
        quantity: 1,
        availableQty: effectiveAvailableQty,
      });

      // Nếu là người dùng vãng lai (chưa đăng nhập): lập tức chuyển hướng sang đăng nhập / đăng ký
      const token = localStorage.getItem('access_token');
      if (!token) {
        showToast('Đã lưu vào giỏ hàng! Vui lòng đăng nhập hoặc đăng ký để tiếp tục mua hàng.', 'info');
        navigate('/auth?redirect=/cart');
        return;
      }

      if (res.success) {
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'warning');
      }
    } finally {
      setTimeout(() => {
        setIsAddingToCart(false);
      }, 900);
    }
  };

  const handleDirectBuy = (paymentMethod: 'COD' | 'SIMULATED_TRANSFER' = 'COD') => {
    if (isProductInactive) {
      showToast('Sản phẩm này hiện đã ngừng kinh doanh!', 'error');
      return;
    }
    if (isVariantInactive) {
      showToast('Phiên bản này hiện đã ngừng bán! Vui lòng chọn phiên bản khác.', 'error');
      return;
    }
    if (effectiveAvailableQty <= 0) {
      showToast('Phiên bản này hiện đang hết hàng!', 'error');
      return;
    }

    const buyItem = {
      id: `direct-${product.productId}-${selectedVariant.variantId}`,
      productId: product.productId,
      variantId: selectedVariant.variantId,
      productName: product.name,
      sku: selectedVariant.sku,
      color: selectedVariant.color,
      storage: !selectedVariant.romGb || selectedVariant.romGb <= 0 ? 'Tiêu chuẩn' : `${selectedVariant.romGb}GB`,
      price: selectedVariant.salePrice,
      originalPrice: selectedVariant.listPrice,
      imageUrl: selectedVariant.imageUrl,
      quantity: 1,
      availableQty: effectiveAvailableQty,
    };

    setBuyNowItem(buyItem);

    // Chặn người dùng vãng lai khi Mua ngay -> chuyển sang trang đăng nhập/đăng ký
    const token = localStorage.getItem('access_token');
    if (!token) {
      showToast('Vui lòng đăng nhập hoặc đăng ký tài khoản để tiến hành đặt hàng!', 'info');
      navigate('/auth?redirect=/checkout?buyNow=true');
      return;
    }

    navigate('/checkout?buyNow=true');
  };

  const handleToggleCompare = () => {
    if (isCompared) {
      removeFromCompare(product.productId);
      showToast('Đã xóa khỏi danh sách so sánh', 'info');
    } else {
      const res = addToCompare(product, selectedVariant?.variantId);
      if (!res.success) {
        showToast(res.message, 'warning');
      } else {
        showToast("Đã thêm vào bảng so sánh! Bạn có thể vào menu 'So sánh' để xem chi tiết.", 'success');
      }
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;
    if (!reviewerName.trim() || !reviewComment.trim()) return;

    const token = localStorage.getItem('access_token');
    if (!token || !user) {
      showToast('Vui lòng đăng nhập tài khoản đã mua sản phẩm và hoàn tất đơn hàng để viết đánh giá.', 'warning');
      return;
    }

    setIsSubmittingReview(true);
    try {
      const [completedOrders, reviewedItemIds] = await Promise.all([
        orderService.getMyOrders({ status: 'COMPLETED' }),
        reviewService.getMyReviewedItemIds(),
      ]);

      const reviewedSet = new Set(reviewedItemIds.map(Number));
      const matchingItems = completedOrders.flatMap((ord) =>
        (ord.items || []).filter((item: OrderItemSnapshot) => Number(item.productId) === Number(product.productId))
      );

      if (matchingItems.length === 0) {
        showToast('Chỉ khách hàng đã mua sản phẩm và có đơn hàng Hoàn tất mới có thể viết đánh giá.', 'warning');
        return;
      }

      const unreviewedItem = matchingItems.find((item) => !reviewedSet.has(Number(item.orderItemId)));
      if (!unreviewedItem) {
        showToast('Bạn đã đánh giá sản phẩm này cho tất cả đơn hàng đã hoàn tất.', 'warning');
        return;
      }

      const res = await productService.submitReview({
        orderItemId: unreviewedItem.orderItemId,
        productId: product.productId,
        productName: product.name,
        userName: reviewerName.trim(),
        phone: reviewerPhone.trim(),
        rating: ratingScore,
        comment: reviewComment.trim(),
      });

      if (res.success && res.review) {
        setReviews((prev) => [res.review!, ...prev]);
        setShowReviewForm(false);
        setReviewComment('');
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'warning');
      }
    } catch {
      showToast('Không thể kiểm tra lịch sử đơn hàng hoàn tất. Vui lòng thử lại sau.', 'error');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      
      {/* 1. BREADCRUMB */}
      <nav className="text-xs text-steel flex items-center gap-2 flex-wrap">
        <Link to="/" className="hover:text-primary transition-colors">Trang chủ</Link>
        <span>/</span>
        <Link 
          to={parentCategoryUrl} 
          className="hover:text-primary transition-colors"
        >
          {product.rootCategoryName || product.categoryName || 'Danh mục'}
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold">{product.name}</span>
      </nav>

      {/* 2. PRODUCT HEADER TITLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline-soft">
        <div>
          <h1 className="text-2xl sm:text-3xl font-medium text-ink-deep tracking-tight">
            {product.name} {selectedVariant.romGb && selectedVariant.romGb > 0 ? `${selectedVariant.romGb}GB` : ''}
          </h1>
          <div className="flex items-center gap-3 mt-1.5 text-xs text-steel">
            <RatingStars
              rating={currentAverageRating}
              reviewCount={currentReviewCount}
              size={14}
            />
            <span className="text-hairline">|</span>
            <span>Mã sản phẩm: <strong className="font-mono text-ink font-medium">{selectedVariant.sku}</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          {/* Nút so sánh (ẩn đối với ngành hàng Phụ kiện di động) */}
          {!isAccessory && (
            <button
              onClick={handleToggleCompare}
              className={`px-4 py-2 rounded-full border text-xs font-bold transition-all flex items-center gap-2 ${
                isCompared? 'bg-ink-deep border-ink-deep text-canvas': 'bg-canvas border-hairline-soft text-charcoal hover:border-charcoal'
              }`}
            >
              <Scale size={14} />
              <span>{isCompared? 'Đang so sánh': 'So sánh'}</span>
            </button>
          )}

          {/* Nút yêu thích */}
          <button
            onClick={() => toggleWishlist(product.productId)}
            className={`px-4 py-2 rounded-full border text-xs font-bold transition-all flex items-center gap-2 ${
              isFavorited? 'bg-critical/10 border-critical text-critical': 'bg-canvas border-hairline-soft text-charcoal hover:border-charcoal'
            }`}
          >
            <Heart size={14} className={isFavorited? 'fill-critical text-critical': ''} />
            <span>{isFavorited? 'Đã yêu thích': 'Yêu thích'}</span>
          </button>
        </div>
      </div>

      {/* 3. MAIN PRODUCT INTERACTION GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Gallery (5 cols) - Chỉ sticky trên desktop lg, mobile cuộn tự nhiên tránh bị đè */}
        <div className="lg:col-span-5 bg-canvas border border-hairline-soft rounded-xxl p-4 sm:p-6 lg:sticky lg:top-24">
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setZoomState({ active: true, x, y });
            }}
            onMouseLeave={() => setZoomState((prev) => ({ ...prev, active: false }))}
            onClick={() => setZoomState((prev) => ({ active: !prev.active, x: 50, y: 50 }))}
            className="h-80 sm:h-96 flex items-center justify-center p-6 bg-surface-soft rounded-xl relative overflow-hidden cursor-zoom-in group"
          >
            {product.isFlashSale && (
              <span className="absolute top-4 left-4 z-10 bg-amber-400 text-[#0b0f19] text-xs font-bold px-3 py-1 rounded-md flex items-center gap-1.5">
                <Zap size={12} className="fill-[#0b0f19] text-[#0b0f19]" />
                <span>Flash Sale</span>
              </span>
            )}
            <img
              key={activeImage || product.thumbnail}
              src={activeImage || product.thumbnail}
              alt={product.name}
              decoding="async"
              style={{
                transformOrigin: `${zoomState.x}% ${zoomState.y}%`,
                transform: zoomState.active ? 'scale(1.65)' : 'scale(1)',
              }}
              className="ng-fade-img max-h-full max-w-full object-contain mix-blend-multiply transition-transform duration-200 ease-out will-change-transform"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://placehold.co/500x500/f1f4f7/5d6c7b?text=San+pham';
              }}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomState((prev) => ({ active: !prev.active, x: 50, y: 50 }));
              }}
              aria-label={zoomState.active ? 'Thu nhỏ ảnh sản phẩm' : 'Phóng to ảnh sản phẩm'}
              aria-pressed={zoomState.active}
              className="inline-flex items-center gap-1 absolute bottom-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium bg-canvas/85 backdrop-blur-sm border border-hairline-soft text-steel hover:text-ink transition-opacity duration-150 opacity-85 group-hover:opacity-100 focus-visible:opacity-100 z-10 cursor-pointer"
            >
              <ZoomIn size={12} />
              <span>{zoomState.active ? 'Thu nhỏ' : 'Phóng to'}</span>
            </button>
          </div>

          <div className="flex gap-2.5 mt-4 overflow-x-auto pb-1 justify-start sm:justify-center">
            {product.gallery.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImage(img)}
                className={`w-14 h-14 flex-shrink-0 rounded-lg border p-1 bg-canvas flex items-center justify-center transition-all ${
                  activeImage === img? 'border-ink-deep ring-2 ring-ink-deep': 'border-hairline-soft hover:border-charcoal'
                }`}
              >
                <img 
                  src={img} 
                  alt={`Ảnh thu nhỏ ${idx + 1}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain" 
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://placehold.co/100x100/f1f4f7/5d6c7b?text=San+pham';
                  }}
                />
              </button>
            ))}
          </div>

          <div className="mt-6 p-4 bg-surface-soft rounded-xl border border-hairline-soft text-xs space-y-2.5 text-charcoal">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={16} className="text-primary flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-ink-deep block">Chính sách bảo hành:</span>
                <span>{product.warrantyPolicy || 'Bảo hành 12 tháng chính hãng'}</span>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <RotateCcw size={16} className="text-primary flex-shrink-0 mt-0.5" />
              <span>Hư gì đổi nấy trong 7 ngày đầu tiên tận nhà.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Truck size={16} className="text-primary flex-shrink-0 mt-0.5" />
              <span>Giao hàng nhanh miễn phí toàn quốc, hỗ trợ kiểm hàng trước khi trả tiền.</span>
            </div>
          </div>
        </div>

        {/* Right Product Configuration & Action (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          <div className="rounded-xl border border-hairline-soft overflow-hidden">
            {product.isFlashSale && (
              <div className="bg-[#0b0f19] dark:bg-[#111827] border-b border-amber-400/30 text-white px-4 py-2.5 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0b0f19]">
                    Flash Sale
                  </span>
                  <span className="text-xs font-bold text-amber-400">Giờ vàng giá sốc</span>
                </div>
                <FlashSaleCountdown endAt={flashSaleEndAt} label="Kết thúc sau:" />
              </div>
            )}
            <div className="p-5 bg-surface-soft">
              <div key={selectedVariant.variantId} className="ng-price-pop flex items-baseline justify-between flex-wrap gap-3">
                <PriceDisplay
                  salePrice={selectedVariant.salePrice || selectedVariant.listPrice || 0}
                  listPrice={selectedVariant.listPrice && selectedVariant.listPrice > (selectedVariant.salePrice || 0) ? selectedVariant.listPrice : undefined}
                  size="xl"
                />
                {selectedVariant.listPrice && selectedVariant.listPrice > (selectedVariant.salePrice || 0) && (
                  <span className="text-xs text-steel">
                    Tiết kiệm: <strong className="text-emerald-700 font-bold">{formatVND(selectedVariant.listPrice - (selectedVariant.salePrice || 0))}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Variant Selector */}
          <div className="bg-canvas border border-hairline-soft rounded-xl p-5">
            <VariantSelector
              variants={product.variants}
              selectedVariant={selectedVariant}
              onSelectVariant={(v) => {
                setSelectedVariant(v);
                setActiveImage(v.imageUrl);
              }}
            />
          </div>

          {/* Banner Trạng thái Ngừng kinh doanh (Sản phẩm hoặc Biến thể) */}
          {isProductInactive ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800 text-xs">
              <Ban className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <strong className="block font-bold text-sm text-rose-900 uppercase">
                  Sản phẩm tạm ngừng kinh doanh
                </strong>
                <span>
                  Sản phẩm này hiện đã ngừng phân phối hoặc tạm ngừng kinh doanh trên toàn hệ thống.
                </span>
              </div>
            </div>
          ) : isVariantInactive ? (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-amber-800 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <strong className="block font-bold text-xs text-amber-900 uppercase">
                  Phiên bản này đã ngừng kinh doanh
                </strong>
                <span>
                  Tùy chọn ({selectedVariant.color} {selectedVariant.romGb && selectedVariant.romGb > 0 ? `${selectedVariant.romGb}GB` : ''}) này hiện đã ngừng bán. Quý khách vui lòng chọn màu sắc hoặc dung lượng khác.
                </span>
              </div>
            </div>
          ) : null}

          {/* Promotion / Gift Box */}
          {product.giftDescription && (
            <div className="border border-hairline-soft bg-surface-soft rounded-xl p-4 text-xs">
              <div className="flex items-center gap-2 font-bold text-ink-deep uppercase tracking-wide mb-2">
                <Gift size={15} className="text-primary" />
                <span>Khuyến mãi đặc biệt kèm theo:</span>
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-charcoal text-xs pl-1">
                <li>{product.giftDescription}</li>
                <li>Tặng gói bảo hành rơi vỡ 6 tháng chính hãng.</li>
                <li>Giảm thêm 300.000₫ khi thanh toán quét mã QR qua ngân hàng.</li>
              </ul>
            </div>
          )}

          {/* Action Buy Buttons: Tình trạng tồn kho + 2 nút MUA NGAY & THÊM VÀO GIỎ HÀNG */}
          <div ref={actionBarRef} className="space-y-3 pt-2">
            <div className="flex items-center justify-between gap-2 flex-wrap px-3.5 py-2 rounded-xl bg-surface-soft border border-hairline-soft text-xs">
              <div className="flex items-center gap-2">
                <Package
                  size={14}
                  className={
                    isProductInactive || isVariantInactive || effectiveAvailableQty <= 0
                      ? 'text-critical'
                      : effectiveAvailableQty <= 5
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                  }
                />
                <span className="font-semibold text-charcoal">Số lượng còn:</span>
                {isProductInactive || isVariantInactive ? (
                  <span className="font-bold text-critical">Ngừng kinh doanh</span>
                ) : effectiveAvailableQty <= 0 ? (
                  <span className="font-bold text-critical">Hết hàng (0 sản phẩm)</span>
                ) : (
                  <span
                    className={`font-bold tabular-nums ${
                      effectiveAvailableQty <= 5 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  >
                    {effectiveAvailableQty} sản phẩm
                  </span>
                )}
              </div>
              <span className="text-[11px] text-steel font-mono">
                SKU: {selectedVariant.sku}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              disabled={isActionDisabled || isAddingToCart}
              onClick={handleAddToCart}
              className={`ng-tactile btn-secondary py-3.5 px-6 rounded-full font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 ${
                isAddingToCart ? 'border-success text-success bg-surface-soft' : ''
              }`}
            >
              {isAddingToCart ? (
                <Check size={16} className="text-success stroke-[3] ng-heart-pop" />
              ) : (
                <ShoppingBag size={16} />
              )}
              <span>
                {isAddingToCart
                  ? 'ĐÃ THÊM VÀO GIỎ ✓'
                  : isProductInactive
                  ? 'NGỪNG KINH DOANH'
                  : isVariantInactive
                  ? 'PHIÊN BẢN NGỪNG BÁN'
                  : isOutOfStock
                  ? 'TẠM HẾT HÀNG'
                  : 'THÊM VÀO GIỎ HÀNG'}
              </span>
            </button>

            <button
              disabled={isActionDisabled}
              onClick={() => handleDirectBuy('COD')}
              className="ng-sheen-cta ng-tactile btn-buy py-3.5 px-6 rounded-full font-bold text-sm text-center shadow-sticky disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {isProductInactive
                ? 'NGỪNG KINH DOANH'
                : isVariantInactive
                ? 'PHIÊN BẢN NGỪNG BÁN'
                : isOutOfStock
                ? 'TẠM HẾT HÀNG'
                : 'MUA NGAY'}
            </button>
            </div>
          </div>

          {/* Mô tả sản phẩm */}
          <div className="bg-canvas border border-hairline-soft rounded-xl p-5">
            <h4 className="font-bold text-xs text-ink-deep uppercase tracking-wider mb-2.5">Mô tả sản phẩm:</h4>
            {product.description && product.description.trim() ? (
              <p className="text-xs text-charcoal leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            ) : (
              <p className="text-xs text-steel italic">
                Chưa có mô tả chi tiết cho sản phẩm này.
              </p>
            )}
          </div>

          {/* Highlights */}
          <div className="bg-canvas border border-hairline-soft rounded-xl p-5">
            <h4 className="font-bold text-xs text-ink-deep uppercase tracking-wider mb-3">Đặc điểm nổi bật:</h4>
            <ul className="space-y-2 text-xs text-charcoal">
              {product.highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <CheckCircle size={15} className="text-success flex-shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Specs Table */}
          <ProductSpecsTable specGroups={product.specGroups} />

        </div>

      </div>

      {/* 4. CUSTOMER REVIEWS & RATINGS SECTION */}
      <section className="bg-canvas border border-hairline-soft rounded-xxl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-hairline-soft">
          <div>
            <h3 className="text-lg font-medium text-ink-deep tracking-tight flex items-center gap-2.5">
              <MessageSquare size={18} className="text-primary" />
              <span>Khách hàng đánh giá & Nhận xét thực tế ({currentReviewCount})</span>
            </h3>
            <p className="text-xs text-steel mt-1">
              Chỉ những khách hàng đã mua sản phẩm và đơn hàng đạt trạng thái <strong>Hoàn tất</strong> mới được xác thực đánh giá.
            </p>
          </div>

          <button
            onClick={() => {
              if (!showReviewForm && user) {
                setReviewerName(user.fullName || '');
                setReviewerPhone(user.phone || '');
              }
              setShowReviewForm(!showReviewForm);
            }}
            className="btn-marketing px-5 py-2.5 text-xs font-bold rounded-full self-start sm:self-auto"
          >
            {showReviewForm? 'Đóng biểu mẫu': 'Viết đánh giá của bạn'}
          </button>
        </div>

        {/* Rating Overview Summary Box */}
        {currentReviewCount > 0 ? (
          <RatingDistributionCard
            averageRating={currentAverageRating}
            totalReviews={currentReviewCount}
            selectedStar={selectedReviewStar}
            onSelectStar={setSelectedReviewStar}
            distribution={[
              reviews.filter((r) => Math.round(Number(r.rating) || 0) === 5).length,
              reviews.filter((r) => Math.round(Number(r.rating) || 0) === 4).length,
              reviews.filter((r) => Math.round(Number(r.rating) || 0) === 3).length,
              reviews.filter((r) => Math.round(Number(r.rating) || 0) === 2).length,
              reviews.filter((r) => Math.round(Number(r.rating) || 0) === 1).length,
            ]}
          />
        ) : (
          <div className="p-6 text-center bg-surface-soft/40 border border-hairline-soft/60 rounded-2xl flex flex-col items-center justify-center">
            <RatingStars rating={0} reviewCount={0} size={18} />
            <p className="text-xs text-steel mt-2">
              Sản phẩm hiện chưa có đánh giá nào. Hãy là người đầu tiên trải nghiệm và chia sẻ nhận xét!
            </p>
          </div>
        )}

        {/* Review Form Drawer/Collapse */}
        {showReviewForm && (
          <form onSubmit={handleSubmitReview} className="bg-surface-soft border border-hairline-soft rounded-xl p-5 space-y-4 text-xs">
            <h4 className="font-bold text-ink-deep text-sm">Đánh giá sản phẩm {product.name}</h4>
            
            {/* Star selector */}
            <AnimatedStarPicker
              label="Chọn số sao:"
              value={ratingScore}
              onChange={setRatingScore}
              size="sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="review-author-name" className="sr-only">
                  Họ và tên của bạn
                </label>
                <input
                  id="review-author-name"
                  type="text"
                  required
                  placeholder="Họ và tên của bạn..."
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="w-full h-11 px-4 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="review-author-phone" className="sr-only">
                  Số điện thoại đã mua hàng
                </label>
                <input
                  id="review-author-phone"
                  type="tel"
                  placeholder="Số điện thoại đã mua hàng..."
                  value={reviewerPhone}
                  onChange={(e) => setReviewerPhone(e.target.value)}
                  className="w-full h-11 px-4 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="sr-only">
                Nội dung nhận xét sản phẩm
              </label>
              <textarea
                id="review-comment"
                required
                rows={3}
                placeholder="Chia sẻ cảm nhận thực tế về thiết kế, hiệu năng, camera hoặc pin của máy..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full p-4 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowReviewForm(false)}
                className="btn-ghost px-4 py-2 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmittingReview}
                className="btn-marketing px-5 py-2 text-xs font-bold disabled:opacity-50"
              >
                {isSubmittingReview ? 'Đang gửi...' : 'Gửi nhận xét'}
              </button>
            </div>
          </form>
        )}

        {/* Filter status bar for reviews */}
        {currentReviewCount > 0 && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-ink-deep">
              {selectedReviewStar
                ? `Đánh giá ${selectedReviewStar} sao (${reviews.filter((r) => Math.round(Number(r.rating) || 0) === selectedReviewStar).length})`
                : `Tất cả đánh giá (${reviews.length})`}
            </span>
            {selectedReviewStar !== null && (
              <button
                type="button"
                onClick={() => setSelectedReviewStar(null)}
                className="text-[11px] font-bold text-primary hover:underline"
              >
                Xem tất cả sao
              </button>
            )}
          </div>
        )}

        {/* Reviews List */}
        <div className="space-y-3" aria-live="polite">
          {(() => {
            const visibleReviews = selectedReviewStar
              ? reviews.filter((r) => Math.round(Number(r.rating) || 0) === selectedReviewStar)
              : reviews;
            if (selectedReviewStar && visibleReviews.length === 0) {
              return (
                <div className="py-8 text-center text-xs text-steel bg-surface-soft/50 rounded-2xl border border-hairline-soft">
                  Chưa có đánh giá {selectedReviewStar} sao nào cho sản phẩm này.
                </div>
              );
            }
            return visibleReviews.map((rev, idx) => {
              const isHelpful = Boolean(helpfulReviewIds[rev.reviewId]);
              return (
                <article
                  key={`${selectedReviewStar ?? 'all'}-${rev.reviewId}`}
                  style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }}
                  className="ng-rv261-card p-4 rounded-2xl bg-surface-soft/50 border border-hairline-soft space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-canvas font-bold text-ink flex items-center justify-center border border-hairline-soft">
                        {rev.userName.charAt(0)}
                      </div>
                      <div>
                        <strong className="text-ink-deep block font-bold">{rev.userName}</strong>
                        <div className="flex items-center gap-2 text-[10px] text-steel">
                          <span>{rev.userPhoneMasked}</span>
                          <span>•</span>
                          <span>{rev.createdAt.split('T')[0]}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {rev.isBuyerVerified && (
                        <span className="text-[10px] font-bold text-success bg-canvas px-2.5 py-1 rounded-full border border-success/30 flex items-center gap-1">
                          <UserCheck size={12} />
                          <span>Đã mua hàng</span>
                        </span>
                      )}
                      <button
                        type="button"
                        aria-pressed={isHelpful}
                        onClick={() =>
                          setHelpfulReviewIds((prev) => ({
                            ...prev,
                            [rev.reviewId]: !prev[rev.reviewId],
                          }))
                        }
                        className="ng-rv261-hp"
                      >
                        <svg viewBox="0 0 10 10" aria-hidden="true">
                          <path
                            d="M1.5 4.5h1.6v4H1.5zM3.1 8.5h3.8l1.5-3.4-.4-.8H5.6l.4-2.2-.6-.6L3.1 4.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.1"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>Hữu ích{isHelpful ? ' (1)' : ''}</span>
                      </button>
                    </div>
                  </div>

                  {/* Star rating */}
                  <div className="flex items-center text-warning">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        className={s <= rev.rating ? 'fill-warning text-warning' : 'text-hairline'}
                      />
                    ))}
                  </div>

                  <p className="text-charcoal leading-relaxed">{rev.comment}</p>

                  {/* Real attached images */}
                  {rev.images && rev.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.images.map((img, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => window.open(img, '_blank', 'noopener,noreferrer')}
                          aria-label={`Xem ảnh đánh giá thực tế ${i + 1} kích thước lớn`}
                          title="Nhấn để xem ảnh gốc kích thước lớn"
                          className="rounded-xl overflow-hidden border border-hairline-soft shadow-xs cursor-pointer hover:opacity-90 transition hover:scale-105"
                        >
                          <img
                            src={img}
                            alt={`Ảnh đánh giá thực tế ${i + 1}`}
                            className="w-16 h-16 sm:w-20 sm:h-20 object-cover block"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Store reply */}
                  {rev.storeReply && (
                    <div className="ml-4 p-3.5 bg-canvas border-l-2 border-primary rounded-r-lg text-[11px] text-charcoal space-y-1">
                      <div className="font-bold text-ink-deep flex items-center gap-1">
                        <span>Phản hồi từ Quản trị viên NextGen Smart Tech:</span>
                      </div>
                      <p>{rev.storeReply}</p>
                    </div>
                  )}
                </article>
              );
            });
          })()}
        </div>
      </section>

      {/* 5. RELATED PRODUCTS SECTION */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-ink-deep tracking-tight">
              Sản phẩm tương tự cùng phân khúc
            </h3>
            <Link 
              to={parentCategoryUrl} 
              className="text-xs text-primary font-bold hover:underline"
            >
              Xem tất cả &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {relatedProducts.map(p => (
              <ProductCard key={p.productId} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Bottom Quick-Buy Bar */}
      <div
        className={`fixed bottom-[60px] md:bottom-0 inset-x-0 z-30 bg-canvas/90 backdrop-blur-lg border-t border-hairline-soft shadow-summary transition-all duration-300 ${
          showStickyBuyBar
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={activeImage || product.thumbnail}
              alt={product.name}
              className="w-10 h-10 rounded-lg object-contain bg-surface-soft border border-hairline-soft p-1 flex-shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://placehold.co/80x80/f1f4f7/5d6c7b?text=SP';
              }}
            />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-ink-deep truncate">{product.name}</div>
              <div className="text-[11px] text-steel truncate">
                {selectedVariant.color}
                {selectedVariant.ramGb && selectedVariant.ramGb > 0 ? ` · ${selectedVariant.ramGb}GB RAM` : ''}
                {selectedVariant.romGb && selectedVariant.romGb > 0
                  ? ` · ${selectedVariant.romGb}GB`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border tabular-nums ${
                isProductInactive || isVariantInactive || effectiveAvailableQty <= 0
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                  : effectiveAvailableQty <= 5
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              }`}
            >
              {isProductInactive || isVariantInactive
                ? 'Ngừng bán'
                : effectiveAvailableQty <= 0
                ? 'Hết hàng'
                : `Còn ${effectiveAvailableQty} sp`}
            </span>
            <div className="hidden sm:block text-right">
              <PriceDisplay
                salePrice={selectedVariant.salePrice || selectedVariant.listPrice || 0}
                size="md"
              />
            </div>
            <button
              type="button"
              disabled={isActionDisabled || isAddingToCart}
              onClick={handleAddToCart}
              aria-label={isAddingToCart ? 'Đã thêm vào giỏ hàng' : 'Thêm vào giỏ hàng'}
              className="btn-secondary px-3.5 sm:px-4 py-2 text-xs font-bold rounded-full disabled:opacity-40 flex items-center gap-1.5"
            >
              {isAddingToCart ? <Check size={14} className="text-success stroke-[3]" /> : <ShoppingBag size={14} />}
              <span className="hidden sm:inline">{isAddingToCart ? 'Đã thêm' : 'Thêm vào giỏ'}</span>
            </button>
            <button
              type="button"
              disabled={isActionDisabled}
              onClick={() => handleDirectBuy('COD')}
              className="btn-buy px-4 sm:px-5 py-2 text-xs font-bold rounded-full shadow-xs disabled:opacity-40"
            >
              Mua ngay
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
