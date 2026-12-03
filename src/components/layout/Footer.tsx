import React from 'react';
import { useNavigate } from 'react-router-dom';
import DoodleCrewFooter, {
  CrewMember,
  FooterAction,
  FooterColumn,
  FooterLink,
} from '../ui/doodle-crew-footer';
import { useThemeStore } from '../../stores/themeStore';

// 7 chữ cái của "NEXTGEN" (index 0..6)
const NEXTGEN_CREW: CrewMember[] = [
  { kind: 'yeti', letter: 0, seat: 'front', offset: -0.3, name: 'Bruno', says: 'Săn flash sale chưa bạn ơi?' },
  { kind: 'bird', letter: 1, seat: 'top', offset: 0.02, name: 'Pip', says: 'Giao hỏa tốc 2H nội thành!' },
  { kind: 'mushroom', letter: 2, seat: 'front', offset: 0.1, scale: 0.95, name: 'Morel', says: 'Đổi trả 1-1 trong 7 ngày nhé.' },
  { kind: 'kid', letter: 3, seat: 'top', offset: -0.04, name: 'Juno', says: 'Hàng chính hãng 100% tại NextGen!' },
  { kind: 'ghost', letter: 5, seat: 'behind', offset: 0, name: 'Boo', says: 'Ú òa! Có voucher giảm giá kìa.' },
  { kind: 'cat', letter: 6, seat: 'front', offset: 0.38, flip: true, name: 'Patch', says: 'Meow~ Thêm vào giỏ ngay đi!' },
];

export const Footer: React.FC = () => {
  const navigate = useNavigate();
  const theme = useThemeStore((s) => s.theme);

  const spaLink = (label: string, to: string): FooterLink => ({
    label,
    href: to,
    onClick: (e) => {
      e.preventDefault();
      navigate(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  const columns: FooterColumn[] = [
    {
      title: 'Khám phá',
      links: [
        spaLink('Tất cả sản phẩm', '/products'),
        spaLink('So sánh cấu hình', '/compare'),
        spaLink('Danh sách yêu thích', '/wishlist'),
        spaLink('Giỏ hàng của tôi', '/cart'),
      ],
    },
    {
      title: 'Chính sách',
      links: [
        spaLink('Bảo hành chính hãng', '/faq'),
        spaLink('Đổi trả 1-1 trong 7 ngày', '/orders'),
        spaLink('Giao nhận & COD / QR', '/faq'),
        spaLink('Tra cứu đơn & vận đơn', '/orders'),
      ],
    },
    {
      title: 'Hỗ trợ',
      links: [
        spaLink('Câu hỏi thường gặp', '/faq'),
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

  const actions: FooterAction[] = [
    {
      label: 'Tra cứu đơn hàng',
      icon: 'plane',
      variant: 'outline',
      onClick: () => {
        navigate('/orders');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      label: 'Khám phá sản phẩm',
      icon: 'bolt',
      variant: 'solid',
      onClick: () => {
        navigate('/products');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
  ];

  const legal: FooterLink[] = [
    spaLink('Bảo mật', '/faq'),
    spaLink('Điều khoản', '/faq'),
    spaLink('Hỗ trợ CSKH', '/faq'),
  ];

  const socials: FooterLink[] = [
    { label: '1800 6018', href: 'tel:18006018' },
    { label: 'Giao nhanh 2H' },
    { label: 'Viettel Post' },
    { label: 'GHTK' },
  ];

  return (
    <div className="w-full mt-16 border-t border-hairline-soft">
      <DoodleCrewFooter
        wordmark="NEXTGEN"
        brand="NextGen"
        blurb="Hệ thống bán lẻ thiết bị di động chính hãng — giữ chỗ kho thời gian thực, thanh toán COD & QR, giao nhanh 2H toàn quốc."
        tagline="Công nghệ chính hãng, trải nghiệm mua sắm mượt mà cho thế hệ mới."
        columns={columns}
        actions={actions}
        copyright="© 2026 NextGen. Nền tảng bán lẻ thiết bị di động chính hãng."
        legal={legal}
        socials={socials}
        backToTop
        backToTopLabel="Lên đầu trang"
        crew={NEXTGEN_CREW}
        doodles={['bolt', 'star', 'sparkle', 'flame', 'heart', 'plane', 'star', 'bolt']}
        doodleCount={12}
        preset={theme === 'dark' ? 'night' : 'paper'}
        palette={
          theme === 'dark'
            ? { background: '#0e1116', ink: '#f4f1ea', accent: '#3b82f6' }
            : { background: '#ffffff', ink: '#0f172a', accent: '#2563eb' }
        }
        height="720px"
      />
    </div>
  );
};
