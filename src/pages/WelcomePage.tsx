import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck, Truck, QrCode, Cpu } from 'lucide-react';
import DoodleCrewFooter, { CrewMember } from '../components/ui/doodle-crew-footer';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { useThemeStore } from '../stores/themeStore';
import { useAuthStore } from '../stores/authStore';

// 7 chữ cái của "NEXTGEN" (index 0..6) — giữ nguyên dàn nhân vật tương tác
const NEXTGEN_CREW: CrewMember[] = [
  { kind: 'yeti', letter: 0, seat: 'front', offset: -0.3, name: 'Bruno', says: 'Săn flash sale chưa bạn ơi?' },
  { kind: 'bird', letter: 1, seat: 'top', offset: 0.02, name: 'Pip', says: 'Giao hỏa tốc 2H nội thành!' },
  { kind: 'mushroom', letter: 2, seat: 'front', offset: 0.1, scale: 0.95, name: 'Morel', says: 'Đổi trả 1-1 trong 7 ngày nhé.' },
  { kind: 'kid', letter: 3, seat: 'top', offset: -0.04, name: 'Juno', says: 'Hàng chính hãng 100% tại NextGen!' },
  { kind: 'ghost', letter: 5, seat: 'behind', offset: 0, name: 'Boo', says: 'Ú òa! Có voucher giảm giá kìa.' },
  { kind: 'cat', letter: 6, seat: 'front', offset: 0.38, flip: true, name: 'Patch', says: 'Meow~ Khám phá ngay đi!' },
];

const INTRO_HIGHLIGHTS = [
  { icon: Cpu, label: 'Giữ chỗ kho realtime' },
  { icon: QrCode, label: 'Thanh toán COD & QR' },
  { icon: Truck, label: 'Giao nhanh 2H toàn quốc' },
  { icon: ShieldCheck, label: 'Bảo hành 12–24 tháng' },
];

const WELCOME_CSS = `
.ng-welcome-root {
  --px: 0;
  --py: 0;
}
.ng-welcome-grid-base {
  background-image:
    linear-gradient(to right, rgba(10, 19, 23, 0.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(10, 19, 23, 0.045) 1px, transparent 1px);
  background-size: 44px 44px;
}
.dark .ng-welcome-grid-base {
  background-image:
    linear-gradient(to right, rgba(248, 250, 252, 0.05) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(248, 250, 252, 0.05) 1px, transparent 1px);
}
.ng-parallax-mid {
  transform: translate3d(calc(var(--px) * 16px), calc(var(--py) * 12px), 0);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes ng-pulse-dash {
  to { stroke-dashoffset: -260; }
}
.ng-circuit-pulse {
  stroke-dasharray: 42 218;
  animation: ng-pulse-dash 5.5s linear infinite;
}
.ng-circuit-pulse-delay {
  stroke-dasharray: 34 226;
  animation: ng-pulse-dash 7s linear infinite reverse;
}
@keyframes ng-orbit-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.ng-orbit-spin {
  animation: ng-orbit-spin 42s linear infinite;
}
.ng-orbit-spin-rev {
  animation: ng-orbit-spin 58s linear infinite reverse;
}

/* Tactile Cobalt CTA button */
.ng-explore-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  height: 52px;
  padding: 0 10px 0 26px;
  border-radius: 9999px;
  border: 2px solid #0457cb;
  background: #0064e0;
  color: #ffffff;
  font-weight: 700;
  font-size: 15px;
  letter-spacing: -0.01em;
  box-shadow: 0 5px 0 #004299;
  cursor: pointer;
  overflow: hidden;
  transition:
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.22s ease,
    border-color 0.22s ease;
}
.dark .ng-explore-btn {
  border-color: #3b82f6;
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 5px 0 #1d4ed8;
}
.ng-explore-btn::before {
  content: '';
  position: absolute;
  inset: 0;
  background: #0457cb;
  transform: translateY(102%);
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
  z-index: 0;
}
.dark .ng-explore-btn::before {
  background: #1d4ed8;
}
.ng-explore-btn:hover {
  transform: translateY(-2px);
  border-color: #0049ab;
  box-shadow: 0 7px 0 #003a87;
}
.dark .ng-explore-btn:hover {
  border-color: #60a5fa;
  box-shadow: 0 7px 0 #1e40af;
}
.ng-explore-btn:hover::before {
  transform: translateY(0%);
}
.ng-explore-btn:active {
  transform: translateY(3px);
  box-shadow: 0 2px 0 #003a87;
  transition-duration: 0.06s;
}
.ng-explore-btn-badge {
  position: relative;
  z-index: 1;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  color: #0064e0;
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.22s ease,
    color 0.22s ease;
}
.ng-explore-btn:hover .ng-explore-btn-badge {
  transform: rotate(45deg) scale(1.06);
}
@media (prefers-reduced-motion: reduce) {
  .ng-parallax-mid, .ng-circuit-pulse, .ng-circuit-pulse-delay, .ng-orbit-spin, .ng-orbit-spin-rev {
    animation: none !important;
    transform: none !important;
  }
}
`;

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const theme = useThemeStore((s) => s.theme);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId: number | null = null;
    let px = 0;
    let py = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      px = (e.clientX / window.innerWidth - 0.5) * 2;
      py = (e.clientY / window.innerHeight - 0.5) * 2;

      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          el.style.setProperty('--px', px.toFixed(3));
          el.style.setProperty('--py', py.toFixed(3));
          rafId = null;
        });
      }
    };

    const handlePointerLeave = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleExplore = () => {
    try {
      sessionStorage.setItem('nextgen_welcomed', '1');
    } catch {
      // Ignore storage access errors
    }
    if (isAuthenticated) {
      navigate('/');
    } else {
      navigate('/auth');
    }
  };

  return (
    <div
      ref={rootRef}
      className="ng-welcome-root relative min-h-screen w-full bg-canvas text-ink font-sans overflow-hidden flex flex-col justify-between"
    >
      <style>{WELCOME_CSS}</style>

      <DoodleCrewFooter
        wordmark="NEXTGEN"
        tagline="Công nghệ chính hãng, trải nghiệm mua sắm mượt mà cho thế hệ mới."
        actions={[]}
        hideTop
        hideBar
        backToTop={false}
        crew={NEXTGEN_CREW}
        doodles={['phone', 'laptop', 'watch', 'headphones', 'tablet', 'chip', 'gamepad']}
        doodleCount={22}
        serifFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        preset={theme === 'dark' ? 'night' : 'paper'}
        palette={
          theme === 'dark'
            ? { background: '#0b0f19', ink: '#f8fafc', accent: '#3b82f6' }
            : { background: '#ffffff', ink: '#0a1317', accent: '#0064e0' }
        }
        height="100vh"
        className="min-h-screen justify-between"
        backgroundSlot={
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
            {/* Subtle neutral architectural grid */}
            <div className="ng-welcome-grid-base absolute inset-0" />

            {/* Parallax orbital hardware rings & crosshair markers */}
            <div className="ng-parallax-mid absolute inset-0 flex items-center justify-center">
              <div className="ng-orbit-spin relative w-[640px] h-[640px] sm:w-[820px] sm:h-[820px] rounded-full border border-dashed border-hairline/70 dark:border-hairline/40">
                <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-primary/45 ring-4 ring-primary/10" />
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-steel/40" />
              </div>
              <div className="ng-orbit-spin-rev absolute w-[460px] h-[460px] sm:w-[580px] sm:h-[580px] rounded-full border border-hairline/50 dark:border-hairline/30">
                <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 rounded-full bg-primary/40" />
              </div>
            </div>

            {/* Subtle edge circuit traces */}
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full opacity-40 dark:opacity-50"
              fill="none"
            >
              <path d="M0 160 H220 L280 220 H440" stroke="rgba(100,116,139,0.2)" strokeWidth="1.4" />
              <path d="M0 160 H220 L280 220 H440" stroke="#0064e0" strokeOpacity="0.5" strokeWidth="1.8" strokeLinecap="round" className="ng-circuit-pulse" />
              <path d="M1440 190 H1200 L1140 250 H980" stroke="rgba(100,116,139,0.2)" strokeWidth="1.4" />
              <path d="M1440 190 H1200 L1140 250 H980" stroke="#0064e0" strokeOpacity="0.5" strokeWidth="1.8" strokeLinecap="round" className="ng-circuit-pulse-delay" />
              <path d="M0 730 H210 L270 670 H420" stroke="rgba(100,116,139,0.18)" strokeWidth="1.4" />
              <path d="M0 730 H210 L270 670 H420" stroke="#0064e0" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" className="ng-circuit-pulse-delay" />
              <path d="M1440 710 H1220 L1150 640 H1000" stroke="rgba(100,116,139,0.18)" strokeWidth="1.4" />
              <path d="M1440 710 H1220 L1150 640 H1000" stroke="#0064e0" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" className="ng-circuit-pulse" />
            </svg>
          </div>
        }
        topSlot={
          <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full border-2 border-ink-deep bg-canvas flex items-center justify-center shadow-xs">
                  <img src="/logo.png" alt="NextGen" className="w-5 h-5 object-contain" />
                </span>
                <span className="text-base font-bold tracking-tight text-ink-deep">NextGen</span>
                <span className="hidden sm:inline-block text-[11px] font-semibold text-steel border-l border-hairline pl-2.5">
                  Hệ thống bán lẻ thiết bị công nghệ chính hãng
                </span>
              </div>

              <ThemeToggle />
            </div>

            {/* Harmonious Editorial Intro Copy */}
            <div className="text-center max-w-2xl mx-auto space-y-2.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                NextGen Store • Thế hệ mua sắm công nghệ mới
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink-deep leading-snug">
                Chọn chuẩn máy. Chốt đơn nhanh. Giao tận tay.
              </h1>
              <p className="text-xs sm:text-sm text-steel font-normal leading-relaxed max-w-xl mx-auto">
                Từ điện thoại flagship, laptop hiệu năng cao đến đồng hồ &amp; phụ kiện chính hãng — minh bạch tồn kho theo thời gian thực, hỗ trợ trả góp 0% và bảo hành điện tử.
              </p>
            </div>
          </header>
        }
        bottomSlot={
          <div className="flex flex-col items-center gap-5 pt-1 pb-4 w-full max-w-4xl mx-auto px-4">
            {/* Tactile Hardware-Keycap CTA Button */}
            <button
              type="button"
              onClick={handleExplore}
              className="ng-explore-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
            >
              <span className="relative z-10">Khám phá ngay</span>
              <span className="ng-explore-btn-badge" aria-hidden="true">
                <ArrowUpRight size={17} strokeWidth={2.4} />
              </span>
            </button>

            {/* Harmonious feature highlights */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              {INTRO_HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft/90 border border-hairline-soft text-xs font-medium text-charcoal backdrop-blur-xs"
                >
                  <Icon size={13} className="text-primary shrink-0" />
                  <span className="whitespace-nowrap">{label}</span>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-steel/80 font-normal">
              Di chuột để khám phá lưới mạch công nghệ hoặc chạm vào các nhân vật NextGen để tương tác
            </p>
          </div>
        }
      />
    </div>
  );
};
