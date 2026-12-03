import React, { useEffect, useRef, useState } from 'react';

export interface SlideToPayButtonProps {
  label?: string;
  submittingLabel?: string;
  doneLabel?: string;
  disabled?: boolean;
  isSubmitting?: boolean;
  onConfirm: () => void;
  className?: string;
}

const THUMB_SIZE = 50;
const TRACK_PAD = 4;
const DONE_WIDTH = 216;

const STYLES = `
.ng-s462{--s462-accent:#0A66FF;--s462-mint:#119C72;--s462-ink-on:#FFFFFF;--s462-ease:cubic-bezier(.2,.8,.2,1);--s462-spring:cubic-bezier(.34,1.45,.64,1);position:relative;width:100%;display:grid;place-items:center}
.dark .ng-s462{--s462-accent:#3B82F6;--s462-mint:#10B981}
.ng-s462-tr{position:relative;width:100%;height:58px;border-radius:999px;background:#EEF2F7;box-shadow:inset 0 1px 3px rgba(15,23,42,.12),inset 0 0 0 1px rgba(15,23,42,.08);transition:width .62s cubic-bezier(.34,1.32,.5,1),background-color .35s var(--s462-ease),box-shadow .35s var(--s462-ease);touch-action:none;user-select:none;-webkit-user-select:none}
.dark .ng-s462-tr{background:#1A2234;box-shadow:inset 0 1px 3px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.1)}
.ng-s462-fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--s462-x,0px) + 58px);max-width:100%;border-radius:inherit;background:color-mix(in srgb,var(--s462-accent) 18%,transparent);pointer-events:none}
.ng-s462-lb{position:absolute;inset:0;display:grid;place-items:center;padding-left:50px;padding-right:16px;font-size:12.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;pointer-events:none}
.ng-s462-sh{color:#64748B;background:linear-gradient(100deg,#64748B 40%,#0F172A 50%,#64748B 60%) 0 0/300% 100% no-repeat;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:ng-s462-sh 2.6s linear infinite;opacity:calc(1 - var(--s462-p,0) * 1.7);transform:translateX(calc(var(--s462-p,0) * 16px));transition:opacity .3s var(--s462-ease)}
.dark .ng-s462-sh{color:#94A3B8;background:linear-gradient(100deg,#94A3B8 40%,#F8FAFC 50%,#94A3B8 60%) 0 0/300% 100% no-repeat;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
@keyframes ng-s462-sh{0%{background-position:100% 0}70%,100%{background-position:0 0}}
.ng-s462-ok{padding:0 54px 0 18px;color:var(--s462-ink-on);opacity:0;transform:translateY(6px);filter:blur(3px);transition:opacity .25s var(--s462-ease),transform .45s var(--s462-spring),filter .25s var(--s462-ease)}
.ng-s462-th{position:absolute;left:4px;top:4px;width:50px;height:50px;border-radius:50%;display:grid;place-items:center;background:var(--s462-accent);color:var(--s462-ink-on);box-shadow:0 1px 0 rgba(255,255,255,.25) inset,0 8px 16px -8px var(--s462-accent),0 2px 4px -1px rgba(15,23,42,.22);transform-origin:0 50%;transform:translateX(var(--s462-x,0px)) scale(var(--s462-qx,1),var(--s462-qy,1));cursor:grab;touch-action:none;transition:background-color .35s var(--s462-ease),color .35s var(--s462-ease),box-shadow .35s var(--s462-ease)}
.ng-s462-th:active{cursor:grabbing}
.ng-s462-th:focus-visible{outline:2px solid var(--s462-accent);outline-offset:3px}
.ng-s462-th svg{position:absolute;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transition:opacity .2s var(--s462-ease),transform .45s var(--s462-spring)}
.ng-s462-ar{animation:ng-s462-nd 2.6s var(--s462-ease) infinite}
.ng-s462-ar path+path{opacity:.45}
@keyframes ng-s462-nd{0%,55%,100%{transform:translateX(0)}70%{transform:translateX(3px)}}
.ng-s462-ck{opacity:0;transform:scale(.5) rotate(-20deg)}
.ng-s462-ck path{stroke-dasharray:22;stroke-dashoffset:22;transition:stroke-dashoffset .4s var(--s462-ease) .28s}
.ng-s462.is-run .ng-s462-th{transition:none}
.ng-s462.is-done .ng-s462-tr{width:216px;background:var(--s462-mint);box-shadow:inset 0 0 0 1px transparent,0 12px 26px -14px var(--s462-mint)}
.ng-s462.is-done .ng-s462-fill{opacity:0;transition:opacity .2s}
.ng-s462.is-done .ng-s462-sh{opacity:0;transition-duration:.15s}
.ng-s462.is-done .ng-s462-ok{opacity:1;transform:none;filter:none;transition-delay:.22s}
.ng-s462.is-done .ng-s462-th{background:rgba(255,255,255,.22);color:var(--s462-ink-on);box-shadow:none;cursor:default;transition:transform .62s cubic-bezier(.34,1.32,.5,1),background-color .35s var(--s462-ease),color .35s var(--s462-ease),box-shadow .35s var(--s462-ease)}
.ng-s462.is-done .ng-s462-ar{opacity:0;transform:scale(.5)}
.ng-s462.is-done .ng-s462-ck{opacity:1;transform:none;transition-delay:.18s}
.ng-s462.is-done .ng-s462-ck path{stroke-dashoffset:0}
.ng-s462.is-back .ng-s462-th{transition:transform .62s cubic-bezier(.34,1.32,.5,1),background-color .35s var(--s462-ease),color .35s var(--s462-ease),box-shadow .35s var(--s462-ease)}
.ng-s462.is-disabled{opacity:.55;pointer-events:none}
.ng-s462-ring{position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 0 2px var(--s462-mint);opacity:0;pointer-events:none}
.ng-s462.is-done .ng-s462-ring{animation:ng-s462-ring .8s var(--s462-ease) .35s}
@keyframes ng-s462-ring{0%{opacity:.6;transform:scale(1)}100%{opacity:0;transform:scale(1.25,1.8)}}
@media (prefers-reduced-motion:reduce){
  .ng-s462,.ng-s462 *{animation-duration:.001ms!important;transition-duration:.001ms!important}
}
`;

export const SlideToPayButton: React.FC<SlideToPayButtonProps> = ({
  label = 'Trượt để xác nhận đặt hàng',
  submittingLabel = 'Đang tạo đơn...',
  doneLabel = 'Đã xác nhận',
  disabled = false,
  isSubmitting = false,
  onConfirm,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const [isDone, setIsDone] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [ariaValue, setAriaValue] = useState(0);

  const stateRef = useRef({
    max: 240,
    x: 0,
    v: 0,
    target: 0,
    raf: 0,
    done: false,
    drag: null as null | { x0: number; b: number; lx: number; lt: number; vel: number },
    tIdle: 0,
    tReset: 0,
    reduced: false,
  });

  const paint = (xr: number) => {
    const root = rootRef.current;
    const thumb = thumbRef.current;
    const s = stateRef.current;
    if (!root || !thumb) return;
    const max = Math.max(1, s.max);
    const px = Math.max(0, Math.min(max, xr));
    const q = Math.min(0.16, Math.max(0, -xr) / 36);
    const p = px / max;
    root.style.setProperty('--s462-x', `${px.toFixed(2)}px`);
    root.style.setProperty('--s462-p', p.toFixed(3));
    thumb.style.setProperty('--s462-qx', (1 - q).toFixed(3));
    thumb.style.setProperty('--s462-qy', (1 + q * 0.5).toFixed(3));
    setAriaValue(Math.round(p * 100));
  };

  const resetSlider = () => {
    const s = stateRef.current;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.done = false;
    s.x = 0;
    s.v = 0;
    s.target = 0;
    setIsDone(false);
    setIsDragging(false);
    setIsResetting(true);
    paint(0);
    window.clearTimeout(s.tReset);
    s.tReset = window.setTimeout(() => {
      setIsResetting(false);
    }, s.reduced ? 0 : 650);
  };

  const finish = () => {
    const s = stateRef.current;
    if (s.done) return;
    s.done = true;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    setIsDragging(false);
    setIsDone(true);
    s.x = Math.max(0, DONE_WIDTH - THUMB_SIZE - TRACK_PAD * 2);
    paint(s.x);
    onConfirmRef.current();
  };

  const go = (t: number) => {
    const s = stateRef.current;
    s.target = t;
    if (s.reduced) {
      s.x = t;
      s.v = 0;
      paint(t);
      if (t >= s.max && !s.done && !s.drag) finish();
      return;
    }
    if (!s.raf) {
      const frame = () => {
        s.raf = 0;
        if (!rootRef.current) return;
        for (let i = 0; i < 4; i++) {
          const a = 260 * (s.target - s.x) - 15 * s.v;
          s.v += a / 240;
          s.x += s.v / 240;
        }
        paint(s.x);
        if (s.target >= s.max && !s.drag && !s.done && s.x >= s.max - 0.5) {
          finish();
          return;
        }
        if (Math.abs(s.target - s.x) < 0.05 && Math.abs(s.v) < 0.05) {
          s.x = s.target;
          s.v = 0;
          paint(s.x);
          if (s.target >= s.max && !s.done && !s.drag) finish();
          return;
        }
        s.raf = requestAnimationFrame(frame);
      };
      s.raf = requestAnimationFrame(frame);
    }
  };

  // Measure track width dynamically so it fits any container width
  useEffect(() => {
    const s = stateRef.current;
    s.reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const updateMax = () => {
      const tr = trackRef.current;
      if (!tr || s.done) return;
      const w = tr.offsetWidth || 280;
      s.max = Math.max(60, w - THUMB_SIZE - TRACK_PAD * 2);
      paint(s.x);
    };
    updateMax();
    if (typeof ResizeObserver === 'undefined' || !trackRef.current) return;
    const ro = new ResizeObserver(updateMax);
    ro.observe(trackRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      window.clearTimeout(s.tIdle);
      window.clearTimeout(s.tReset);
    };
  }, []);

  // If checkout validation/API fails and we remain on page without submitting, reset slider smoothly
  useEffect(() => {
    if (!isDone || isSubmitting) return;
    const timer = window.setTimeout(() => {
      if (stateRef.current.done) {
        resetSlider();
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [isDone, isSubmitting]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (e.button !== 0 || s.done || disabled || isSubmitting) return;
    s.drag = {
      x0: e.clientX,
      b: s.x,
      lx: e.clientX,
      lt: performance.now(),
      vel: 0,
    };
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.v = 0;
    setIsDragging(true);
    window.clearTimeout(s.tIdle);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (!s.drag) return;
    const now = performance.now();
    const dt = Math.max(1, now - s.drag.lt);
    s.drag.vel = s.drag.vel * 0.6 + ((e.clientX - s.drag.lx) / dt) * 0.4;
    s.drag.lx = e.clientX;
    s.drag.lt = now;
    const raw = s.drag.b + (e.clientX - s.drag.x0);
    s.x = raw < 0 ? raw * 0.25 : raw > s.max ? s.max + (raw - s.max) * 0.15 : raw;
    paint(s.x);
    if (raw >= s.max) {
      s.drag = null;
      s.target = s.x;
      go(s.max);
    }
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.drag) return;
    const fling = s.drag.vel * 160;
    s.drag = null;
    setIsDragging(false);
    if (s.x + fling >= s.max * 0.88) {
      go(s.max);
    } else {
      go(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (s.done || disabled || isSubmitting) return;
    const step = s.max / 4;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'End') {
      e.preventDefault();
      go(s.max);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      go(Math.min(s.max, s.target + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'Home') {
      e.preventDefault();
      go(e.key === 'Home' ? 0 : Math.max(0, s.target - step));
    } else {
      return;
    }
    window.clearTimeout(s.tIdle);
    s.tIdle = window.setTimeout(() => {
      if (!s.done && s.target < s.max) go(0);
    }, 1600);
  };

  return (
    <div
      ref={rootRef}
      className={`ng-s462 ${isDragging ? 'is-run' : ''} ${isDone ? 'is-done' : ''} ${isResetting ? 'is-back' : ''} ${disabled ? 'is-disabled' : ''} ${className}`}
    >
      <style>{STYLES}</style>
      <div ref={trackRef} className="ng-s462-tr">
        <i className="ng-s462-fill" />
        <span className="ng-s462-lb ng-s462-sh" aria-hidden="true">
          {label}
        </span>
        <span className="ng-s462-lb ng-s462-ok" aria-hidden="true">
          {isSubmitting ? submittingLabel : doneLabel}
        </span>
        <div
          ref={thumbRef}
          className="ng-s462-th"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={ariaValue}
          aria-valuetext={isDone ? (isSubmitting ? submittingLabel : doneLabel) : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          <svg className="ng-s462-ar" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
            <path d="m4 7 5 5-5 5" transform="translate(-1 0)" />
          </svg>
          <svg className="ng-s462-ck" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5.5 12.5 4.5 4.5 8.5-9.5" />
          </svg>
        </div>
        <i className="ng-s462-ring" />
      </div>
      <p className="sr-only" role="status">
        {isDone ? (isSubmitting ? submittingLabel : doneLabel) : ''}
      </p>
    </div>
  );
};
