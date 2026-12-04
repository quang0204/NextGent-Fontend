import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, User, Heart, Scale, ChevronDown, Sparkles, LogOut, X } from 'lucide-react';
import { useCartStore } from '../../stores/cartStore';
import { useWishlistStore } from '../../stores/wishlistStore';
import { useCompareStore } from '../../stores/compareStore';
import { useAuthStore } from '../../stores/authStore';
import { useToastStore } from '../../stores/toastStore';
import { productService } from '../../services/productService';
import { Product } from '../../types/product';
import { formatVND } from '../common/PriceDisplay';
import { NotificationBell } from '../common/NotificationBell';
import { ThemeToggle } from '../common/ThemeToggle';
import { NoelToggle } from '../common/NoelToggle';
import { AccessibleModal } from '../common/AccessibleModal';
import { CategoryMegaMenu } from './CategoryMegaMenu';
import { BrandLogo } from '../common/BrandLogo';
import { getRoleLabel } from '../../utils/vietnameseLabels';
import { useNoelStore } from '../../stores/noelStore';

const HEADER_BULB_COLORS = ['#FBBF24', '#E11D48', '#10B981', '#F59E0B'] as const;
const HEADER_BULB_POSITIONS = Array.from({ length: 20 }, (_, idx) => 30 + idx * 60);

export const Header: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchingSuggest, setIsSearchingSuggest] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const searchContainerRef = useRef<HTMLFormElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    setSearchTerm(qParam);
    setShowSuggestions(false);
  }, [location.pathname, location.search, searchParams]);

  // Đóng dropdown gợi ý khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Tìm kiếm gợi ý sản phẩm theo thời gian thực khi gõ (debounce 180ms)
  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) {
      setSuggestions([]);
      setTotalMatched(0);
      setIsSearchingSuggest(false);
      return;
    }

    let cancelled = false;
    setIsSearchingSuggest(true);
    const timer = setTimeout(async () => {
      try {
        const res = await productService.getSearchSuggestions(q, 5);
        if (!cancelled) {
          setSuggestions(res.items);
          setTotalMatched(res.total);
        }
      } finally {
        if (!cancelled) setIsSearchingSuggest(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const totalCartCount = useCartStore((state) => state.getTotalCount());
  const prevCartCountRef = useRef(totalCartCount);
  const [cartPop, setCartPop] = useState(false);

  useEffect(() => {
    if (totalCartCount > prevCartCountRef.current) {
      setCartPop(true);
      const t = window.setTimeout(() => setCartPop(false), 420);
      prevCartCountRef.current = totalCartCount;
      return () => window.clearTimeout(t);
    }
    prevCartCountRef.current = totalCartCount;
  }, [totalCartCount]);
  const wishlistCount = useWishlistStore((state) => state.getCount());
  const compareCount = useCompareStore((state) => state.productIds.length);
  const { user, isAuthenticated, logout } = useAuthStore();
  const { showToast } = useToastStore();
  const isNoel = useNoelStore((s) => s.isNoel);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const trimmed = searchTerm.trim();
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    } else if (location.pathname === '/products' && searchParams.has('q')) {
      navigate('/products');
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setSuggestions([]);
    setTotalMatched(0);
    setShowSuggestions(false);
    if (location.pathname === '/products' && searchParams.has('q')) {
      navigate('/products');
    }
  };

  return (
    <header className="bg-canvas border-b border-hairline-soft sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        
        {/* Biểu trưng thương hiệu */}
        <Link to="/" className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0 group">
          <BrandLogo />
        </Link>

        {/* Mega Menu Danh mục sản phẩm (CellphoneS style) */}
        <CategoryMegaMenu />

        {/* Search Bar - Modern Rounded Capsule kèm Dropdown Sản phẩm đề xuất */}
        <form ref={searchContainerRef} onSubmit={handleSearch} className="flex-1 max-w-xl relative">
          <input
            type="text"
            value={searchTerm}
            onFocus={() => {
              if (searchTerm.trim()) setShowSuggestions(true);
            }}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setShowSuggestions(Boolean(e.target.value.trim()));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setShowSuggestions(false);
            }}
            placeholder="Bạn muốn mua gì hôm nay?"
            className="w-full h-10 pl-10 pr-20 sm:pr-32 bg-surface-soft hover:bg-hairline-soft/30 focus:bg-canvas text-sm text-ink placeholder:text-steel rounded-full border border-hairline-soft focus:border-fb-blue focus:outline-none transition-all"
          />
          <Search size={16} className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-steel" />
          {searchTerm && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Xóa tìm kiếm"
              title="Xóa tìm kiếm"
              className="absolute right-10 sm:right-24 top-1/2 -translate-y-1/2 p-2 text-steel hover:text-ink rounded-full hover:bg-hairline-soft/50 transition-colors"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            title="Tìm kiếm sản phẩm"
            className="absolute right-1 top-1/2 -translate-y-1/2 bg-ink-button hover:bg-charcoal text-on-ink-button text-xs font-bold px-2.5 sm:px-3.5 py-1.5 rounded-full transition-colors flex items-center justify-center gap-1"
          >
            <Search size={13} className="sm:hidden" />
            <span className="hidden sm:inline">Tìm kiếm</span>
          </button>

          {/* Dropdown Gợi ý sản phẩm ("Sản phẩm đề xuất") */}
          {showSuggestions && searchTerm.trim() && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-canvas border border-hairline-soft rounded-2xl shadow-summary p-4 z-50 animate-in fade-in duration-150">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-ink-deep">Sản phẩm đề xuất</h4>
                {totalMatched > 0 && (
                  <span className="text-[11px] font-medium text-steel">
                    Tìm thấy {totalMatched} sản phẩm
                  </span>
                )}
              </div>

              {isSearchingSuggest && suggestions.length === 0 ? (
                <div className="py-6 text-center text-xs text-steel">
                  Đang tìm sản phẩm phù hợp...
                </div>
              ) : suggestions.length === 0 ? (
                <div className="py-5 text-center text-xs text-steel">
                  Không tìm thấy sản phẩm nào khớp với <strong className="text-ink-deep">"{searchTerm.trim()}"</strong>
                </div>
              ) : (
                <div className="divide-y divide-hairline-soft max-h-[380px] overflow-y-auto no-scrollbar">
                  {suggestions.map((prod) => {
                    const firstVar = prod.variants?.[0];
                    const salePrice = firstVar?.salePrice || 0;
                    const listPrice = firstVar?.listPrice || salePrice;
                    const specSummary = [
                      firstVar?.ramGb ? `${firstVar.ramGb}GB` : null,
                      firstVar?.romGb ? (firstVar.romGb >= 1024 ? '1TB' : `${firstVar.romGb}GB`) : null,
                      firstVar?.color && firstVar.color !== 'Mặc định' ? firstVar.color : null,
                    ]
                      .filter(Boolean)
                      .join(' / ');

                    return (
                      <Link
                        key={prod.productId}
                        to={`/product/${prod.productId}`}
                        onClick={() => setShowSuggestions(false)}
                        className="flex items-start gap-3.5 py-2.5 px-2 -mx-2 rounded-xl hover:bg-surface-soft transition-colors group"
                      >
                        <img
                          src={prod.thumbnail || firstVar?.imageUrl || '/favicon.svg'}
                          alt={prod.name}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = '/favicon.svg';
                          }}
                          className="w-14 h-14 rounded-lg object-contain bg-canvas border border-hairline-soft p-1 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs sm:text-sm font-medium text-charcoal group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                            {prod.name}
                            {specSummary ? ` (${specSummary})` : ''}
                          </div>
                          <div className="mt-1 flex flex-col">
                            <span className="text-sm font-bold text-critical leading-tight">
                              {formatVND(salePrice)}
                            </span>
                            {listPrice > 0 && (
                              <span className="text-xs text-steel line-through leading-tight mt-0.5">
                                {formatVND(listPrice)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

              {suggestions.length > 0 && (
                <button
                  type="submit"
                  className="mt-3 pt-2.5 border-t border-hairline-soft w-full text-center text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  Xem tất cả {totalMatched} kết quả cho "{searchTerm.trim()}" &rarr;
                </button>
              )}
            </div>
          )}
        </form>

        {/* Action icons */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          
          {/* So sánh cấu hình (Hiển thị đầy đủ cả Mobile & Desktop) */}
          <Link
            to="/compare"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-canvas border border-hairline-soft text-ink flex items-center justify-center hover:bg-surface-soft active:bg-hairline-soft transition-colors relative flex-shrink-0"
            title="So sánh cấu hình sản phẩm"
            aria-label={compareCount > 0 ? `So sánh cấu hình sản phẩm (${compareCount})` : 'So sánh cấu hình sản phẩm'}
          >
            <Scale size={16} className="sm:w-[18px] sm:h-[18px]" />
            {compareCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-primary text-on-primary text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {compareCount}
              </span>
            )}
          </Link>

          {/* Danh sách yêu thích (Hiển thị đầy đủ cả Mobile & Desktop) */}
          <Link
            to="/wishlist"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-canvas border border-hairline-soft text-ink flex items-center justify-center hover:bg-surface-soft active:bg-hairline-soft transition-colors relative flex-shrink-0"
            title="Danh sách sản phẩm yêu thích"
            aria-label={wishlistCount > 0 ? `Danh sách sản phẩm yêu thích (${wishlistCount})` : 'Danh sách sản phẩm yêu thích'}
          >
            <Heart size={16} className="sm:w-[18px] sm:h-[18px]" />
            {wishlistCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-critical text-on-primary text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Nút chuyển đổi Giao diện Giáng Sinh & Tối / Sáng */}
          <NoelToggle />
          <ThemeToggle />

          {/* Thông báo (Bảng Notifications - hiện trên màn hình tablet/desktop, mobile xem trong Account) */}
          <div className="hidden md:flex items-center">
            <NotificationBell />
          </div>

          {/* User Account Popover (hiện trên màn hình tablet/desktop, mobile dùng thanh MobileBottomNav) */}
          <div
            ref={accountMenuRef}
            className="relative group hidden md:block"
            onMouseEnter={() => setIsAccountMenuOpen(true)}
            onMouseLeave={() => setIsAccountMenuOpen(false)}
            onFocus={() => setIsAccountMenuOpen(true)}
            onBlur={(e) => {
              if (!accountMenuRef.current?.contains(e.relatedTarget as Node)) {
                setIsAccountMenuOpen(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsAccountMenuOpen(false);
                accountTriggerRef.current?.blur();
              }
            }}
          >
            <Link
              ref={accountTriggerRef}
              to={isAuthenticated? "/account": "/auth"}
              aria-haspopup="menu"
              aria-expanded={isAccountMenuOpen}
              className="flex items-center gap-2 text-xs font-bold text-ink hover:text-ink-deep px-3 py-1.5 rounded-full border border-hairline-soft hover:bg-surface-soft transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-surface-soft flex items-center justify-center text-ink font-bold text-xs">
                {isAuthenticated && user? user.fullName.charAt(0): <User size={14} className="text-steel" />}
              </div>
              <span className="hidden sm:inline">
                {isAuthenticated && user? user.fullName.split(' ').slice(-1)[0]: 'Tài khoản'}
              </span>
              <ChevronDown size={12} className="text-steel hidden sm:block" />
            </Link>

            {/* Account Quick Popover Menu */}
            <div
              role="menu"
              aria-label="Menu tài khoản"
              className={`absolute right-0 top-full pt-2 z-50 min-w-[220px] animate-in fade-in duration-150 ${
                isAccountMenuOpen ? 'block' : 'hidden group-hover:block group-focus-within:block'
              }`}
            >
              <div className="bg-canvas border border-hairline-soft rounded-xl shadow-summary p-2 text-xs space-y-1">
                {isAuthenticated && user? (
                  <>
                    <div className="px-3 py-2 border-b border-hairline-soft mb-1">
                      <div className="font-bold text-ink-deep line-clamp-1">{user.fullName}</div>
                      <div className="text-[11px] text-steel font-mono mt-0.5">{user.phone}</div>
                      <div className="mt-1.5 inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-surface-soft text-ink border border-hairline-soft">
                        {getRoleLabel(user.role)}
                      </div>
                    </div>
                    <Link
                      to="/account?tab=profile"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Thông tin & Sổ địa chỉ
                    </Link>
                    <Link
                      to="/orders"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Đơn hàng của tôi
                    </Link>
                    <Link
                      to="/notifications"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Thông báo của bạn
                    </Link>
                    <Link
                      to="/account?tab=support"
                      className="block px-3 py-2 rounded-lg text-ink hover:bg-surface-soft hover:text-ink-deep font-semibold transition"
                    >
                      Lịch sử hỗ trợ
                    </Link>
                    {(user.role === 'STAFF' || user.role === 'ADMIN') && (
                      <Link
                        to="/admin"
                        className="block px-3 py-2 rounded-lg text-primary hover:bg-surface-soft font-bold transition border-t border-hairline-soft pt-2"
                      >
                        Vào Cổng Quản trị &rarr;
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLogoutModal(true)}
                      className="w-full text-left px-3 py-2 rounded-lg text-critical hover:bg-critical/10 font-bold transition flex items-center gap-2 border-t border-hairline-soft pt-2 mt-1 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Đăng xuất</span>
                    </button>
                  </>
                ): (
                  <div className="p-3 space-y-2">
                    <div className="text-steel text-xs leading-snug">
                      Đăng nhập để theo dõi đơn hàng và lưu ưu đãi mua sắm.
                    </div>
                    <Link
                      to="/auth?mode=login"
                      className="block w-full py-2.5 text-center bg-ink-button hover:bg-charcoal text-on-ink-button font-bold rounded-full text-xs transition"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      to="/auth?mode=register"
                      className="block w-full py-2.5 text-center bg-surface-soft hover:bg-hairline-soft text-ink font-bold rounded-full text-xs transition"
                    >
                      Đăng ký thành viên
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cart Pill Button (Hiện trên tablet/desktop, mobile dùng thanh MobileBottomNav) */}
          <Link
            to="/cart"
            data-cart-target="true"
            aria-label={totalCartCount > 0 ? `Giỏ hàng (${totalCartCount} sản phẩm)` : 'Giỏ hàng'}
            className="hidden md:flex items-center gap-2 bg-primary hover:bg-primary-deep active:bg-primary-deep text-on-primary px-4 py-2 rounded-full transition-colors flex-shrink-0"
          >
            <div className="relative">
              <ShoppingBag size={17} />
              {totalCartCount > 0 && (
                <span
                  className={`ng-cart-badge absolute -top-2 -right-2 bg-warning text-slate-950 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center transition-transform duration-300 ease-out ${
                    cartPop ? 'ng-cart-bump ring-2 ring-warning/50' : 'scale-100'
                  }`}
                >
                  {totalCartCount}
                </span>
              )}
            </div>
            <span className="text-xs font-bold hidden lg:inline">Giỏ hàng</span>
          </Link>

        </div>

      </div>

      {/* Hộp thoại xác nhận đăng xuất */}
      <AccessibleModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        labelledBy="logout-modal-title"
        className="max-w-sm w-full bg-canvas border border-hairline-soft rounded-xl p-6 shadow-elevated space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-hairline-soft">
          <h4 id="logout-modal-title" className="font-bold text-ink-deep text-sm flex items-center gap-2">
            <LogOut size={16} className="text-critical" />
            <span>Xác nhận đăng xuất</span>
          </h4>
          <button
            type="button"
            onClick={() => setShowLogoutModal(false)}
            aria-label="Đóng hộp thoại xác nhận đăng xuất"
            className="p-1 text-steel hover:text-ink rounded-lg hover:bg-surface-soft transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-charcoal text-xs leading-relaxed">
          Bạn có chắc chắn muốn đăng xuất khỏi tài khoản không?
        </p>

        <div className="flex gap-2.5 justify-end pt-2 border-t border-hairline-soft">
          <button
            type="button"
            onClick={() => setShowLogoutModal(false)}
            className="btn-ghost px-4 py-2 text-xs font-bold rounded-full"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLogoutModal(false);
              logout();
              showToast('Đã đăng xuất tài khoản thành công', 'info');
              navigate('/');
            }}
            className="bg-critical hover:bg-critical-strong text-canvas px-5 py-2 text-xs font-bold rounded-full shadow-xs transition-colors"
          >
            Đăng xuất
          </button>
        </div>
      </AccessibleModal>

      {isNoel && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-0 right-0 -bottom-[11px] h-[12px] overflow-hidden z-10"
        >
          <svg
            viewBox="0 0 1200 12"
            preserveAspectRatio="xMidYMin slice"
            className="w-full h-[12px] block"
          >
            <path
              d="M0 1 Q30 6 60 1 T120 1 T180 1 T240 1 T300 1 T360 1 T420 1 T480 1 T540 1 T600 1 T660 1 T720 1 T780 1 T840 1 T900 1 T960 1 T1020 1 T1080 1 T1140 1 T1200 1"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
              className="text-steel/40"
            />
            {HEADER_BULB_POSITIONS.map((x, idx) => {
              const color = HEADER_BULB_COLORS[idx % HEADER_BULB_COLORS.length];
              return (
                <g
                  key={x}
                  className="ng-header-bulb"
                  style={{ animationDelay: `${(idx % 4) * 0.75}s` }}
                >
                  <rect x={x - 1.4} y={3} width={2.8} height={2} rx={0.5} fill="#475569" />
                  <circle cx={x} cy={7.2} r={4.2} fill={color} opacity={0.18} />
                  <circle cx={x} cy={7.2} r={2.3} fill={color} />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </header>
  );
};
