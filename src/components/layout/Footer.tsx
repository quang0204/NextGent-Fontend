import React from 'react';
import { useNavigate } from 'react-router-dom';

interface FooterLinkItem {
  label: string;
  to?: string;
  href?: string;
}

interface FooterColumnGroup {
  title: string;
  links: FooterLinkItem[];
}

const FOOTER_COLUMNS: FooterColumnGroup[] = [
  {
    title: 'Khám phá',
    links: [
      { label: 'Tất cả sản phẩm', to: '/products' },
      { label: 'So sánh cấu hình', to: '/compare' },
      { label: 'Danh sách yêu thích', to: '/wishlist' },
      { label: 'Giỏ hàng của tôi', to: '/cart' },
    ],
  },
  {
    title: 'Chính sách',
    links: [
      { label: 'Bảo hành chính hãng', to: '/chinh-sach-bao-hanh' },
      { label: 'Đổi trả 1-1 trong 7 ngày', to: '/chinh-sach-doi-tra' },
      { label: 'Giao nhận & COD / QR', to: '/chinh-sach-giao-nhan' },
      { label: 'Tra cứu đơn & vận đơn', to: '/orders' },
    ],
  },
  {
    title: 'Hỗ trợ',
    links: [
      { label: 'Câu hỏi thường gặp', to: '/faq' },
      { label: 'Tổng đài: 1800 6018', href: 'tel:18006018' },
      { label: 'Email: hou.edu.vn', href: 'mailto:hou.edu.vn' },
      { label: 'Kho Hà Nội & TP.HCM' },
    ],
  },
  {
    title: 'Khóa luận CNTT',
    links: [
      { label: 'ĐH Mở Hà Nội (HOU)' },
      { label: 'Khoa CNTT • 2022–2026' },
      { label: 'Mã: KLVLVHHK1262704' },
      { label: 'Hội đồng chấm 2026' },
    ],
  },
];

const LEGAL_LINKS: FooterLinkItem[] = [
  { label: 'Bảo mật', to: '/chinh-sach-bao-mat' },
  { label: 'Điều khoản', to: '/dieu-khoan' },
  { label: 'Hỗ trợ CSKH', to: '/faq' },
];

const PARTNER_ITEMS: FooterLinkItem[] = [
  { label: '1800 6018', href: 'tel:18006018' },
  { label: 'Giao nhanh 2H' },
  { label: 'Viettel Post' },
  { label: 'GHTK' },
];

const FOOTER_HOVER_CSS = `
.ng-footer-link {
  position: relative;
  display: inline-block;
  padding: 2px 0;
  transition: color 0.2s ease;
}
.ng-footer-squiggle {
  position: absolute;
  left: -2px;
  right: -2px;
  bottom: -3px;
  width: calc(100% + 4px);
  height: 7px;
  pointer-events: none;
  overflow: visible;
}
.ng-footer-squiggle path {
  fill: none;
  stroke: #0064e0;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}
.dark .ng-footer-squiggle path {
  stroke: #3b82f6;
}
.ng-footer-link:hover .ng-footer-squiggle path,
.ng-footer-link:focus-visible .ng-footer-squiggle path {
  stroke-dashoffset: 0;
}
@keyframes ng-footer-up {
  0%, 100% { transform: none; }
  50% { transform: translateY(-3px); }
}
.ng-footer-totop:hover {
  transform: translateY(-2px);
}
.ng-footer-totop:hover svg {
  animation: ng-footer-up 0.6s ease-in-out infinite;
}
`;

export const Footer: React.FC = () => {
  const navigate = useNavigate();

  const handleSpaNavigate = (to: string) => {
    navigate(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const squiggle = (
    <svg
      className="ng-footer-squiggle"
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path pathLength={1} d="M1 5 C10 1 16 7 25 4 S40 1 50 4 S66 7 75 4 S90 1 99 4" />
    </svg>
  );

  const renderLink = (item: FooterLinkItem, extraClass = '') => {
    const baseClass = `ng-footer-link whitespace-nowrap text-[13px] font-medium text-steel hover:text-ink-deep ${extraClass}`;
    if (item.to) {
      return (
        <a
          href={item.to}
          onClick={(e) => {
            e.preventDefault();
            handleSpaNavigate(item.to!);
          }}
          className={baseClass}
        >
          <span>{item.label}</span>
          {squiggle}
        </a>
      );
    }
    if (item.href) {
      return (
        <a href={item.href} className={baseClass}>
          <span>{item.label}</span>
          {squiggle}
        </a>
      );
    }
    return (
      <span className={`inline-block whitespace-nowrap text-[13px] font-medium text-steel ${extraClass}`}>
        {item.label}
      </span>
    );
  };

  return (
    <footer className="w-full mt-16 border-t border-hairline-soft bg-canvas text-ink font-sans">
      <style>{FOOTER_HOVER_CSS}</style>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6">
        {/* Top Row: Brand + 4 Columns */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8 lg:gap-10 pb-8">
          {/* Brand & Blurb */}
          <div className="max-w-xs shrink-0 space-y-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleSpaNavigate('/');
              }}
              className="inline-flex items-center gap-2.5 group"
            >
              <span className="w-10 h-10 rounded-full border-2 border-ink-deep bg-canvas flex items-center justify-center overflow-hidden transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">
                <img src="/logo.png" alt="NextGen" className="w-6 h-6 object-contain" />
              </span>
              <span className="text-lg font-bold tracking-tight text-ink-deep">NextGen</span>
            </a>
            <p className="text-[13px] leading-relaxed text-steel font-normal">
              Hệ thống bán lẻ thiết bị di động chính hãng — giữ chỗ kho thời gian thực, thanh toán COD & QR, giao nhanh 2H toàn quốc.
            </p>
          </div>

          {/* 4 Columns — each item forced on 1 single line */}
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 xl:gap-x-10 gap-y-6"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} className="min-w-0">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-deep mb-3 whitespace-nowrap">
                  {col.title}
                </h3>
                <ul className="space-y-2">
                  {col.links.map((item) => (
                    <li key={item.label} className="leading-snug">
                      {renderLink(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Bar — single line on desktop */}
        <div className="pt-5 border-t border-dashed border-hairline-soft flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 text-xs">
          <p className="text-steel whitespace-nowrap">
            © 2026 NextGen. Nền tảng bán lẻ thiết bị di động chính hãng.
          </p>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-5 gap-y-2">
            <ul className="flex items-center gap-4">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>{renderLink(item, 'text-xs')}</li>
              ))}
            </ul>

            <span className="hidden lg:inline-block h-3.5 w-px bg-hairline-soft" aria-hidden="true" />

            <ul className="flex items-center gap-4">
              {PARTNER_ITEMS.map((item) => (
                <li key={item.label}>
                  {renderLink(item, 'text-xs font-semibold text-ink-deep')}
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="ng-footer-totop inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-ink-deep px-3 py-1.5 rounded-full border border-ink-deep/80 hover:border-primary hover:text-primary transition-all duration-200 cursor-pointer"
            >
              <span>Lên đầu trang</span>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20 C11 14 12.5 9 12 4 M6 10 C8 8 10 6 12 4 C14 6 16 8 18.5 9.5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
