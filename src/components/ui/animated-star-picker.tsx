import React, { useEffect, useId, useRef, useState } from 'react';

export interface AnimatedStarPickerProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

const STAR_PATH =
  'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z';

const WORDS = [
  'Chạm sao để đánh giá',
  'Kém',
  'Chưa hài lòng',
  'Bình thường',
  'Rất tốt',
  'Tuyệt vời',
];

const COLORS = [
  'var(--text-steel, #64748B)',
  '#E5484D',
  '#F07A3E',
  '#E8A317',
  '#2FB37A',
  '#6A57F2',
];

const SPARK_ANGLES = [0, 72, 144, 216, 288];

const STYLES = `
.ng-u016{--u016-ease:cubic-bezier(.2,.8,.2,1);--u016-spring:cubic-bezier(.34,1.45,.64,1);display:flex;flex-direction:column;gap:8px}
.ng-u016-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.ng-u016-stars{display:inline-flex;align-items:center;gap:4px;border-radius:14px;outline:none}
.ng-u016-stars:focus-visible{outline:2px solid #2563EB;outline-offset:4px}
.ng-u016-s{position:relative;width:var(--s-sz,42px);height:var(--s-sz,42px);padding:0;border:0;background:none;cursor:pointer;transition:transform .35s var(--u016-spring)}
.ng-u016-s svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.ng-u016-s .bg{fill:rgba(15,23,42,.06);stroke:rgba(15,23,42,.22);stroke-width:1.8}
.dark .ng-u016-s .bg{fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.22)}
.ng-u016-s .fg{stroke:#B45309;stroke-width:1.85;stroke-linejoin:round;stroke-linecap:round;transform-origin:50% 55%;transform:scale(0);transition:transform .4s var(--u016-spring)}
.dark .ng-u016-s .fg{stroke:#D97706}
.ng-u016-s.is-pre .fg{transform:scale(.72);opacity:.55}
.ng-u016-s.is-on .fg{transform:scale(1);opacity:1}
.ng-u016-s:hover{transform:scale(1.12) rotate(-6deg)}
.ng-u016-s.is-pop{animation:ng-u016-pop .55s var(--u016-spring)}
@keyframes ng-u016-pop{0%{transform:scale(1)}35%{transform:scale(1.32) rotate(12deg)}100%{transform:scale(1)}}
.ng-u016-s i{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#FFB547;opacity:0;pointer-events:none}
.ng-u016-s.is-pop i{animation:ng-u016-spark .6s var(--u016-ease) forwards}
@keyframes ng-u016-spark{0%{opacity:1;transform:rotate(var(--a)) translateY(-9px) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(-22px) scale(.3)}}
.ng-u016-out{display:inline-flex;align-items:baseline;gap:7px;min-height:22px}
.ng-u016-score{font-size:18px;font-weight:800;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;transition:color .35s var(--u016-ease)}
.ng-u016-word{position:relative;height:20px;min-width:128px;overflow:hidden;font-size:12px;font-weight:700}
.ng-u016-word span{position:absolute;left:0;top:0;line-height:20px;white-space:nowrap}
.ng-u016-word span.is-in{animation:ng-u016-win .42s var(--u016-spring) both}
.ng-u016-word span.is-out{animation:ng-u016-wout .3s var(--u016-ease) forwards}
@keyframes ng-u016-win{from{transform:translateY(100%);opacity:0}to{transform:none;opacity:1}}
@keyframes ng-u016-wout{from{transform:none;opacity:1}to{transform:translateY(-100%);opacity:0}}
@media (prefers-reduced-motion:reduce){
  .ng-u016,.ng-u016 *{animation-duration:.001ms!important;transition-duration:.001ms!important}
}
`;

export const AnimatedStarPicker: React.FC<AnimatedStarPickerProps> = ({
  value,
  onChange,
  label,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `ng-u016-g-${uid}`;
  const safeVal = Math.max(0, Math.min(5, Math.round(value || 0)));

  const [hoverVal, setHoverVal] = useState(0);
  const [poppingMask, setPoppingMask] = useState<boolean[]>([false, false, false, false, false]);
  const [wordState, setWordState] = useState<{ curr: number; prev: number | null; seq: number }>({
    curr: safeVal,
    prev: null,
    seq: 0,
  });

  const prevValRef = useRef(safeVal);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const prev = prevValRef.current;
    if (prev === safeVal) return;
    prevValRef.current = safeVal;

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!reduced && safeVal > prev) {
      for (let i = prev; i < safeVal; i++) {
        const delay = (i - prev) * 70;
        const t1 = window.setTimeout(() => {
          setPoppingMask((m) => m.map((v, idx) => (idx === i ? true : v)));
          const t2 = window.setTimeout(() => {
            setPoppingMask((m) => m.map((v, idx) => (idx === i ? false : v)));
          }, 600);
          timersRef.current.push(t2);
        }, delay);
        timersRef.current.push(t1);
      }
    } else if (!reduced && safeVal > 0) {
      const targetIdx = safeVal - 1;
      setPoppingMask((m) => m.map((_, idx) => idx === targetIdx));
      const t = window.setTimeout(() => {
        setPoppingMask([false, false, false, false, false]);
      }, 600);
      timersRef.current.push(t);
    }

    setWordState((s) => ({ curr: safeVal, prev, seq: s.seq + 1 }));
    const wt = window.setTimeout(() => {
      setWordState((s) => ({ ...s, prev: null }));
    }, 360);
    timersRef.current.push(wt);
  }, [safeVal]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const starPx = size === 'sm' ? '24px' : '30px';

  return (
    <div className={`ng-u016 ${className}`}>
      <style>{STYLES}</style>
      {label && <span className="font-bold text-charcoal text-xs">{label}</span>}
      <div className="ng-u016-row">
        <div
          className="ng-u016-stars"
          role="slider"
          tabIndex={0}
          aria-label={label || 'Chọn số sao đánh giá'}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={safeVal}
          aria-valuetext={safeVal ? `${safeVal} sao, ${WORDS[safeVal]}` : WORDS[0]}
          onPointerLeave={() => setHoverVal(0)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              onChange(Math.min(5, safeVal + 1));
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              onChange(Math.max(1, safeVal - 1));
            } else if (e.key === 'Home') {
              e.preventDefault();
              onChange(1);
            } else if (e.key === 'End') {
              e.preventDefault();
              onChange(5);
            } else if (/^[1-5]$/.test(e.key)) {
              onChange(Number(e.key));
            }
          }}
        >
          <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0" stopColor="#FDE047" />
                <stop offset="0.55" stopColor="#FBBF24" />
                <stop offset="1" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
          </svg>
          {[1, 2, 3, 4, 5].map((star, idx) => {
            const isOn = idx < safeVal;
            const isPre = idx < hoverVal && idx >= safeVal;
            const isPop = poppingMask[idx];
            return (
              <button
                key={star}
                type="button"
                aria-label={`Đánh giá ${star} sao`}
                aria-pressed={star === safeVal}
                style={{ '--s-sz': starPx } as React.CSSProperties}
                className={`ng-u016-s ${isOn ? 'is-on' : ''} ${isPre ? 'is-pre' : ''} ${isPop ? 'is-pop' : ''}`}
                onPointerEnter={() => setHoverVal(star)}
                onClick={() => onChange(star)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path className="bg" d={STAR_PATH} strokeLinejoin="round" strokeLinecap="round" />
                  <path className="fg" d={STAR_PATH} style={{ fill: `url(#${gradId})` }} />
                </svg>
                {SPARK_ANGLES.map((deg) => (
                  <i key={deg} style={{ '--a': `${deg}deg` } as React.CSSProperties} aria-hidden="true" />
                ))}
              </button>
            );
          })}
        </div>

        <div className="ng-u016-out" aria-hidden="true">
          <span className="ng-u016-score" style={{ color: COLORS[safeVal] }}>
            {safeVal.toFixed(1)}
          </span>
          <span className="ng-u016-word">
            {wordState.prev !== null && (
              <span
                key={`out-${wordState.seq}`}
                className="is-out"
                style={{ color: COLORS[wordState.prev] }}
              >
                {WORDS[wordState.prev]}
              </span>
            )}
            <span
              key={`in-${wordState.seq}`}
              className={wordState.prev !== null ? 'is-in' : undefined}
              style={{ color: COLORS[wordState.curr] }}
            >
              {WORDS[wordState.curr]}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};
