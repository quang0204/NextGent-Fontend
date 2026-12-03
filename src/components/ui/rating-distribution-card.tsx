import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface RatingDistributionCardProps {
  averageRating: number;
  totalReviews: number;
  /** Counts ordered from 5 stars down to 1 star: [c5, c4, c3, c2, c1] */
  distribution: [number, number, number, number, number];
  /** Currently selected star filter (1..5) or null for all */
  selectedStar?: number | null;
  onSelectStar?: (star: number | null) => void;
  className?: string;
}

const STAR_PATH =
  'M9 1.3l2.3 4.8 5.2.7-3.8 3.6.9 5.2L9 13.1l-4.6 2.5.9-5.2L1.5 6.8l5.2-.7z';

const STAR_OFFSETS = [0, 1, 2, 3, 4];

const STYLES = `
.ng-r446{--am:#F5A524;--ux-spring:cubic-bezier(.34,1.45,.64,1);position:relative;width:100%}
.dark .ng-r446{--am:#FFBE3D}
.ng-r446-w{display:flex;align-items:center;gap:28px;width:100%}
.ng-r446-avg{flex:none;min-width:132px;display:flex;flex-direction:column;align-items:center;text-align:center}
.ng-r446-n{display:block;font-size:48px;font-weight:800;line-height:1;letter-spacing:-.045em;font-variant-numeric:tabular-nums}
.ng-r446-st{position:relative;display:block;width:101px;height:18px;margin-top:10px}
.ng-r446-st svg{position:absolute;left:0;top:0;width:101px;height:18px}
.ng-r446-st .bs path{fill:currentColor;opacity:.16}
.ng-r446-st .fl{clip-path:inset(0 100% 0 0);transition:clip-path 1s cubic-bezier(.3,.7,.2,1) .15s}
.ng-r446-st .fl path{fill:var(--am)}
.ng-r446.is-in .ng-r446-st .fl{clip-path:inset(0 var(--cut) 0 0)}
.ng-r446-dt{display:block;margin-top:8px;font-size:12px}
.ng-r446-ls{flex:1;margin:0;padding:0;list-style:none;display:grid;gap:5px;width:100%}
.ng-r446-row{display:grid;grid-template-columns:28px 1fr 48px;align-items:center;gap:10px;height:26px;padding:0 6px;border-radius:8px;font-size:12px;font-variant-numeric:tabular-nums;outline:none;cursor:pointer;transition:opacity .25s,background-color .2s}
.ng-r446-row>span:first-child{display:flex;align-items:center;justify-content:flex-end;gap:3px;font-weight:600}
.ng-r446-row>span:first-child svg{width:10px;height:10px;fill:currentColor;opacity:.45;transition:fill .2s,opacity .2s}
.ng-r446-bar{position:relative;height:8px;border-radius:4px;overflow:hidden}
.ng-r446-bar i{position:absolute;inset:0;border-radius:inherit;background:var(--am);transform:scaleX(0);transform-origin:left;transition:transform .9s var(--ux-spring);transition-delay:calc(.25s + var(--k) * 90ms)}
.ng-r446.is-in .ng-r446-bar i{transform:scaleX(var(--p))}
.ng-r446-v{position:relative;display:grid;justify-items:end;height:16px;overflow:hidden}
.ng-r446-v b,.ng-r446-v em{grid-area:1/1;font-style:normal;font-weight:500;line-height:16px;transition:opacity .2s,transform .35s var(--ux-spring)}
.ng-r446-v em{opacity:0;transform:translateY(12px);font-weight:700}
.ng-r446-ls.is-hov .ng-r446-row{opacity:.38}
.ng-r446-ls.is-hov .ng-r446-row.is-on{opacity:1}
.ng-r446-row.is-on>span:first-child svg{fill:var(--am);opacity:1}
.ng-r446-row.is-on .ng-r446-v b{opacity:0;transform:translateY(-12px)}
.ng-r446-row.is-on .ng-r446-v em{opacity:1;transform:none}
@media (max-width:640px){.ng-r446-w{flex-direction:column;gap:18px}.ng-r446-avg{min-width:0}}
@media (prefers-reduced-motion:reduce){
  .ng-r446,.ng-r446 *{transition-duration:.001ms!important;transition-delay:0ms!important}
}
`;

export const RatingDistributionCard: React.FC<RatingDistributionCardProps> = ({
  averageRating,
  totalReviews,
  distribution,
  selectedStar = null,
  onSelectStar,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isIn, setIsIn] = useState(false);
  const [displayAvg, setDisplayAvg] = useState('0.0');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeAvg = Number.isFinite(averageRating) ? Math.max(0, Math.min(5, averageRating)) : 0;
  const safeTotal = Math.max(0, totalReviews);

  const { cutPx, maxCount } = useMemo(() => {
    const half = Math.round(safeAvg * 2) / 2;
    const whole = Math.floor(half);
    const filledWidth = whole * 20.75 + (half - whole) * 18;
    const maxVal = Math.max(1, ...distribution);
    return {
      cutPx: `${Math.max(0, 101 - filledWidth).toFixed(2)}px`,
      maxCount: maxVal,
    };
  }, [safeAvg, distribution]);

  // Trigger animation when scrolled into view
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsIn(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setIsIn(true);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Cubic ease-out count-up for average rating
  useEffect(() => {
    if (!isIn) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayAvg(safeAvg.toFixed(1));
      return;
    }
    let rafId = 0;
    const t0 = performance.now();
    const dur = 1000;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setDisplayAvg((safeAvg * eased).toFixed(1));
      if (k < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isIn, safeAvg]);

  return (
    <div
      ref={rootRef}
      className={`ng-r446 p-5 bg-surface-soft/60 border border-hairline-soft rounded-2xl ${isIn ? 'is-in' : ''} ${className}`}
    >
      <style>{STYLES}</style>
      <div className="ng-r446-w">
        <div className="ng-r446-avg sm:border-r sm:border-hairline-soft sm:pr-7">
          <span className="ng-r446-n text-ink-deep dark:text-amber-300" aria-hidden="true">
            {displayAvg}
          </span>
          <span
            className="ng-r446-st text-ink-deep"
            role="img"
            aria-label={`Đánh giá ${safeAvg.toFixed(1)} trên 5 sao`}
            style={{ '--cut': cutPx } as React.CSSProperties}
          >
            <svg className="bs" viewBox="0 0 101 18" aria-hidden="true">
              {STAR_OFFSETS.map((k) => (
                <path key={k} transform={`translate(${k * 20.75} 0)`} d={STAR_PATH} />
              ))}
            </svg>
            <svg className="fl" viewBox="0 0 101 18" aria-hidden="true">
              {STAR_OFFSETS.map((k) => (
                <path key={k} transform={`translate(${k * 20.75} 0)`} d={STAR_PATH} />
              ))}
            </svg>
          </span>
          <span className="ng-r446-dt text-steel font-medium">
            {safeTotal.toLocaleString('vi-VN')} lượt đánh giá
          </span>
        </div>

        <ul
          className={`ng-r446-ls ${hoveredIdx !== null || selectedStar !== null ? 'is-hov' : ''}`}
          aria-label="Phân bổ đánh giá theo số sao"
          onPointerLeave={() => setHoveredIdx(null)}
        >
          {distribution.map((count, k) => {
            const star = 5 - k;
            const percent = safeTotal > 0 ? Math.round((count / safeTotal) * 100) : 0;
            const ratio = count > 0 ? count / maxCount : 0;
            const isSelected = selectedStar === star;
            const isOn = hoveredIdx !== null ? hoveredIdx === k : isSelected;
            const handleSelect = () => {
              if (!onSelectStar) return;
              onSelectStar(isSelected ? null : star);
            };
            return (
              <li
                key={star}
                role={onSelectStar ? 'button' : undefined}
                tabIndex={0}
                aria-pressed={onSelectStar ? isSelected : undefined}
                aria-label={`${star} sao: ${count} đánh giá, ${percent}%${onSelectStar ? (isSelected ? ' (đang lọc, nhấn để bỏ lọc)' : ' (nhấn để lọc)') : ''}`}
                className={`ng-r446-row text-charcoal focus-visible:ring-2 focus-visible:ring-primary ${isOn ? 'is-on bg-canvas/80' : ''}`}
                onPointerEnter={() => setHoveredIdx(k)}
                onFocus={() => setHoveredIdx(k)}
                onBlur={() => setHoveredIdx(null)}
                onClick={handleSelect}
                onKeyDown={(e) => {
                  if (onSelectStar && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleSelect();
                  }
                }}
              >
                <span aria-hidden="true">
                  {star}
                  <svg viewBox="0 0 18 18" aria-hidden="true">
                    <path d={STAR_PATH} />
                  </svg>
                </span>
                <span className="ng-r446-bar bg-hairline-soft/80" aria-hidden="true">
                  <i
                    style={
                      {
                        '--k': k,
                        '--p': ratio.toFixed(3),
                      } as React.CSSProperties
                    }
                  />
                </span>
                <span className="ng-r446-v" aria-hidden="true">
                  <b className="text-steel">{percent}%</b>
                  <em className="text-ink-deep">{count.toLocaleString('vi-VN')}</em>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
