import React, { useEffect, useRef } from 'react';
import { useNoelStore } from '../../stores/noelStore';
import { useThemeStore } from '../../stores/themeStore';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

/**
 * Lớp tuyết rơi nhẹ toàn trang (Canvas 60fps, pointer-events-none).
 * Tự động tắt khi người dùng tắt chế độ Noel hoặc bật prefers-reduced-motion.
 */
export const NoelSnowfall: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  const theme = useThemeStore((s) => s.theme);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isNoel || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = width < 640 ? 22 : 42;
    const flakes: Flake[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 4 + Math.random() * 6.5, // Kích thước tinh thể tuyết
      vy: 0.45 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.28,
      alpha: 0.45 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    // Vẽ sẵn tinh thể tuyết 6 cánh giống trong banner lên canvas ẩn để render 60fps siêu mượt
    const createSnowSprite = (strokeColor: string): HTMLCanvasElement => {
      const sprite = document.createElement('canvas');
      sprite.width = 48;
      sprite.height = 48;
      const sctx = sprite.getContext('2d');
      if (sctx) {
        sctx.translate(24, 24);
        sctx.strokeStyle = strokeColor;
        sctx.lineWidth = 2.4;
        sctx.lineCap = 'round';
        sctx.lineJoin = 'round';
        for (let i = 0; i < 6; i++) {
          sctx.save();
          sctx.rotate((i * Math.PI) / 3);
          // Trục chính
          sctx.beginPath();
          sctx.moveTo(0, 0);
          sctx.lineTo(0, -18);
          sctx.stroke();
          // Nhánh chữ V ngoài
          sctx.beginPath();
          sctx.moveTo(-4.5, -12.5);
          sctx.lineTo(0, -8.5);
          sctx.lineTo(4.5, -12.5);
          sctx.stroke();
          // Nhánh chữ V trong
          sctx.beginPath();
          sctx.moveTo(-3, -6.5);
          sctx.lineTo(0, -4);
          sctx.lineTo(3, -6.5);
          sctx.stroke();
          sctx.restore();
        }
        sctx.beginPath();
        sctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        sctx.fillStyle = strokeColor;
        sctx.fill();
      }
      return sprite;
    };

    const lightSprite = createSnowSprite('rgba(125, 211, 252, 0.92)');
    const darkSprite = createSnowSprite('rgba(255, 255, 255, 0.95)');

    let rafId = 0;
    let tick = 0;

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize, { passive: true });

    const render = () => {
      tick += 0.015;
      ctx.clearRect(0, 0, width, height);
      const isDark = theme === 'dark';
      const sprite = isDark ? darkSprite : lightSprite;

      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(tick + f.phase) * 0.28;

        if (f.y > height + 16) {
          f.y = -16;
          f.x = Math.random() * width;
        }
        if (f.x > width + 16) f.x = -16;
        if (f.x < -16) f.x = width + 16;

        const size = f.r * 2;
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.translate(f.x, f.y);
        ctx.rotate(tick * 0.4 + f.phase);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
    };
  }, [isNoel, theme]);

  if (!isNoel) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 w-full h-full"
    />
  );
};

/**
 * Icon tinh thể tuyết 6 cánh sắc nét đồng bộ với bông tuyết trên banner.
 */
export const NoelSnowflakeSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
    <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
    <path d="M4.2 10.2l3.4-1-1-3.4M19.8 13.8l-3.4 1 1 3.4" />
    <path d="M19.8 10.2l-3.4-1 1-3.4M4.2 13.8l3.4 1-1 3.4" />
  </svg>
);

/**
 * Mũ Noel ôm vừa vặn đỉnh đầu linh vật NextGen trên Header.
 */
export const NoelSantaHatSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 40 28" fill="none" aria-hidden="true" className={className}>
    <path
      d="M7 21C9 10 17 3 27 4.5C31 5 34 8 34.5 11.5C31 10.5 27 11.5 25 14.5L26 21H7Z"
      fill="#C81E37"
      stroke="#9F1239"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path
      d="M11 18C13 11 18 7 25 6.5"
      stroke="#FB7185"
      strokeWidth="1.4"
      strokeLinecap="round"
      opacity="0.7"
    />
    <rect x="4.5" y="19" width="24" height="6" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
    <circle cx="34.5" cy="12" r="3.4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
  </svg>
);

/**
 * Cây thông Noel phủ tuyết nhẹ (vector sắc nét).
 */
export const NoelPineTreeSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 64 80" fill="none" aria-hidden="true" className={className}>
    <rect x="28" y="64" width="8" height="12" rx="2" fill="#78350F" />
    <path d="M32 6L14 30H24L10 48H22L8 65H56L42 48H54L40 30H50L32 6Z" fill="#0F5132" />
    <path d="M32 6L14 30H32V6Z" fill="#15803D" opacity="0.6" />
    {/* Tuyết đọng nhẹ trên tán thông */}
    <path d="M32 6L24 17C27 18.5 30 16.5 32 17.5C34 18.5 37 16.5 40 17L32 6Z" fill="#F8FAFC" opacity="0.92" />
    <path d="M24 30L16 40C19 41 21 39.5 24 40.5Z" fill="#F8FAFC" opacity="0.75" />
    <path d="M40 30L48 40C45 41 43 39.5 40 40.5Z" fill="#F8FAFC" opacity="0.75" />
    {/* Ngôi sao & châu trang trí */}
    <path d="M32 3L34 7.5L38.8 8.1L35.3 11.4L36.2 16L32 13.7L27.8 16L28.7 11.4L25.2 8.1L30 7.5L32 3Z" fill="#FBBF24" />
    <circle cx="24" cy="39" r="2.3" fill="#E11D48" />
    <circle cx="38" cy="43" r="2.3" fill="#FBBF24" />
    <circle cx="22" cy="57" r="2.5" fill="#FBBF24" />
    <circle cx="41" cy="56" r="2.5" fill="#E11D48" />
  </svg>
);

/**
 * Đống tuyết tích tụ ở mép dưới cùng của trang (dưới Footer) để khớp với hiệu ứng tuyết rơi.
 */
export const NoelBottomSnowBank: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  if (!isNoel) return null;

  return (
    <div className="w-full overflow-hidden pointer-events-none select-none -mt-2" aria-hidden="true">
      <svg viewBox="0 0 1440 44" preserveAspectRatio="none" className="w-full h-8 sm:h-11 block">
        {/* Lớp tuyết nền phía sau */}
        <path
          d="M0 24 Q120 6 260 22 T540 18 T860 24 T1160 12 T1440 22 L1440 44 L0 44 Z"
          fill="#E0F2FE"
        />
        {/* Lớp đống tuyết trắng dày phía trước */}
        <path
          d="M0 32 Q90 12 210 28 T460 24 T740 30 T1020 18 T1290 29 Q1380 20 1440 28 L1440 44 L0 44 Z"
          fill="#FFFFFF"
        />
        <path
          d="M0 32 Q90 12 210 28 T460 24 T740 30 T1020 18 T1290 29 Q1380 20 1440 28"
          fill="none"
          stroke="#BAE6FD"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
};

const FOOTER_NOEL_ANIM_CSS = `
@keyframes ng-sleigh-patrol {
  0% {
    transform: translate3d(-260px, 0px, 0);
  }
  25% {
    transform: translate3d(24vw, -5px, 0);
  }
  50% {
    transform: translate3d(52vw, 2px, 0);
  }
  75% {
    transform: translate3d(80vw, -4px, 0);
  }
  100% {
    transform: translate3d(calc(100vw + 260px), 0px, 0);
  }
}
@keyframes ng-star-twinkle {
  0%, 100% { opacity: 0.35; transform: scale(0.9); }
  50% { opacity: 0.95; transform: scale(1.15); }
}
.ng-sleigh-runner {
  animation: ng-sleigh-patrol 18s linear infinite;
  will-change: transform;
}
.ng-star-twinkle {
  animation: ng-star-twinkle 3.2s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .ng-sleigh-runner {
    animation: none;
    transform: translate3d(0, 0, 0);
    margin: 0 auto;
  }
  .ng-star-twinkle {
    animation: none;
  }
}
`;

/**
 * Cảnh quan Giáng Sinh phía trên Footer:
 * Bầu trời sao & trăng khuyết, đồi tuyết nhiều lớp, nhà gỗ ấm áp, người tuyết, rừng thông & Ông già Noel cưỡi tuần lộc.
 */
export const NoelFooterScene: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  if (!isNoel) return null;

  return (
    <div
      className="w-full overflow-hidden pointer-events-none select-none relative mt-12 pt-5 bg-gradient-to-b from-transparent via-sky-50/75 to-sky-100/95 dark:via-[#071915]/60 dark:to-[#0B2520]/90"
      aria-hidden="true"
    >
      <style>{FOOTER_NOEL_ANIM_CSS}</style>

      {/* Bầu trời sao & trăng khuyết nhẹ */}
      <div className="max-w-7xl mx-auto px-6 relative h-5">
        <span className="ng-star-twinkle absolute left-[14%] top-1 w-1.5 h-1.5 rounded-full bg-amber-300/90 dark:bg-amber-200" />
        <span
          className="ng-star-twinkle absolute left-[34%] top-3 w-1 h-1 rounded-full bg-sky-300 dark:bg-amber-100"
          style={{ animationDelay: '0.9s' }}
        />
        <span
          className="ng-star-twinkle absolute left-[62%] top-0.5 w-1.5 h-1.5 rounded-full bg-amber-300/80 dark:bg-amber-200"
          style={{ animationDelay: '1.6s' }}
        />
        <span
          className="ng-star-twinkle absolute right-[18%] top-2.5 w-1 h-1 rounded-full bg-sky-300 dark:bg-amber-100"
          style={{ animationDelay: '2.2s' }}
        />
        <svg viewBox="0 0 24 24" className="w-5 h-5 absolute right-[8%] top-0 text-amber-300/90 dark:text-amber-200/90">
          <path
            d="M16.5 14.5A6.5 6.5 0 0 1 9.5 7.5c0-.9.2-1.8.5-2.6A7 7 0 1 0 19.1 14c-.8.3-1.7.5-2.6.5Z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* Đường chạy của Ông già Noel & Tuần lộc trên nền trời */}
      <div className="w-full h-14 sm:h-16 relative overflow-hidden">
        <div className="ng-sleigh-runner absolute bottom-1 left-0 w-56 sm:w-72">
          <svg
            viewBox="0 0 280 54"
            className="w-full h-12 sm:h-14 text-[#1e293b] dark:text-amber-200"
            fill="none"
          >
            {/* Bụi sao phép thuật phía sau xe */}
            <circle cx="8" cy="36" r="1.4" fill="#FBBF24" opacity="0.55" />
            <circle cx="15" cy="31" r="1" fill="#FDE68A" opacity="0.7" />
            <circle cx="21" cy="38" r="1.2" fill="#FBBF24" opacity="0.45" />

            {/* Dây cương vàng mảnh nối tuần lộc */}
            <path
              d="M94 31 Q136 27 186 24"
              stroke="#F59E0B"
              strokeWidth="1.3"
              strokeDasharray="3 2"
              opacity="0.85"
            />
            <path
              d="M94 33 Q160 32 238 23"
              stroke="#FBBF24"
              strokeWidth="1.1"
              strokeDasharray="3 2"
              opacity="0.7"
            />

            {/* Xe trượt tuyết cong mềm */}
            <path
              d="M24 42 C32 46 80 46 88 40 C91 37.5 90 34.5 87 35.5 C82 39.5 34 40 27 37.5 C24 36.5 22 40.5 24 42 Z"
              fill="#F59E0B"
            />
            <path d="M40 37V41M72 37V41" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M33 38 L31 24 C31 21 34 20 37 21.5 L45 26 L75 26 C80 26 84 29 83 33 L80 38 Z"
              fill="#BE123C"
            />
            <path
              d="M32 25 L45 27.5 L81 27.5"
              stroke="#FBBF24"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Túi quà xanh */}
            <path
              d="M35 23 C33 17 37 13 42 14 C46 14 48 18 46 24 Z"
              fill="#15803D"
            />
            <path d="M39 14 L42 11 M41 14 L44 12" stroke="#FBBF24" strokeWidth="1.3" strokeLinecap="round" />

            {/* Ông già Noel */}
            <path d="M48 26 C48 19 52 17 56 17 C60 17 63 20 63 26 Z" fill="#E11D48" />
            <circle cx="56" cy="14" r="4" fill="#FDE68A" />
            <path d="M52 15.5 C52 19 60 19 60 15.5 Z" fill="#FFFFFF" />
            <path d="M52 12 L56 4.5 L61 12 Z" fill="#BE123C" />
            <rect x="51.5" y="11" width="9.5" height="2.2" rx="1.1" fill="#FFFFFF" />
            <circle cx="56" cy="4.5" r="1.6" fill="#FFFFFF" />

            {/* Tuần lộc sau */}
            <g transform="translate(148, 12)">
              <path
                d="M12 19 C15 15 24 15 28 18 L34 9 C35 7.5 37.5 7.5 38.5 9 L41 10.5 C42 11 41.5 12.5 40 12.8 L36 13.5 L31 22 C28 24 18 24 13 22 Z"
                fill="currentColor"
              />
              <path
                d="M14 21 L9 29 M18 22 L16 30 M26 21 L29 29 M29 20 L34 27"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M34 8 L32 2 M32 5 L29 3 M36 8 L38 2 M37 5 L40 4"
                stroke="#92400E"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="41.2" cy="11.2" r="1.2" fill="#E11D48" />
            </g>

            {/* Tuần lộc dẫn đầu (Rudolph mũi đỏ sáng) */}
            <g transform="translate(206, 8)">
              <path
                d="M12 19 C15 15 25 15 29 18 L35 9 C36 7.5 38.5 7.5 39.5 9 L42 10.5 C43 11 42.5 12.5 41 12.8 L37 13.5 L32 22 C29 24 18 24 13 22 Z"
                fill="currentColor"
              />
              <path
                d="M14 21 L9 29 M18 22 L16 30 M27 21 L30 29 M30 20 L35 27"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M35 8 L33 2 M33 5 L30 3 M37 8 L39 2 M38 5 L41 4"
                stroke="#92400E"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="42.5" cy="11.2" r="2.6" fill="#EF4444" opacity="0.3" />
              <circle cx="42.5" cy="11.2" r="1.5" fill="#EF4444" />
            </g>
          </svg>
        </div>
      </div>

      {/* Đồi tuyết xa ở giữa để không bị trống trải */}
      <div className="relative w-full">
        <svg
          viewBox="0 0 1440 70"
          preserveAspectRatio="none"
          className="w-full h-14 sm:h-16 block"
        >
          <path
            d="M0 44 Q220 14 480 38 T960 30 T1440 42 L1440 70 L0 70 Z"
            className="fill-sky-200/55 dark:fill-[#0f2f28]/70"
          />
          <path
            d="M0 52 Q300 26 640 46 T1220 34 Q1340 36 1440 48 L1440 70 L0 70 Z"
            className="fill-sky-100/90 dark:fill-[#143d34]/85"
          />
        </svg>

        {/* Cảnh vật hai bên: Thông, Người tuyết, Nhà gỗ ấm áp & Hộp quà */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-end justify-between -mt-12 sm:-mt-14 -mb-2 relative z-10">
          {/* Cụm bên trái: Rừng thông + Người tuyết + Hộp quà */}
          <div className="flex items-end gap-1.5 sm:gap-2.5">
            <NoelPineTreeSvg className="w-8 h-10 sm:w-10 sm:h-12" />
            <NoelPineTreeSvg className="w-11 h-14 sm:w-14 sm:h-16" />
            {/* Người tuyết tối giản */}
            <svg viewBox="0 0 36 46" className="w-7 h-9 sm:w-8 sm:h-10 mb-0.5" fill="none">
              <circle cx="18" cy="33" r="10" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.2" />
              <circle cx="18" cy="19" r="7" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.2" />
              {/* Mũ */}
              <rect x="12" y="12" width="12" height="2" rx="1" fill="#1E293B" />
              <rect x="14" y="6" width="8" height="6" rx="1" fill="#1E293B" />
              {/* Khăn choàng đỏ */}
              <path d="M12 24.5 Q18 27 24 24.5" stroke="#E11D48" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M21 25 L23 31" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" />
              {/* Mắt & mũi cà rốt */}
              <circle cx="15.8" cy="18" r="1" fill="#0F172A" />
              <circle cx="20.2" cy="18" r="1" fill="#0F172A" />
              <path d="M18 19.5 L23 20.5 L18 21.5 Z" fill="#F97316" />
            </svg>
            <NoelPineTreeSvg className="w-7 h-9 hidden sm:block" />
            <svg viewBox="0 0 28 24" className="w-6 h-5 sm:w-7 sm:h-6 mb-1" fill="none">
              <rect x="2" y="7" width="24" height="16" rx="2" fill="#BE123C" />
              <rect x="1" y="5" width="26" height="4" rx="1.5" fill="#E11D48" />
              <rect x="12" y="5" width="4" height="18" fill="#FBBF24" />
              <path d="M14 5C11 1 8 2 9 5H14ZM14 5C17 1 20 2 19 5H14Z" fill="#FBBF24" />
            </svg>
          </div>

          {/* Cụm thông nhỏ ở giữa tạo chiều sâu */}
          <div className="hidden md:flex items-end gap-4 opacity-80 mb-1">
            <NoelPineTreeSvg className="w-6 h-8" />
            <NoelPineTreeSvg className="w-8 h-10" />
          </div>

          {/* Cụm bên phải: Hộp quà + Nhà gỗ mái tuyết đèn vàng + Thông */}
          <div className="flex items-end gap-1.5 sm:gap-2.5">
            <svg viewBox="0 0 28 24" className="w-6 h-5 sm:w-7 sm:h-6 mb-1 hidden sm:block" fill="none">
              <rect x="2" y="7" width="24" height="16" rx="2" fill="#0F5132" />
              <rect x="1" y="5" width="26" height="4" rx="1.5" fill="#15803D" />
              <rect x="12" y="5" width="4" height="18" fill="#FBBF24" />
            </svg>
            {/* Nhà gỗ ấm áp mùa đông */}
            <svg viewBox="0 0 56 48" className="w-11 h-9 sm:w-13 sm:h-11 mb-0.5" fill="none">
              <rect x="38" y="8" width="6" height="12" rx="1" fill="#991B1B" />
              <rect x="10" y="22" width="36" height="22" rx="1.5" fill="#92400E" />
              <path d="M5 24 L28 7 L51 24 Z" fill="#78350F" />
              <path d="M4 24 L28 6 L52 24 C47 26 42 22 37 24 C32 26 28 22 23 24 C18 26 12 22 4 24 Z" fill="#F8FAFC" />
              <rect x="23" y="30" width="9" height="14" rx="1" fill="#451A03" />
              <rect x="13" y="27" width="7" height="7" rx="1" fill="#FDE047" />
              <rect x="35" y="27" width="7" height="7" rx="1" fill="#FDE047" />
              <path d="M16.5 27V34M13 30.5H20M38.5 27V34M35 30.5H42" stroke="#92400E" strokeWidth="0.9" />
            </svg>
            <NoelPineTreeSvg className="w-11 h-14 sm:w-13 sm:h-15" />
            <NoelPineTreeSvg className="w-8 h-10 sm:w-9 sm:h-11" />
          </div>
        </div>
      </div>

      {/* Đồi tuyết trắng nối liền mép trên Footer */}
      <svg viewBox="0 0 1440 28" preserveAspectRatio="none" className="w-full h-5 sm:h-7 block relative z-20">
        <path
          d="M0 16 Q180 2 360 14 T720 12 T1080 15 T1440 9 L1440 28 L0 28 Z"
          className="fill-canvas"
        />
        <path
          d="M0 16 Q180 2 360 14 T720 12 T1080 15 T1440 9"
          fill="none"
          stroke="#BAE6FD"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
