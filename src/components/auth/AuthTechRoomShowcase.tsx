import React, { useEffect, useRef } from 'react';
import { ShieldCheck, Sparkles, Cpu } from 'lucide-react';

/**
 * Hand-crafted Animated Editorial Vector Showcase:
 * A modern daylight tech room packed with flagship devices + a university student
 * actively typing at a dual-display desk setup.
 *
 * - 100% clean editorial vector illustration (zero AI plastic look)
 * - Genuinely animated: typing hands, head sway, blinking eyes, scrolling code/UI on monitor,
 *   live MagSafe phone charging pulse, smartwatch ring spin, speaker pulse, drifting clouds
 * - Smooth mouse parallax + React.memo (zero flicker on AuthPage tab switch)
 */
const AuthTechRoomShowcaseInner: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId: number | null = null;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
    };

    const handleLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const tick = () => {
      if (!document.hidden) {
        curX += (targetX - curX) * 0.08;
        curY += (targetY - curY) * 0.08;
        el.style.setProperty('--rx', curX.toFixed(4));
        el.style.setProperty('--ry', curY.toFixed(4));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    el.addEventListener('pointermove', handleMove, { passive: true });
    el.addEventListener('pointerleave', handleLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={cardRef}
      className="auth-room-card relative w-full overflow-hidden rounded-[24px] lg:rounded-[28px] border border-hairline-soft dark:border-slate-700/70 bg-[#eef5fe] dark:bg-[#0b162b] select-none"
    >
      {/* Animated Editorial Tech Room Scene */}
      <div className="relative w-full aspect-[16/11] sm:aspect-[16/10] lg:aspect-auto lg:h-[580px] xl:h-[610px] overflow-hidden">
        <svg
          viewBox="0 0 760 560"
          preserveAspectRatio="xMidYMid slice"
          className="auth-room-svg w-full h-full block"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="ngWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5f9ff" />
              <stop offset="100%" stopColor="#e2eefc" />
            </linearGradient>
            <linearGradient id="ngSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#e0f2fe" />
            </linearGradient>
            <linearGradient id="ngMonitorScreen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081a38" />
              <stop offset="60%" stopColor="#0c2d63" />
              <stop offset="100%" stopColor="#0052cc" />
            </linearGradient>
            <linearGradient id="ngLedGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0064e0" stopOpacity="0.05" />
              <stop offset="50%" stopColor="#0091ff" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0064e0" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="ngDeskTop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#dbe6f4" />
            </linearGradient>
            <linearGradient id="ngHoodie" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="100%" stopColor="#0064e0" />
            </linearGradient>
            <clipPath id="ngWindowClip">
              <rect x="46" y="42" width="184" height="224" rx="14" />
            </clipPath>
            <clipPath id="ngScreenClip">
              <rect x="278" y="182" width="218" height="122" rx="6" />
            </clipPath>
          </defs>

          {/* ==================== LAYER 1: ROOM ARCHITECTURE (Back Parallax) ==================== */}
          <g className="room-layer-back">
            {/* Back Wall */}
            <rect x="0" y="0" width="760" height="560" fill="url(#ngWallGrad)" />
            {/* Subtle Architectural Wall Paneling Lines */}
            <line x1="252" y1="0" x2="252" y2="380" stroke="#d4e3f6" strokeWidth="1.5" />
            <line x1="540" y1="0" x2="540" y2="380" stroke="#d4e3f6" strokeWidth="1.5" />
            {/* Soft Cobalt Ambient LED Backlight Strip Behind Desk */}
            <rect x="230" y="295" width="380" height="54" rx="27" fill="url(#ngLedGlow)" className="room-led-breathe" />

            {/* Daylight Window (Left) */}
            <rect x="40" y="36" width="196" height="236" rx="18" fill="#ffffff" stroke="#c8daf0" strokeWidth="2" />
            <g clipPath="url(#ngWindowClip)">
              <rect x="46" y="42" width="184" height="224" fill="url(#ngSkyGrad)" />
              {/* Drifting Clouds Outside Window */}
              <g className="room-cloud-1">
                <ellipse cx="100" cy="96" rx="34" ry="13" fill="#ffffff" fillOpacity="0.92" />
                <ellipse cx="118" cy="90" rx="22" ry="11" fill="#ffffff" fillOpacity="0.95" />
              </g>
              <g className="room-cloud-2">
                <ellipse cx="182" cy="146" rx="30" ry="11" fill="#ffffff" fillOpacity="0.85" />
                <ellipse cx="166" cy="142" rx="18" ry="9" fill="#ffffff" fillOpacity="0.9" />
              </g>
              {/* Soft Distant City Tech Skyline */}
              <rect x="52" y="214" width="28" height="54" rx="2" fill="#93c5fd" fillOpacity="0.45" />
              <rect x="86" y="196" width="34" height="72" rx="2" fill="#93c5fd" fillOpacity="0.55" />
              <rect x="128" y="208" width="26" height="60" rx="2" fill="#93c5fd" fillOpacity="0.45" />
              <rect x="160" y="186" width="38" height="82" rx="2" fill="#60a5fa" fillOpacity="0.4" />
              <rect x="204" y="212" width="26" height="56" rx="2" fill="#93c5fd" fillOpacity="0.45" />
              {/* Window Mullions */}
              <line x1="138" y1="42" x2="138" y2="266" stroke="#ffffff" strokeWidth="4" />
              <line x1="46" y1="168" x2="230" y2="168" stroke="#ffffff" strokeWidth="4" />
            </g>

            {/* Floating Tech Shelves (Upper Right & Center) */}
            {/* Shelf 1 */}
            <rect x="282" y="108" width="212" height="10" rx="5" fill="#ffffff" stroke="#c8daf0" strokeWidth="1.5" />
            <rect x="288" y="118" width="200" height="4" rx="2" fill="#0091ff" fillOpacity="0.28" className="room-led-breathe" />
            {/* Flagship Smartphone Box + Camera Lens + Mini Plant on Shelf 1 */}
            <rect x="300" y="64" width="30" height="44" rx="5" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="308" y="74" width="14" height="24" rx="3" fill="#0064e0" fillOpacity="0.16" stroke="#0064e0" strokeWidth="1.2" />
            <rect x="342" y="72" width="46" height="36" rx="6" fill="#0f172a" />
            <circle cx="365" cy="90" r="11" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="365" cy="90" r="5" fill="#0091ff" />
            {/* Potted Desk Plant */}
            <rect x="442" y="84" width="28" height="24" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
            <path d="M456 84 C446 68 440 60 448 56 C454 64 456 72 456 84 Z" fill="#10b981" />
            <path d="M456 84 C466 66 474 60 468 54 C460 62 458 72 456 84 Z" fill="#059669" />
            <path d="M456 84 C456 64 454 52 459 48 C462 56 460 70 456 84 Z" fill="#34d399" />

            {/* Shelf 2 (Right) */}
            <rect x="536" y="138" width="182" height="10" rx="5" fill="#ffffff" stroke="#c8daf0" strokeWidth="1.5" />
            <rect x="542" y="148" width="170" height="4" rx="2" fill="#0064e0" fillOpacity="0.25" className="room-led-breathe" />
            {/* VR Headset + Headphones Stand on Shelf 2 */}
            <rect x="556" y="102" width="56" height="36" rx="14" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
            <rect x="562" y="110" width="44" height="20" rx="8" fill="#0f172a" />
            <path d="M570 120 H598" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
            {/* Headphone Stand */}
            <path d="M664 138 V100" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="650" y="134" width="28" height="4" rx="2" fill="#64748b" />
            <path d="M648 118 C648 98 680 98 680 118" stroke="#0064e0" strokeWidth="4" strokeLinecap="round" />
            <rect x="644" y="114" width="9" height="16" rx="4.5" fill="#1e293b" />
            <rect x="675" y="114" width="9" height="16" rx="4.5" fill="#1e293b" />
          </g>

          {/* ==================== LAYER 2: DESK & TECH ECOSYSTEM (Mid Parallax) ==================== */}
          <g className="room-layer-mid">
            {/* Desk Surface */}
            <rect x="28" y="346" width="704" height="22" rx="8" fill="url(#ngDeskTop)" stroke="#c2d6ee" strokeWidth="1.8" />
            <rect x="52" y="368" width="16" height="192" fill="#cbd5e1" />
            <rect x="692" y="368" width="16" height="192" fill="#cbd5e1" />
            {/* Desk Mat */}
            <rect x="192" y="342" width="388" height="6" rx="3" fill="#0f172a" fillOpacity="0.82" />

            {/* Left Studio Monitor Speaker (Subtle Bass Pulse) */}
            <rect x="116" y="256" width="54" height="90" rx="10" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
            <circle cx="143" cy="282" r="10" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="143" cy="316" r="16" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" className="room-speaker-pulse" />
            <circle cx="143" cy="316" r="5" fill="#38bdf8" />

            {/* Right Studio Monitor Speaker */}
            <rect x="606" y="256" width="54" height="90" rx="10" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
            <circle cx="633" cy="282" r="10" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="633" cy="316" r="16" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" className="room-speaker-pulse" />
            <circle cx="633" cy="316" r="5" fill="#38bdf8" />

            {/* ULTRAWIDE CURVED MONITOR (Animated Live Code & UI) */}
            <rect x="372" y="312" width="30" height="34" rx="4" fill="#94a3b8" />
            <rect x="342" y="340" width="90" height="6" rx="3" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
            <rect x="270" y="174" width="234" height="138" rx="12" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
            <g clipPath="url(#ngScreenClip)">
              <rect x="278" y="182" width="218" height="122" fill="url(#ngMonitorScreen)" />
              {/* Top Window Dots */}
              <circle cx="292" cy="194" r="3" fill="#38bdf8" />
              <circle cx="302" cy="194" r="3" fill="#60a5fa" />
              <circle cx="312" cy="194" r="3" fill="#93c5fd" />
              {/* Animated Scrolling Code / Tech Dashboard Bars */}
              <g className="room-code-scroll">
                <rect x="292" y="210" width="68" height="6" rx="3" fill="#38bdf8" />
                <rect x="368" y="210" width="42" height="6" rx="3" fill="#93c5fd" fillOpacity="0.6" />
                <rect x="292" y="224" width="96" height="5" rx="2.5" fill="#e0f2fe" fillOpacity="0.7" />
                <rect x="304" y="236" width="76" height="5" rx="2.5" fill="#60a5fa" fillOpacity="0.8" />
                <rect x="304" y="248" width="54" height="5" rx="2.5" fill="#38bdf8" fillOpacity="0.85" />
                <rect x="292" y="262" width="84" height="5" rx="2.5" fill="#e0f2fe" fillOpacity="0.65" />
                <rect x="304" y="274" width="64" height="5" rx="2.5" fill="#0091ff" />
                <rect x="374" y="274" width="6" height="8" rx="1.5" fill="#ffffff" className="room-cursor-blink" />
              </g>
              {/* Right Mini Telemetry Widget inside Monitor */}
              <rect x="424" y="206" width="60" height="84" rx="8" fill="#ffffff" fillOpacity="0.09" stroke="#38bdf8" strokeOpacity="0.3" strokeWidth="1" />
              <circle cx="454" cy="236" r="15" stroke="#38bdf8" strokeWidth="3" strokeDasharray="64 30" className="room-ring-spin" />
              <rect x="436" y="262" width="36" height="5" rx="2.5" fill="#bae6fd" fillOpacity="0.8" />
              <rect x="442" y="272" width="24" height="4" rx="2" fill="#60a5fa" fillOpacity="0.65" />
            </g>

            {/* Flagship Smartphone on MagSafe Stand (Left of Monitor) */}
            <path d="M214 346 L220 318 H234 L240 346 Z" fill="#cbd5e1" />
            <rect x="205" y="266" width="44" height="72" rx="10" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
            <rect x="209" y="270" width="36" height="64" rx="7" fill="#0c2454" />
            <rect x="220" y="273" width="14" height="3.5" rx="1.75" fill="#050b16" />
            {/* Animated MagSafe Charging Pulse Ring */}
            <circle cx="227" cy="302" r="10" stroke="#38bdf8" strokeWidth="2" className="room-charge-pulse" />
            <path d="M228 296 L224 303 H227.5 L226.5 308 L230.5 301 H227 Z" fill="#ffffff" />

            {/* Pro Tablet + Stylus on Desk (Right of Monitor) */}
            <rect x="518" y="268" width="72" height="54" rx="8" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" transform="rotate(6 554 295)" />
            <rect x="523" y="273" width="62" height="44" rx="5" fill="#0064e0" fillOpacity="0.85" transform="rotate(6 554 295)" />
            <path d="M532 298 Q550 280 574 294" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" />

            {/* Smartwatch on Charging Dock (Far Left of Desk) */}
            <rect x="64" y="336" width="36" height="10" rx="5" fill="#cbd5e1" />
            <rect x="70" y="302" width="24" height="34" rx="7" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="82" cy="319" r="7" stroke="#0091ff" strokeWidth="2.2" strokeDasharray="32 14" className="room-ring-spin" />

            {/* Wireless Earbuds Case (Far Right of Desk) */}
            <rect x="676" y="322" width="32" height="24" rx="8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
            <line x1="676" y1="331" x2="708" y2="331" stroke="#cbd5e1" strokeWidth="1.2" />
            <circle cx="692" cy="338" r="2.2" fill="#0091ff" className="room-cursor-blink" />
          </g>

          {/* ==================== LAYER 3: UNIVERSITY STUDENT TYPING (Front Parallax) ==================== */}
          <g className="room-layer-front">
            {/* Ergonomic Desk Chair Backrest behind Student */}
            <rect x="304" y="378" width="152" height="148" rx="34" fill="#1e293b" />
            <rect x="316" y="390" width="128" height="124" rx="26" fill="#334155" />

            {/* Student Torso & Shoulders (Gentle Breathing Motion) */}
            <g className="room-student-body">
              {/* Hoodie Body */}
              <path
                d="M286 520 C292 436 318 398 380 398 C442 398 468 436 474 520 Z"
                fill="url(#ngHoodie)"
              />
              {/* Hoodie Collar / Strings */}
              <path d="M350 404 Q380 424 410 404" stroke="#93c5fd" strokeWidth="3" strokeLinecap="round" />
              <line x1="366" y1="416" x2="364" y2="444" stroke="#dbeafe" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="394" y1="416" x2="396" y2="444" stroke="#dbeafe" strokeWidth="2.2" strokeLinecap="round" />

              {/* Head + Hair + Headphones + Blinking Eyes (Subtle Natural Nod) */}
              <g className="room-student-head">
                {/* Neck */}
                <rect x="366" y="374" width="28" height="28" rx="10" fill="#f3c6a5" />
                {/* Face */}
                <rect x="344" y="310" width="72" height="76" rx="32" fill="#fad4b8" />
                {/* Modern Styled Hair */}
                <path
                  d="M342 342 C340 308 358 294 382 294 C408 294 422 310 418 342 C412 326 396 320 380 322 C362 324 350 330 342 342 Z"
                  fill="#0f172a"
                />
                {/* Headphones Band & Earcups */}
                <path d="M340 346 C340 296 420 296 420 346" stroke="#0064e0" strokeWidth="5.5" strokeLinecap="round" />
                <rect x="334" y="338" width="12" height="26" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                <rect x="414" y="338" width="12" height="26" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />

                {/* Eyes (Subtle Blink) & Cheerful Focus Expression */}
                <g className="room-eyes-blink">
                  <circle cx="366" cy="348" r="3.4" fill="#0f172a" />
                  <circle cx="394" cy="348" r="3.4" fill="#0f172a" />
                </g>
                {/* Glasses (Modern Tech Student Vibe) */}
                <rect x="354" y="339" width="22" height="17" rx="6" stroke="#1e293b" strokeWidth="2" fill="#ffffff" fillOpacity="0.18" />
                <rect x="384" y="339" width="22" height="17" rx="6" stroke="#1e293b" strokeWidth="2" fill="#ffffff" fillOpacity="0.18" />
                <line x1="376" y1="347" x2="384" y2="347" stroke="#1e293b" strokeWidth="2" />
                {/* Warm Smile */}
                <path d="M372 367 Q380 374 388 367" stroke="#9a5b3c" strokeWidth="2.2" strokeLinecap="round" />
              </g>

              {/* Left & Right Arms + Typing Hands (Animated!) */}
              <g className="room-hand-left">
                <path d="M308 444 Q314 396 346 376" stroke="#1d4ed8" strokeWidth="22" strokeLinecap="round" />
                <circle cx="350" cy="374" r="10" fill="#fad4b8" />
              </g>
              <g className="room-hand-right">
                <path d="M452 444 Q446 396 414 376" stroke="#0064e0" strokeWidth="22" strokeLinecap="round" />
                <circle cx="410" cy="374" r="10" fill="#fad4b8" />
              </g>
            </g>

            {/* Open Flagship Silver Laptop in Foreground (Student Typing On It!) */}
            <path d="M312 396 H448 L458 410 H302 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="320" y="344" width="120" height="54" rx="7" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.8" />
            {/* Glowing NextGen Emblem on Laptop Lid */}
            <circle cx="380" cy="371" r="9" fill="#0064e0" fillOpacity="0.16" />
            <circle cx="380" cy="371" r="4.5" fill="#0064e0" />
          </g>
        </svg>

        {/* Soft bottom readability gradient */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-40 bg-gradient-to-t from-[#081a38]/85 via-[#081a38]/35 to-transparent" />

        {/* Top-Left Brand Pill */}
        <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/85 backdrop-blur-md border border-hairline-soft dark:border-slate-700/70 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-[#0064e0]" />
          <span className="text-[11px] font-bold tracking-tight text-ink-deep dark:text-white">
            NextGen Smart Tech
          </span>
        </div>

        {/* Bottom Editorial Caption & Ecosystem Trust Highlights */}
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white space-y-2">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-xl lg:text-2xl font-semibold tracking-tight leading-snug text-white">
              Không gian công nghệ cho thế hệ trẻ
            </h2>
            <p className="hidden sm:block text-xs lg:text-sm text-sky-100/90 max-w-md leading-relaxed">
              Hệ sinh thái smartphone, laptop, tablet và phụ kiện chính hãng dành cho học tập, sáng tạo và làm việc.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white">
              <ShieldCheck size={12} className="text-sky-300" />
              Chính hãng 100%
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white">
              <Cpu size={12} className="text-sky-300" />
              Hệ sinh thái Flagship
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white">
              <Sparkles size={12} className="text-sky-300" />
              Ưu đãi sinh viên
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthTechRoomShowcase = React.memo(AuthTechRoomShowcaseInner);
