import React from 'react';
import { Link } from 'react-router-dom';
import { Truck, RotateCcw, ShieldCheck, Zap, Sparkles, Gift, HelpCircle, PhoneCall, Snowflake } from 'lucide-react';
import { useNoelStore } from '../../stores/noelStore';

const TICKER_ITEMS = [
  { icon: Truck, text: 'Miễn phí giao hàng từ 500.000đ', color: 'text-amber-400' },
  { icon: RotateCcw, text: 'Đổi trả 1-1 trong 7 ngày', color: 'text-emerald-400' },
  { icon: ShieldCheck, text: '100% chính hãng, đầy đủ hóa đơn', color: 'text-sky-400' },
  { icon: Zap, text: 'Giao nhanh hỏa tốc trong 2 giờ', color: 'text-amber-400' },
  { icon: Sparkles, text: 'Thu cũ đổi mới trợ giá tới 3 triệu', color: 'text-rose-400' },
  { icon: Gift, text: 'Ưu đãi học sinh - sinh viên giảm thêm tới 500.000đ', color: 'text-cyan-400' },
];

export const TopNotificationBar: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  const items = isNoel
    ? [
        { icon: Snowflake, text: 'Giáng Sinh 2026: Quà công nghệ giảm tới 50% • Giao kịp lễ 2H', color: 'text-rose-300' },
        ...TICKER_ITEMS,
      ]
    : TICKER_ITEMS;
  const loopItems = [...items, ...items];

  return (
    <div className={`text-white text-xs font-medium py-1.5 sm:py-2 select-none border-b border-white/10 overflow-hidden w-full transition-colors ${
      isNoel ? 'bg-[#0B2520] dark:bg-[#071915]' : 'bg-[#0b0f19] dark:bg-[#070b14]'
    }`}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
        
        {/* Thanh chạy chữ thông báo ưu đãi liên tục */}
        <div className="flex-1 overflow-hidden relative cursor-default">
          <div className="animate-marquee-smooth flex items-center gap-6 sm:gap-8 py-0.5 whitespace-nowrap">
            {loopItems.map((item, index) => {
              const Icon = item.icon;
              return (
                <div key={index} className="flex items-center gap-1.5 sm:gap-2 text-white text-[11px] sm:text-xs shrink-0">
                  <Icon size={13} className={`${item.color} flex-shrink-0`} />
                  <span className="font-medium text-white/90">{item.text}</span>
                  <span className="text-white/25 select-none ml-1 sm:ml-2">•</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Liên kết tổng đài & Hỏi đáp */}
        <div className={`flex items-center gap-2 sm:gap-3.5 text-[11px] sm:text-xs shrink-0 pl-2 z-20 ${
          isNoel ? 'bg-[#0B2520] dark:bg-[#071915]' : 'bg-[#0b0f19] dark:bg-[#070b14]'
        }`}>
          <a
            href="tel:18006936"
            className="hidden md:flex items-center gap-1 text-white/80 hover:text-white transition-colors"
          >
            <PhoneCall size={12} className="text-emerald-400" />
            <span>Tổng đài: <strong className="text-white">1800 6936</strong></span>
          </a>
          <span className="hidden md:inline text-white/25">|</span>
          <Link
            to="/faq"
            className="flex items-center gap-1 text-white/90 hover:text-white font-semibold hover:underline transition-colors"
          >
            <HelpCircle size={13} className="text-amber-400" />
            <span className="hidden sm:inline">Hỏi đáp & Hỗ trợ</span>
            <span className="sm:hidden">Hỗ trợ</span>
          </Link>
        </div>

      </div>
    </div>
  );
};
