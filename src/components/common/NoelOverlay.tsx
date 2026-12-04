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
    transform: translateX(-240px) translateY(0px);
  }
  25% {
    transform: translateX(25vw) translateY(-4px);
  }
  50% {
    transform: translateX(55vw) translateY(1px);
  }
  75% {
    transform: translateX(85vw) translateY(-3px);
  }
  100% {
    transform: translateX(calc(100vw + 240px)) translateY(0px);
  }
}
.ng-sleigh-runner {
  animation: ng-sleigh-patrol 18s linear infinite;
  will-change: transform;
}
@media (prefers-reduced-motion: reduce) {
  .ng-sleigh-runner {
    animation: none;
    transform: translateX(0);
    margin: 0 auto;
  }
}
`;

/**
 * Cảnh quan Giáng Sinh phía trên Footer:
 * Rừng thông phủ tuyết, hộp quà, đồi tuyết rõ nét & Ông già Noel cưỡi tuần lộc chạy ngang liên tục.
 */
export const NoelFooterScene: React.FC = () => {
  const isNoel = useNoelStore((s) => s.isNoel);
  if (!isNoel) return null;

  return (
    <div
      className="w-full overflow-hidden pointer-events-none select-none relative mt-12 pt-4 bg-gradient-to-b from-transparent via-sky-50/70 to-sky-100/90 dark:via-[#071915]/50 dark:to-[#0B2520]/80"
      aria-hidden="true"
    >
      <style>{FOOTER_NOEL_ANIM_CSS}</style>

      {/* Đường chạy của Ông già Noel & Tuần lộc trên nền trời */}
      <div className="w-full h-12 sm:h-14 relative overflow-hidden">
        <div className="ng-sleigh-runner absolute bottom-1 left-0 w-52 sm:w-64">
          <svg
            viewBox="0 0 260 48"
            className="w-full h-11 sm:h-13 text-[#0B2520] dark:text-amber-300 drop-shadow-xs"
            fill="currentColor"
          >
            {/* Dây cương vàng */}
            <path
              d="M90 27 Q130 24 176 23"
              stroke="#F59E0B"
              strokeWidth="1.4"
              fill="none"
              strokeDasharray="3 2"
            />
            {/* Thanh trượt tuyết */}
            <path d="M20 38 C28 41 74 41 82 36 C85 34 84 31 81 32 C77 36 30 36 24 34 Z" fill="#F59E0B" />
            {/* Thân xe đỏ */}
            <path d="M31 34 L31 22 C31 20 34 19 37 20 L43 24 L69 24 C73 24 76 26 76 29 L74 34 Z" fill="#C81E37" />
            {/* Ông già Noel */}
            <circle cx="48" cy="15" r="4.5" fill="#FDE68A" />
            <path d="M43 13 L48 5 L53 13 Z" fill="#C81E37" />
            <circle cx="48" cy="5" r="1.6" fill="#FFFFFF" />
            {/* Túi quà */}
            <circle cx="38" cy="18" r="4.5" fill="#15803D" />

            {/* Tuần lộc sau */}
            <g transform="translate(115, 10)">
              <ellipse cx="20" cy="18" rx="9" ry="4.5" />
              <path d="M26 15 L31 7 L35 8 L30 17 Z" />
              <circle cx="34" cy="7" r="2.6" />
              <circle cx="36.5" cy="7.2" r="1.1" fill="#E11D48" />
              <path
                d="M31 5 L29 0 M31 5 L33 1 M14 21 L10 30 M18 22 L17 30 M24 21 L28 30 M27 20 L32 28"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </g>

            {/* Tuần lộc dẫn đầu mũi đỏ phát sáng */}
            <g transform="translate(175, 7)">
              <ellipse cx="20" cy="18" rx="9.5" ry="4.6" />
              <path d="M26 15 L31 7 L35 8 L30 17 Z" />
              <circle cx="34" cy="7" r="2.7" />
              <circle cx="37" cy="7.2" r="1.5" fill="#EF4444" />
              <path
                d="M31 5 L29 0 M31 5 L33 1 M14 21 L10 30 M18 22 L17 30 M24 21 L28 30 M27 20 L32 28"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>
      </div>

      {/* Hàng thông phủ tuyết & Hộp quà hai bên */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-end justify-between -mb-2 relative z-10">
        <div className="flex items-end gap-1.5 sm:gap-2">
          <NoelPineTreeSvg className="w-8 h-10 sm:w-10 sm:h-12" />
          <NoelPineTreeSvg className="w-11 h-14 sm:w-14 sm:h-16" />
          <NoelPineTreeSvg className="w-7 h-9 hidden sm:block" />
          {/* Hộp quà dưới gốc thông */}
          <svg viewBox="0 0 28 24" className="w-6 h-5 sm:w-7 sm:h-6 mb-1" fill="none">
            <rect x="2" y="7" width="24" height="16" rx="2" fill="#C81E37" />
            <rect x="1" y="5" width="26" height="4" rx="1.5" fill="#E11D48" />
            <rect x="12" y="5" width="4" height="18" fill="#FBBF24" />
            <path d="M14 5C11 1 8 2 9 5H14ZM14 5C17 1 20 2 19 5H14Z" fill="#FBBF24" />
          </svg>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2">
          <svg viewBox="0 0 28 24" className="w-6 h-5 sm:w-7 sm:h-6 mb-1 hidden sm:block" fill="none">
            <rect x="2" y="7" width="24" height="16" rx="2" fill="#0F5132" />
            <rect x="1" y="5" width="26" height="4" rx="1.5" fill="#15803D" />
            <rect x="12" y="5" width="4" height="18" fill="#FBBF24" />
          </svg>
          <NoelPineTreeSvg className="w-7 h-9 hidden sm:block" />
          <NoelPineTreeSvg className="w-11 h-14 sm:w-13 sm:h-15" />
          <NoelPineTreeSvg className="w-8 h-10 sm:w-9 sm:h-11" />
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
