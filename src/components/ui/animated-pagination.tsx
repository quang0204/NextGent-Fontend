import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface AnimatedPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
  className?: string;
}

type SlotValue = number | '';

const STYLES = `
.ng-p449{--p449-ease:cubic-bezier(.2,.8,.2,1);--p449-spring:cubic-bezier(.34,1.45,.64,1);display:inline-flex;align-items:center}
.ng-p449-nav{display:inline-flex;align-items:center;gap:4px;padding:4px;border-radius:14px;background:var(--bg-canvas,#FFFFFF);box-shadow:inset 0 0 0 1px rgba(15,23,42,.1),0 8px 22px -16px rgba(15,23,42,.35)}
.dark .ng-p449-nav{background:#111927;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 10px 26px -18px rgba(0,0,0,.7)}
.ng-p449-ar{width:32px;height:34px;display:grid;place-items:center;border:0;border-radius:10px;background:none;color:var(--text-charcoal,#475569);cursor:pointer;transition:background-color .2s,color .2s,opacity .25s,transform .35s var(--p449-spring)}
.ng-p449-ar:hover:not(:disabled){background:rgba(15,23,42,.06);color:#0F172A}
.dark .ng-p449-ar{color:#94A3B8}
.dark .ng-p449-ar:hover:not(:disabled){background:rgba(255,255,255,.08);color:#F8FAFC}
.ng-p449-ar:active:not(:disabled){transform:scale(.9)}
.ng-p449-ar:disabled{opacity:.3;cursor:default}
.ng-p449-ar svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ng-p449 button:focus-visible{outline:2px solid #2563EB;outline-offset:1px}
.ng-p449-sl{position:relative;display:grid;gap:2px}
.ng-p449-pill{position:absolute;left:0;top:0;width:32px;height:34px;border-radius:10px;background:#0F172A;transform:translateX(var(--x,0px));transition:transform .55s var(--p449-spring);pointer-events:none}
.dark .ng-p449-pill{background:#F8FAFC}
.ng-p449-pill.is-sq{animation:ng-p449-sq .55s var(--p449-ease)}
@keyframes ng-p449-sq{35%{scale:1.22 .9}}
.ng-p449-n{position:relative;width:32px;height:34px;padding:0;border:0;border-radius:10px;background:none;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;color:#475569;overflow:hidden;cursor:pointer;transition:color .3s,background-color .2s}
.dark .ng-p449-n{color:#94A3B8}
.ng-p449-n:hover:not(.is-dots):not([aria-current]){background:rgba(15,23,42,.06);color:#0F172A}
.dark .ng-p449-n:hover:not(.is-dots):not([aria-current]){background:rgba(255,255,255,.08);color:#F8FAFC}
.ng-p449-n[aria-current]{color:#FFFFFF}
.dark .ng-p449-n[aria-current]{color:#0F172A}
.ng-p449-n.is-dots{cursor:default;color:#94A3B8}
.ng-p449-n span{position:absolute;inset:0;display:grid;place-items:center}
.ng-p449-n span.is-in{animation:ng-p449-in .4s var(--p449-spring)}
.ng-p449-n span.is-out{animation:ng-p449-out .3s var(--p449-ease) forwards}
.ng-p449-n.is-back span.is-in{animation-name:ng-p449-in-b}
.ng-p449-n.is-back span.is-out{animation-name:ng-p449-out-b}
@keyframes ng-p449-in{from{transform:translateY(22px);opacity:0}}
@keyframes ng-p449-out{to{transform:translateY(-22px);opacity:0}}
@keyframes ng-p449-in-b{from{transform:translateY(-22px);opacity:0}}
@keyframes ng-p449-out-b{to{transform:translateY(22px);opacity:0}}
@media (prefers-reduced-motion:reduce){
  .ng-p449,.ng-p449 *{animation-duration:.001ms!important;transition-duration:.001ms!important}
}
`;

function computeSlots(cur: number, total: number): SlotValue[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (cur <= 4) return [1, 2, 3, 4, 5, '', total];
  if (cur >= total - 3) return [1, '', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '', cur - 1, cur, cur + 1, '', total];
}

interface SlotAnim {
  curr: string;
  prev: string | null;
  back: boolean;
  seq: number;
}

export const AnimatedPagination: React.FC<AnimatedPaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  ariaLabel = 'Phân trang',
  className = '',
}) => {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, currentPage), safeTotal);
  const slots = useMemo(() => computeSlots(safePage, safeTotal), [safePage, safeTotal]);

  const prevPageRef = useRef(safePage);
  const prevSlotsRef = useRef<string[]>(slots.map((v) => (v === '' ? '…' : String(v))));
  const pillRef = useRef<HTMLSpanElement | null>(null);

  const [slotAnims, setSlotAnims] = useState<SlotAnim[]>(() =>
    slots.map((v) => ({
      curr: v === '' ? '…' : String(v),
      prev: null,
      back: false,
      seq: 0,
    })),
  );

  useEffect(() => {
    const back = safePage < prevPageRef.current;
    const pageChanged = safePage !== prevPageRef.current;
    prevPageRef.current = safePage;

    if (pageChanged && pillRef.current) {
      pillRef.current.classList.remove('is-sq');
      void pillRef.current.offsetWidth;
      pillRef.current.classList.add('is-sq');
    }

    const nextTexts = slots.map((v) => (v === '' ? '…' : String(v)));
    const prevTexts = prevSlotsRef.current;

    if (prevTexts.length !== nextTexts.length) {
      prevSlotsRef.current = nextTexts;
      setSlotAnims(
        nextTexts.map((txt) => ({ curr: txt, prev: null, back: false, seq: 0 })),
      );
      return;
    }

    let changed = false;
    setSlotAnims((old) =>
      nextTexts.map((txt, idx) => {
        const prevTxt = prevTexts[idx];
        if (prevTxt === txt) return old[idx] ?? { curr: txt, prev: null, back: false, seq: 0 };
        changed = true;
        return {
          curr: txt,
          prev: prevTxt,
          back,
          seq: (old[idx]?.seq ?? 0) + 1,
        };
      }),
    );
    prevSlotsRef.current = nextTexts;

    if (changed) {
      const timer = window.setTimeout(() => {
        setSlotAnims((old) => old.map((item) => (item.prev !== null ? { ...item, prev: null } : item)));
      }, 340);
      return () => window.clearTimeout(timer);
    }
  }, [safePage, slots]);

  const activeIndex = Math.max(0, slots.indexOf(safePage));
  const pillX = activeIndex * 34;

  const go = (target: number) => {
    const clamped = Math.max(1, Math.min(safeTotal, target));
    if (clamped !== safePage) {
      onPageChange(clamped);
    }
  };

  return (
    <div className={`ng-p449 ${className}`}>
      <style>{STYLES}</style>
      <nav className="ng-p449-nav" aria-label={ariaLabel}>
        <button
          type="button"
          className="ng-p449-ar"
          disabled={safePage === 1}
          aria-label="Trang trước"
          title="Trang trước"
          onClick={() => go(safePage - 1)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
        </button>

        <div
          className="ng-p449-sl"
          style={{ gridTemplateColumns: `repeat(${slots.length}, 32px)` }}
        >
          <span
            ref={pillRef}
            className="ng-p449-pill"
            aria-hidden="true"
            style={{ '--x': `${pillX}px` } as React.CSSProperties}
          />
          {slots.map((v, idx) => {
            const anim = slotAnims[idx] ?? {
              curr: v === '' ? '…' : String(v),
              prev: null,
              back: false,
              seq: 0,
            };
            const isDots = v === '';
            const isCurrent = v === safePage;
            return (
              <button
                key={idx}
                type="button"
                className={`ng-p449-n ${isDots ? 'is-dots' : ''} ${anim.back ? 'is-back' : ''}`}
                aria-hidden={isDots || undefined}
                tabIndex={isDots ? -1 : 0}
                aria-label={isDots ? undefined : `Trang ${v}`}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => {
                  if (!isDots) go(v);
                }}
              >
                {anim.prev !== null && (
                  <span key={`out-${anim.seq}`} className="is-out">
                    {anim.prev}
                  </span>
                )}
                <span key={`in-${anim.seq}`} className={anim.prev !== null ? 'is-in' : undefined}>
                  {anim.curr}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="ng-p449-ar"
          disabled={safePage === safeTotal}
          aria-label="Trang sau"
          title="Trang sau"
          onClick={() => go(safePage + 1)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" />
          </svg>
        </button>
      </nav>
      <p className="sr-only" role="status">
        Trang {safePage} trên {safeTotal}
      </p>
    </div>
  );
};
