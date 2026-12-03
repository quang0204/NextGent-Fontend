/**
 * Fly-to-cart quadratic Bezier arc animation + cart wiggle & badge bump
 * Inspired by Lucian UX/UI #442. Works with any visible `[data-cart-target="true"]` element.
 */
export function triggerCartHit(target?: HTMLElement | null): void {
  const el = target ?? findVisibleCartTarget();
  if (!el) return;
  el.classList.remove('ng-cart-hit');
  void el.offsetWidth;
  el.classList.add('ng-cart-hit');
  window.setTimeout(() => {
    el.classList.remove('ng-cart-hit');
  }, 650);
}

function findVisibleCartTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('[data-cart-target="true"]'),
  );
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function flyToCart(
  sourceEl: HTMLElement | null,
  imageUrl?: string,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const target = findVisibleCartTarget();
  if (!target) return;

  const reduced = Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  if (reduced || !sourceEl || typeof Element.prototype.animate !== 'function') {
    triggerCartHit(target);
    return;
  }

  const srcRect = sourceEl.getBoundingClientRect();
  const dstRect = target.getBoundingClientRect();
  if (srcRect.width === 0 || dstRect.width === 0) {
    triggerCartHit(target);
    return;
  }

  const size = 56;
  const sx = srcRect.left + srcRect.width / 2 - size / 2;
  const sy = srcRect.top + srcRect.height / 2 - size / 2;
  const ex = dstRect.left + dstRect.width / 2 - size / 2;
  const ey = dstRect.top + dstRect.height / 2 - size / 2;
  const cx = (sx + ex) / 2 - 20;
  const cy = Math.min(sy, ey) - 90;

  const fly = document.createElement('span');
  fly.setAttribute('aria-hidden', 'true');
  fly.className = 'ng-fly-to-cart';
  fly.style.left = '0px';
  fly.style.top = '0px';

  if (imageUrl) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = '';
    img.className = 'w-11 h-11 object-contain rounded-lg';
    fly.appendChild(img);
  } else {
    fly.innerHTML =
      '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>';
  }

  document.body.appendChild(fly);

  const frames: Keyframe[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const u = 1 - t;
    const x = u * u * sx + 2 * u * t * cx + t * t * ex;
    const y = u * u * sy + 2 * u * t * cy + t * t * ey;
    frames.push({
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1 - t * 0.66).toFixed(3)}) rotate(${(t * 24).toFixed(1)}deg)`,
      opacity: t > 0.92 ? 0 : 1,
      offset: t,
    });
  }

  const anim = fly.animate(frames, {
    duration: 720,
    easing: 'cubic-bezier(.45,0,.55,1)',
    fill: 'forwards',
  });
  anim.onfinish = () => {
    fly.remove();
    triggerCartHit(target);
  };
  anim.oncancel = () => {
    fly.remove();
  };
}
