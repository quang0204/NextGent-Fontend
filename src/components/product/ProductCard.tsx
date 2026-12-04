import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../../types/product';
import { PriceDisplay, formatVND } from '../common/PriceDisplay';
import { RatingStars } from '../common/RatingStars';
import { Heart, Gift, ShieldCheck, Zap } from 'lucide-react';
import { useWishlistStore } from '../../stores/wishlistStore';
import { useToastStore } from '../../stores/toastStore';
import { useNoelStore } from '../../stores/noelStore';
import { NoelPineTreeSvg } from '../common/NoelOverlay';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(({ product, compact = false }) => {
  const defaultVariant = product.variants[0];

  const { minPrice, maxPrice, isMultiPrice, ramOptions, romOptions, displaySpec, chipSpec, secondaryImage } =
    useMemo(() => {
      const prices = product.variants
        .map((v) => (v.salePrice > 0 ? v.salePrice : v.listPrice || 0))
        .filter((p) => p > 0);
      const min = prices.length > 0 ? Math.min(...prices) : defaultVariant?.salePrice || 0;
      const max = prices.length > 0 ? Math.max(...prices) : defaultVariant?.salePrice || 0;
      const rams = Array.from(
        new Set(product.variants.map((v) => v.ramGb).filter((r): r is number => typeof r === 'number' && r > 0))
      ).sort((a, b) => a - b);
      const roms = Array.from(
        new Set(product.variants.map((v) => v.romGb).filter((r): r is number => typeof r === 'number' && r > 0))
      ).sort((a, b) => a - b);

      const screen = product.specGroups?.find((g) => g.groupName.toLowerCase().includes('màn'))?.items[0]?.value || '';
      const chip =
        product.specGroups
          ?.find(
            (g) =>
              g.groupName.toLowerCase().includes('cpu') ||
              g.groupName.toLowerCase().includes('cấu hình') ||
              g.groupName.toLowerCase().includes('vi xử lý')
          )
          ?.items.find((i) => i.name.toLowerCase().includes('chip') || i.name.toLowerCase().includes('vi xử lý'))
          ?.value || '';

      const primaryImg = product.thumbnail || defaultVariant?.imageUrl || '';
      const altImg = product.gallery?.find((img) => img && img !== primaryImg) || '';

      return {
        minPrice: min,
        maxPrice: max,
        isMultiPrice: min > 0 && max > min,
        ramOptions: rams,
        romOptions: roms,
        displaySpec: screen,
        chipSpec: chip,
        secondaryImage: altImg,
      };
    }, [product.variants, product.specGroups, product.thumbnail, product.gallery, defaultVariant]);

  const salePrice = defaultVariant?.salePrice || minPrice || 0;
  const listPrice = defaultVariant?.listPrice || 0;
  const primaryDisplayImage = product.thumbnail || defaultVariant?.imageUrl;

  const isFavorited = useWishlistStore((s) => s.productIds.includes(product.productId));
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);
  const showToast = useToastStore((s) => s.showToast);
  const isNoel = useNoelStore((s) => s.isNoel);

  const isInactive =
    product.status === 'INACTIVE' || product.status === 'DISCONTINUED' || (product as any).isActive === false;

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token) {
      toggleWishlist(product.productId);
      return;
    }
    const nextIsFavorited = toggleWishlist(product.productId);
    if (nextIsFavorited !== isFavorited) {
      showToast(
        nextIsFavorited
          ? `Đã lưu "${product.name}" vào danh sách yêu thích!`
          : `Đã bỏ "${product.name}" khỏi danh sách yêu thích`,
        'info'
      );
    }
  };

  return (
    <div
      className={`group ng-card-lift bg-canvas text-ink border border-hairline-soft rounded-2xl flex flex-col justify-between relative h-full w-full shadow-xs hover:shadow-summary ${
        isNoel ? 'hover:border-rose-500/45' : 'hover:border-primary/40'
      } ${
        compact ? 'p-2.5 sm:p-3' : 'p-3.5 sm:p-4'
      } ${isInactive ? 'opacity-90' : ''}`}
    >
      {/* Top Badges & Favorite */}
      <div className={`flex items-center justify-between gap-1 mb-1 z-10 ${compact ? 'min-h-[22px]' : 'min-h-[26px]'}`}>
        <div className="flex flex-wrap gap-1">
          {isInactive ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
              Ngừng kinh doanh
            </span>
          ) : (
            <>
              {product.isFlashSale && (
                <span
                  className={`ng-sheen-cta text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                    isNoel
                      ? 'bg-rose-700 text-white border border-rose-800/30'
                      : 'bg-amber-400 text-[#0b0f19]'
                  }`}
                >
                  <Zap
                    size={10}
                    className={isNoel ? 'fill-amber-300 text-amber-300' : 'fill-[#0b0f19] text-[#0b0f19]'}
                  />
                  <span>Flash Sale</span>
                </span>
              )}
              {product.isInstallment0 && !compact && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    isNoel
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
                      : 'bg-surface-soft text-ink border-hairline-soft'
                  }`}
                >
                  Trả góp 0%
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            aria-label={isFavorited ? `Bỏ yêu thích ${product.name}` : `Yêu thích ${product.name}`}
            aria-pressed={isFavorited}
            onClick={handleFavoriteClick}
            className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} rounded-full flex items-center justify-center transition-colors ${
              isFavorited
                ? 'text-critical bg-critical/10 border border-critical'
                : 'text-steel hover:text-critical hover:bg-surface-soft border border-hairline-soft'
            }`}
          >
            <Heart
              key={isFavorited ? 'fav' : 'unfav'}
              size={compact ? 11 : 13}
              className={isFavorited ? 'fill-critical ng-heart-pop' : ''}
            />
          </button>
        </div>
      </div>

      {/* Product Image with Dual-Angle Hover Crossfade */}
      <Link
        to={`/product/${product.productId}`}
        viewTransition
        className={`block relative overflow-hidden flex items-center justify-center w-full rounded-xl p-2 ${
          isNoel
            ? 'bg-sky-50/55 dark:bg-slate-800/50 border border-sky-200/50 dark:border-slate-700/60'
            : 'bg-surface-soft'
        } ${
          compact ? 'my-0.5 h-28 sm:h-32' : 'my-1 h-36 sm:h-40'
        }`}
      >
        {isNoel && (
          <>
            <NoelPineTreeSvg
              className={`absolute bottom-0.5 left-1.5 pointer-events-none z-[1] opacity-90 ${
                compact ? 'w-5 h-6' : 'w-6 h-8'
              }`}
            />
            <NoelPineTreeSvg
              className={`absolute bottom-0.5 right-1.5 pointer-events-none z-[1] opacity-90 ${
                compact ? 'w-5 h-6' : 'w-6 h-8'
              }`}
            />
          </>
        )}
        <img
          src={primaryDisplayImage || '/favicon.svg'}
          alt={product.name}
          width={160}
          height={160}
          loading="lazy"
          decoding="async"
          className={`relative z-[2] max-h-full max-w-full object-contain transition-all duration-300 ${
            secondaryImage ? 'group-hover:opacity-0 group-hover:scale-105' : 'group-hover:scale-105'
          }`}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.onerror = null;
            target.src = '/favicon.svg';
          }}
        />
        {secondaryImage && (
          <img
            src={secondaryImage}
            alt={`${product.name} góc nhìn khác`}
            loading="lazy"
            decoding="async"
            className="absolute inset-2 m-auto max-h-[calc(100%-16px)] max-w-[calc(100%-16px)] object-contain opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        )}
      </Link>

      {/* Content Area */}
      <div className={`flex flex-col flex-1 justify-between ${compact ? 'pt-1 space-y-1' : 'pt-1.5 space-y-1.5'}`}>
        <div>
          {/* Static RAM / Category Badge */}
          <div className={`flex items-center gap-1 overflow-x-auto no-scrollbar text-[10px] ${compact ? 'mb-1 min-h-[20px]' : 'mb-1.5 min-h-[22px]'}`}>
            {ramOptions.length > 0 ? (
              ramOptions.map((ram) => (
                <span
                  key={ram}
                  className="px-2 py-0.5 rounded-full font-semibold border border-hairline-soft text-steel bg-surface-soft/70 flex-shrink-0"
                >
                  {ram}GB RAM
                </span>
              ))
            ) : (
              <span className="text-[10px] font-semibold text-steel/80 bg-surface-soft/60 px-2 py-0.5 rounded-full border border-hairline-soft/40 truncate">
                {product.categoryName?.trim()
                  ? `${product.categoryName.trim()} chính hãng`
                  : 'Sản phẩm chính hãng'}
              </span>
            )}
          </div>

          {/* Product Title */}
          <Link to={`/product/${product.productId}`} className="block">
            <h3
              className={`font-bold text-ink-deep line-clamp-2 leading-snug hover:text-primary transition-colors ${
                compact ? 'text-xs h-8' : 'text-xs sm:text-sm h-9'
              }`}
            >
              {product.name}
            </h3>
          </Link>

          {/* Key Specs tags (ROM + Display + Chip) */}
          <div className={`flex flex-wrap gap-1 mt-1 text-[10px] text-steel items-center ${compact ? 'min-h-[18px]' : 'min-h-[20px]'}`}>
            {romOptions.length > 0 && (
              <span className="bg-surface-soft border border-hairline-soft px-1.5 py-0.5 rounded font-medium">
                {romOptions.map((r) => (r >= 1024 ? '1TB' : `${r}GB`)).join(' / ')}
              </span>
            )}
            {displaySpec && (
              <span className="bg-surface-soft border border-hairline-soft px-1.5 py-0.5 rounded">
                {displaySpec.split('-')[0].trim()}
              </span>
            )}
            {!compact && chipSpec && (
              <span className="bg-surface-soft border border-hairline-soft px-1.5 py-0.5 rounded truncate max-w-[120px]">
                {chipSpec}
              </span>
            )}
          </div>
        </div>

        {/* Pricing & Gift */}
        <div className={compact ? 'pt-0.5' : 'pt-1'}>
          <div className={`${compact ? 'min-h-[28px]' : 'min-h-[36px]'} flex flex-col justify-center`}>
            {isMultiPrice ? (
              <div className="space-y-0.5">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[10px] font-semibold text-steel">Từ</span>
                  <span className={`${compact ? 'text-sm' : 'text-sm sm:text-base'} font-bold text-ink-deep tabular-nums`}>
                    {formatVND(minPrice)}
                  </span>
                  {listPrice > minPrice && (
                    <span className="text-[11px] text-steel line-through tabular-nums">
                      {formatVND(listPrice)}
                    </span>
                  )}
                </div>
                {!compact && <div className="text-[10px] text-steel">(Đến {formatVND(maxPrice)})</div>}
              </div>
            ) : (
              <PriceDisplay salePrice={salePrice} listPrice={listPrice > salePrice ? listPrice : undefined} size="sm" />
            )}
          </div>

          {/* Gift promotion preview */}
          {!compact && (
            <div className="min-h-[28px] mt-1.5 flex items-center">
              {product.giftDescription ? (
                <div className="w-full text-[11px] text-ink bg-surface-soft border border-hairline-soft rounded-md p-1.5 line-clamp-1 flex items-center gap-1.5">
                  <Gift size={12} className="text-primary flex-shrink-0" />
                  <span className="truncate">{product.giftDescription}</span>
                </div>
              ) : (
                <div className="w-full text-[11px] text-steel bg-surface-soft/40 border border-hairline-soft/40 rounded-md p-1.5 line-clamp-1 flex items-center gap-1.5">
                  <ShieldCheck size={12} className="text-primary flex-shrink-0" />
                  <span className="truncate text-charcoal/80">Bảo hành chính hãng, đầy đủ hóa đơn</span>
                </div>
              )}
            </div>
          )}

          {/* Rating & Sold count */}
          {((product.reviewCount ?? 0) > 0 || (product.rating ?? 0) > 0 || typeof product.soldCount === 'number') && (
            <div
              className={`flex items-center justify-between text-[11px] border-t border-hairline-soft/60 ${
                compact ? 'mt-1 pt-1 min-h-[20px]' : 'mt-2 pt-1.5 min-h-[24px]'
              }`}
            >
              <RatingStars
                rating={product.rating}
                reviewCount={product.reviewCount}
                hideCount={compact}
                compact={compact}
                size={compact ? 10 : 11}
              />
              {typeof product.soldCount === 'number' && (
                <span className="text-steel font-mono text-[10px]">Đã bán {product.soldCount}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
ProductCard.displayName = 'ProductCard';
