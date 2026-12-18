import type { FocusPoint } from '../types';

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const COLORS = ['#FFE066', '#FF7EB6', '#B79CFF'];
const DISTANCES = [40, 60, 80];

/** 8 stars burst outward from the focus point and fade out (§7.7). */
export function playSparkle(dollEl: HTMLElement, focus: FocusPoint): void {
  if (prefersReducedMotion()) return;
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span');
    s.className = 'sparkle';
    s.style.left = `${focus.x * 100}%`;
    s.style.top = `${focus.y * 100}%`;
    s.style.background = COLORS[i % 3]!;
    dollEl.append(s);
    const a = (i * 45 * Math.PI) / 180, dist = DISTANCES[i % 3]!;
    const dx = Math.round(Math.cos(a) * dist), dy = Math.round(Math.sin(a) * dist);
    const anim = s.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.6)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.2)`, opacity: 0 },
      ],
      { duration: 600, easing: 'ease-out' },
    );
    anim.onfinish = () => s.remove();
  }
}

export function playBounce(dollEl: HTMLElement): void {
  if (prefersReducedMotion()) return;
  dollEl.animate(
    [
      { transform: 'none' },
      { transform: 'translateY(0) scaleY(0.97)', offset: 0.25 },
      { transform: 'translateY(-6px) scaleY(1.03)', offset: 0.6 },
      { transform: 'none' },
    ],
    { duration: 400, easing: 'ease-in-out' },
  );
}
