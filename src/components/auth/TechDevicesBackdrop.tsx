import React, { useEffect, useRef } from 'react';

interface DeviceCardProps {
  className?: string;
  spec?: string;
  children: React.ReactNode;
}

const FloatingDevice: React.FC<DeviceCardProps> = ({ className = '', spec, children }) => (
  <div className={`auth-tech-device ${className}`}>
    <div className="auth-tech-device-inner">
      {children}
      {spec && (
        <span className="auth-spec-pill">
          <span className="auth-spec-dot" />
          {spec}
        </span>
      )}
    </div>
  </div>
);

/**
 * Floating tech-devices background for AuthPage (login, register, forgot password).
 * Preserves the 6-device ecosystem layout and adds cursor spotlight, 3D tilt parallax,
 * ecosystem sync beams, sonar ripples, deep-layer hardware rings, and spec pills.
 */
export const TechDevicesBackdrop: React.FC = () => {
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = backdropRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId: number | null = null;
    let targetX = 0;
    let targetY = 0;
    let spotX = 50;
    let spotY = 50;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (rect.width > 0 && rect.height > 0) {
        spotX = ((e.clientX - rect.left) / rect.width) * 100;
        spotY = ((e.clientY - rect.top) / rect.height) * 100;
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          el.style.setProperty('--px', targetX.toFixed(3));
          el.style.setProperty('--py', targetY.toFixed(3));
          el.style.setProperty('--sx', `${spotX.toFixed(1)}%`);
          el.style.setProperty('--sy', `${spotY.toFixed(1)}%`);
          rafId = null;
        });
      }
    };

    const handlePointerLeave = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
      el.style.setProperty('--sx', '50%');
      el.style.setProperty('--sy', '50%');
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={backdropRef}
      aria-hidden="true"
      className="auth-tech-backdrop pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Ambient cobalt radial glows */}
      <div className="auth-tech-glow auth-tech-glow-1" />
      <div className="auth-tech-glow auth-tech-glow-2" />

      {/* Interactive Cursor Spotlight */}
      <div className="auth-tech-spotlight" />

      {/* Architectural dot grid + 3D perspective floor grid */}
      <div className="auth-tech-grid" />
      <div className="auth-tech-floor-grid" />

      {/* Center Sonar / Ecosystem Sync Ripples */}
      <div className="auth-sonar-ring auth-sonar-1" />
      <div className="auth-sonar-ring auth-sonar-2" />
      <div className="auth-sonar-ring auth-sonar-3" />

      {/* Flowing cobalt circuit traces + Ecosystem Sync Arcs */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="auth-tech-circuits absolute inset-0 w-full h-full"
        fill="none"
      >
        <path d="M0 180 H260 L330 250 H520" className="auth-circuit-base" />
        <path d="M0 180 H260 L330 250 H520" className="auth-circuit-pulse auth-circuit-pulse-1" />
        <path d="M1440 210 H1160 L1090 280 H920" className="auth-circuit-base" />
        <path d="M1440 210 H1160 L1090 280 H920" className="auth-circuit-pulse auth-circuit-pulse-2" />
        <path d="M0 710 H240 L310 640 H490" className="auth-circuit-base" />
        <path d="M0 710 H240 L310 640 H490" className="auth-circuit-pulse auth-circuit-pulse-3" />
        <path d="M1440 690 H1190 L1110 610 H940" className="auth-circuit-base" />
        <path d="M1440 690 H1190 L1110 610 H940" className="auth-circuit-pulse auth-circuit-pulse-1" />

        {/* Curved ecosystem sync beams linking outer devices to center */}
        <path d="M140 160 Q410 240 640 430" className="auth-sync-arc" />
        <path d="M1300 170 Q1030 250 800 430" className="auth-sync-arc auth-sync-arc-delay" />
        <path d="M160 760 Q430 650 640 480" className="auth-sync-arc auth-sync-arc-delay" />
        <path d="M1280 760 Q1010 650 800 480" className="auth-sync-arc" />
      </svg>

      {/* Deep-layer Hardware Bokeh (MagSafe Ring & Camera Aperture) */}
      <div className="auth-deep-prop auth-deep-magsafe">
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <circle cx="60" cy="60" r="42" className="auth-svg-ring" strokeWidth="7" strokeDasharray="195 28" strokeLinecap="round" />
          <rect x="56" y="92" width="8" height="18" rx="4" className="auth-svg-accent" />
        </svg>
      </div>
      <div className="auth-deep-prop auth-deep-aperture">
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <circle cx="60" cy="60" r="46" className="auth-svg-stroke" strokeWidth="2" />
          <circle cx="60" cy="60" r="34" className="auth-svg-ring-soft" strokeWidth="2" strokeDasharray="8 6" />
          <circle cx="60" cy="60" r="18" className="auth-svg-ring" strokeWidth="3" />
        </svg>
      </div>

      {/* Animated orbital rings */}
      <div className="auth-tech-orbit auth-tech-orbit-1">
        <span className="auth-orbit-node auth-orbit-node-a" />
      </div>
      <div className="auth-tech-orbit auth-tech-orbit-2">
        <span className="auth-orbit-node auth-orbit-node-c" />
      </div>

      {/* 1. Flagship Smartphone (Top-Left) */}
      <FloatingDevice className="auth-dev-phone" spec="5G · 120Hz OLED">
        <svg viewBox="0 0 130 230" className="w-full h-full" fill="none">
          <defs>
            <linearGradient id="authPhoneGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0064e0" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0091ff" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <rect x="9" y="54" width="3" height="18" rx="1.5" className="auth-svg-line" />
          <rect x="9" y="78" width="3" height="18" rx="1.5" className="auth-svg-line" />
          <rect x="118" y="66" width="3" height="26" rx="1.5" className="auth-svg-line" />

          <rect x="12" y="10" width="106" height="210" rx="24" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="19" y="18" width="92" height="194" rx="18" className="auth-svg-screen" strokeWidth="1.2" />
          <rect x="19" y="18" width="92" height="194" rx="18" fill="url(#authPhoneGrad)" />
          <rect x="47" y="26" width="36" height="8" rx="4" className="auth-svg-accent" />
          <text x="65" y="60" textAnchor="middle" className="auth-svg-clock">
            09:41
          </text>
          <rect x="30" y="72" width="70" height="36" rx="9" className="auth-svg-chip" />
          <path
            d="M38 95 L50 86 L60 92 L74 79 L84 87 L92 82"
            className="auth-svg-ecg"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="30" y="116" width="48" height="8" rx="4" className="auth-svg-line" />
          <rect x="30" y="130" width="66" height="6" rx="3" className="auth-svg-line-soft" />
          <rect x="30" y="146" width="32" height="32" rx="9" className="auth-svg-chip" />
          <rect x="68" y="146" width="32" height="32" rx="9" className="auth-svg-chip" />
          <circle cx="46" cy="162" r="6" className="auth-svg-accent" />
          <rect x="78" y="156" width="12" height="12" rx="3" className="auth-svg-accent" />
          <rect x="24" y="24" width="20" height="182" rx="8" className="auth-svg-sheen" />
          <rect x="47" y="199" width="36" height="3.5" rx="1.75" className="auth-svg-accent" />
        </svg>
      </FloatingDevice>

      {/* 2. Sleek Laptop / Ultrabook (Bottom-Left) */}
      <FloatingDevice className="auth-dev-laptop" spec="PRO · THUNDERBOLT">
        <svg viewBox="0 0 250 170" className="w-full h-full" fill="none">
          <rect x="30" y="14" width="190" height="116" rx="13" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="38" y="22" width="174" height="100" rx="8" className="auth-svg-screen" strokeWidth="1.2" />
          <rect x="115" y="22" width="20" height="5" rx="2.5" className="auth-svg-accent" />
          <rect x="52" y="36" width="68" height="48" rx="7" className="auth-svg-chip" />
          <rect x="62" y="58" width="8" height="18" rx="3" className="auth-svg-accent auth-eq-1" />
          <rect x="75" y="48" width="8" height="28" rx="3" className="auth-svg-accent auth-eq-2" />
          <rect x="88" y="54" width="8" height="22" rx="3" className="auth-svg-accent auth-eq-3" />
          <rect x="101" y="44" width="8" height="32" rx="3" className="auth-svg-accent auth-eq-2" />

          <rect x="128" y="38" width="72" height="10" rx="4" className="auth-svg-line" />
          <rect x="128" y="54" width="54" height="7" rx="3.5" className="auth-svg-line-soft" />
          <rect x="128" y="68" width="64" height="7" rx="3.5" className="auth-svg-line-soft" />
          <rect x="52" y="94" width="148" height="18" rx="5" className="auth-svg-chip" />
          <path
            d="M12 132 H238 L244 145 C245 148 243 151 239 151 H11 C7 151 5 148 6 145 L12 132 Z"
            className="auth-svg-body"
            strokeWidth="2.2"
          />
          <rect x="103" y="135" width="44" height="4" rx="2" className="auth-svg-accent" />
        </svg>
      </FloatingDevice>

      {/* 3. Pro Tablet & Stylus (Mid-Left) */}
      <FloatingDevice className="auth-dev-tablet" spec="2K · STYLUS">
        <svg viewBox="0 0 185 145" className="w-full h-full" fill="none">
          <rect x="38" y="10" width="104" height="7" rx="3.5" className="auth-svg-line" />
          <path d="M142 10 L152 13.5 L142 17 Z" className="auth-svg-accent" />
          <rect x="14" y="23" width="156" height="110" rx="16" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="22" y="31" width="140" height="94" rx="10" className="auth-svg-screen" strokeWidth="1.2" />
          <rect x="32" y="42" width="52" height="50" rx="8" className="auth-svg-chip" />
          <rect x="94" y="42" width="56" height="9" rx="4.5" className="auth-svg-line" />
          <rect x="94" y="58" width="44" height="7" rx="3.5" className="auth-svg-line-soft" />
          <rect x="94" y="72" width="52" height="7" rx="3.5" className="auth-svg-line-soft" />
          <rect x="32" y="100" width="118" height="14" rx="6" className="auth-svg-chip" />
        </svg>
      </FloatingDevice>

      {/* 4. Smartwatch Ultra (Top-Right) */}
      <FloatingDevice className="auth-dev-watch" spec="TITANIUM · GPS">
        <svg viewBox="0 0 136 176" className="w-full h-full" fill="none">
          <path d="M44 12 H92 L88 40 H48 L44 12 Z" className="auth-svg-chip" />
          <path d="M48 136 H88 L92 164 H44 L48 136 Z" className="auth-svg-chip" />
          <rect x="26" y="38" width="84" height="98" rx="24" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="111" y="62" width="7" height="18" rx="3.5" className="auth-svg-line" />
          <rect x="111" y="86" width="5.5" height="12" rx="2.75" className="auth-svg-accent" />
          <rect x="34" y="46" width="68" height="82" rx="18" className="auth-svg-screen" strokeWidth="1.2" />
          <circle cx="68" cy="87" r="22" className="auth-svg-ring auth-ring-spin" strokeWidth="4" strokeDasharray="96 42" strokeLinecap="round" />
          <circle cx="68" cy="87" r="14" className="auth-svg-ring-soft auth-ring-spin-rev" strokeWidth="3.5" strokeDasharray="60 30" strokeLinecap="round" />
          <circle cx="68" cy="87" r="4.5" className="auth-svg-accent" />
        </svg>
      </FloatingDevice>

      {/* 5. True Wireless Earbuds & Charging Case (Mid-Right) */}
      <FloatingDevice className="auth-dev-earbuds" spec="USB-C · 36H">
        <svg viewBox="0 0 140 140" className="w-full h-full" fill="none">
          <path d="M52 20 C60 13 80 13 88 20" className="auth-svg-ring auth-wave-pulse" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M59 27 C64 23 76 23 81 27" className="auth-svg-ring-soft auth-wave-pulse" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="26" y="50" width="88" height="70" rx="24" className="auth-svg-body" strokeWidth="2.4" />
          <path d="M28 60 C28 35 41 25 70 25 C99 25 112 35 112 60" className="auth-svg-body" strokeWidth="2.4" />
          <path d="M35 58 C35 40 46 32 70 32 C94 32 105 40 105 58 Z" className="auth-svg-screen" strokeWidth="1.2" />
          <rect x="45" y="45" width="15" height="26" rx="7.5" className="auth-svg-chip" strokeWidth="1.5" />
          <rect x="49.5" y="67" width="6" height="17" rx="3" className="auth-svg-accent" />
          <rect x="80" y="45" width="15" height="26" rx="7.5" className="auth-svg-chip" strokeWidth="1.5" />
          <rect x="84.5" y="67" width="6" height="17" rx="3" className="auth-svg-accent" />
          <circle cx="70" cy="95" r="3.5" className="auth-svg-accent auth-core-pulse" />
        </svg>
      </FloatingDevice>

      {/* 6. Wireless ANC Headphones (Bottom-Right) */}
      <FloatingDevice className="auth-dev-headphones" spec="ANC · HI-RES">
        <svg viewBox="0 0 176 170" className="w-full h-full" fill="none">
          <path
            d="M34 96 C34 46 57 20 88 20 C119 20 142 46 142 96"
            className="auth-svg-stroke"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M46 88 C46 52 63 32 88 32 C113 32 130 52 130 88"
            className="auth-svg-ring"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="20" y="84" width="28" height="56" rx="14" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="26" y="94" width="14" height="36" rx="7" className="auth-svg-chip" />
          <rect x="128" y="84" width="28" height="56" rx="14" className="auth-svg-body" strokeWidth="2.4" />
          <rect x="136" y="94" width="14" height="36" rx="7" className="auth-svg-chip" />
          <rect x="72" y="102" width="5" height="22" rx="2.5" className="auth-svg-accent auth-eq-1" />
          <rect x="82" y="94" width="5" height="38" rx="2.5" className="auth-svg-accent auth-eq-2" />
          <rect x="92" y="98" width="5" height="30" rx="2.5" className="auth-svg-accent auth-eq-3" />
          <rect x="102" y="106" width="5" height="14" rx="2.5" className="auth-svg-accent auth-eq-1" />
        </svg>
      </FloatingDevice>

      {/* Subtle micro cobalt particles */}
      <span className="auth-tech-dot auth-tech-dot-1" />
      <span className="auth-tech-dot auth-tech-dot-2" />
      <span className="auth-tech-dot auth-tech-dot-3" />
      <span className="auth-tech-dot auth-tech-dot-4" />
    </div>
  );
};
