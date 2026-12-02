import React, { useEffect, useRef } from 'react';

export type AmbientBackdropVariant = 'storefront' | 'portal' | 'auth';

export interface AmbientBackdropProps {
  variant?: AmbientBackdropVariant;
  className?: string;
}

/**
 * NextGen Mobile & Tech Retail Studio Backdrop.
 * Calm, eye-friendly studio canvas tailored specifically for a smartphone & tech storefront:
 * - Soft photographic studio lighting (no dizzying swirl/flashing shaders)
 * - Precision industrial-design SVG hardware silhouettes (Flagship Smartphone, Laptop,
 *   Tablet, Smartwatch, Wireless Earbuds, SoC Chip) placed cleanly along the outer margins
 *   so product cards and typography in the center stay 100% crisp and readable
 * - Subtle pointer studio-light & gentle scroll parallax (zero React re-renders)
 */
export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  variant = 'storefront',
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (prefersReducedMotion) return;

    let rafId: number | null = null;
    let nextX = 50;
    let nextY = 20;
    let nextScrollY = 0;

    const commit = () => {
      el.style.setProperty('--amb-x', `${nextX.toFixed(1)}%`);
      el.style.setProperty('--amb-y', `${nextY.toFixed(1)}%`);
      el.style.setProperty('--amb-scroll', `${nextScrollY.toFixed(1)}px`);
      rafId = null;
    };

    const scheduleCommit = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === 'touch') return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      nextX = (e.clientX / vw) * 100;
      nextY = (e.clientY / vh) * 100;
      scheduleCommit();
    };

    const handleScroll = () => {
      // Gentle capped vertical parallax (max 36px drift) so it feels dimensional without motion sickness
      nextScrollY = Math.min(36, window.scrollY * 0.035);
      scheduleCommit();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    if (variant !== 'auth') {
      window.addEventListener('scroll', handleScroll, { passive: true });
    }

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [variant]);

  const positionClass = variant === 'auth' ? 'absolute inset-0' : 'fixed inset-0 -z-10';

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`ambient-backdrop ambient-backdrop--${variant} ${positionClass} pointer-events-none overflow-hidden select-none ${className}`}
    >
      {/* 1. Calm Studio Softbox Lighting (Eye-friendly, static & balanced) */}
      <div className="studio-softbox studio-softbox-top" />
      <div className="studio-softbox studio-softbox-left" />
      <div className="studio-softbox studio-softbox-right" />

      {/* 2. Subtle Industrial Blueprint Micro-Grid */}
      <div className="ambient-grid" />

      {/* 3. Precision Mobile & Tech Hardware Blueprints along Outer Margins (Storefront) */}
      {variant === 'storefront' && (
        <div className="hardware-margin-layer">
          {/* Left Upper: Flagship Pro Smartphone (Triple-Camera & MagSafe Blueprint) */}
          <svg
            className="hw-silhouette hw-phone-left"
            viewBox="0 0 220 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Outer Titanium Chassis */}
            <rect x="20" y="14" width="180" height="392" rx="34" stroke="currentColor" strokeWidth="1.6" />
            <rect x="28" y="22" width="164" height="376" rx="28" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.65" />
            {/* Side Buttons */}
            <path d="M17 104V132M17 152V196M203 136V184" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            {/* Triple Pro Camera Plateau */}
            <rect x="42" y="38" width="84" height="86" rx="20" stroke="currentColor" strokeWidth="1.4" fill="currentColor" fillOpacity="0.03" />
            <circle cx="66" cy="62" r="15" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="66" cy="62" r="7" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
            <circle cx="66" cy="100" r="15" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="66" cy="100" r="7" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
            <circle cx="102" cy="81" r="15" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="102" cy="81" r="7" stroke="currentColor" strokeWidth="1" strokeOpacity="0.7" />
            {/* Flash & LiDAR */}
            <circle cx="102" cy="54" r="5" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="102" cy="108" r="4.5" fill="currentColor" fillOpacity="0.35" />
            {/* MagSafe Magnetic Ring & Alignment Bar */}
            <circle cx="110" cy="224" r="42" stroke="currentColor" strokeWidth="1.3" strokeDasharray="6 4" />
            <circle cx="110" cy="224" r="32" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.55" />
            <rect x="106.5" y="276" width="7" height="22" rx="3.5" stroke="currentColor" strokeWidth="1.1" />
            {/* 5G Signal & Dimension Guides */}
            <path d="M148 50C156 50 162 56 162 64M148 41C161 41 171 51 171 64" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.7" />
            <path d="M40 364H180" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 3" strokeOpacity="0.5" />
            <rect x="86" y="384" width="48" height="4" rx="2" fill="currentColor" fillOpacity="0.35" />
          </svg>

          {/* Left Lower: Wireless Earbuds Pro & Charging Case */}
          <svg
            className="hw-silhouette hw-earbuds-left"
            viewBox="0 0 220 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Charging Case */}
            <rect x="22" y="42" width="114" height="102" rx="28" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.025" />
            <path d="M22 76H136" stroke="currentColor" strokeWidth="1.2" />
            <rect x="65" y="70" width="28" height="6" rx="3" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="79" cy="96" r="3.5" fill="currentColor" fillOpacity="0.55" />
            {/* Floating Earbud Silhouette */}
            <path
              d="M168 38C155 38 147 47 147 59C147 69 153 76 161 78L157 126C157 131 161 135 166 135C171 135 174 131 175 126L179 79C188 76 194 68 194 59C194 47 183 38 168 38Z"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="currentColor"
              fillOpacity="0.03"
            />
            <ellipse cx="163" cy="58" rx="7" ry="10" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.7" />
            {/* Sound Wave Arcs */}
            <path d="M198 48C205 54 205 64 198 70M205 41C215 51 215 67 205 77" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
          </svg>

          {/* Right Upper: Ultrabook Pro Laptop & SoC Chip */}
          <svg
            className="hw-silhouette hw-laptop-right"
            viewBox="0 0 320 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Display Lid */}
            <rect x="44" y="24" width="232" height="142" rx="14" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.02" />
            <rect x="54" y="34" width="212" height="122" rx="7" stroke="currentColor" strokeWidth="1" strokeOpacity="0.65" />
            {/* Camera Notch */}
            <path d="M142 34H178V39C178 41.2 176.2 43 174 43H146C143.8 43 142 41.2 142 39V34Z" stroke="currentColor" strokeWidth="1" />
            {/* Subtle Screen UI Grid */}
            <rect x="70" y="54" width="84" height="48" rx="6" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
            <rect x="164" y="54" width="86" height="22" rx="5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
            <rect x="164" y="82" width="86" height="20" rx="5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.45" />
            <path d="M70 116H250M70 128H210" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" strokeOpacity="0.4" />
            {/* CNC Unibody Base */}
            <path d="M22 172H298L288 186C285 190 280 192 274 192H46C40 192 35 190 32 186L22 172Z" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.03" />
            <path d="M134 172H186V176C186 178 184 179 182 179H138C136 179 134 178 134 176V172Z" stroke="currentColor" strokeWidth="1" />
          </svg>

          {/* Right Lower: Smartwatch Pro & Tablet Stylus */}
          <svg
            className="hw-silhouette hw-watch-right"
            viewBox="0 0 220 260"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Top & Bottom Watch Bands */}
            <path d="M78 24H142L136 68H84L78 24Z" stroke="currentColor" strokeWidth="1.4" />
            <path d="M84 192H136L142 236H78L84 192Z" stroke="currentColor" strokeWidth="1.4" />
            {/* Watch Case */}
            <rect x="52" y="66" width="116" height="128" rx="30" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.03" />
            <rect x="63" y="77" width="94" height="106" rx="22" stroke="currentColor" strokeWidth="1" strokeOpacity="0.65" />
            {/* Digital Crown & Side Button */}
            <rect x="170" y="96" width="8" height="24" rx="4" stroke="currentColor" strokeWidth="1.4" />
            <rect x="170" y="132" width="5" height="28" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
            {/* Activity Rings Dial */}
            <circle cx="110" cy="130" r="30" stroke="currentColor" strokeWidth="2.2" strokeDasharray="135 55" strokeLinecap="round" />
            <circle cx="110" cy="130" r="21" stroke="currentColor" strokeWidth="2" strokeDasharray="92 40" strokeLinecap="round" strokeOpacity="0.7" />
            <circle cx="110" cy="130" r="12" stroke="currentColor" strokeWidth="1.8" strokeDasharray="52 25" strokeLinecap="round" strokeOpacity="0.5" />
          </svg>
        </div>
      )}

      {/* 4. Subtle Corner Circuit & Device Watermark for Admin Portal */}
      {variant === 'portal' && (
        <div className="hardware-portal-watermark">
          <svg
            className="hw-silhouette hw-portal-chip"
            viewBox="0 0 220 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="52" y="52" width="116" height="116" rx="20" stroke="currentColor" strokeWidth="1.5" />
            <rect x="70" y="70" width="80" height="80" rx="12" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.7" />
            <path
              d="M80 28V52M110 28V52M140 28V52M80 168V192M110 168V192M140 168V192M28 80H52M28 110H52M28 140H52M168 80H192M168 110H192M168 140H192"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* 5. Gentle Interactive Studio Cursor Light */}
      <div className="ambient-spotlight" />

      {/* 6. Crisp Top Horizon Hairline */}
      <div className="ambient-top-beam" />
    </div>
  );
};
