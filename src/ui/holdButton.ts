import { makeIcon } from './icon';

/** Press-and-hold button with a pink ring that fills clockwise. A tap only wiggles the icon. */
export function createHoldButton(opts: { icon: string; label: string; durationMs: number; onComplete: () => void }): HTMLButtonElement {
  const { icon, label, durationMs, onComplete } = opts;
  const btn = document.createElement('button');
  btn.className = 'hold';
  btn.setAttribute('aria-label', label);
  const iconEl = makeIcon(icon);
  btn.append(iconEl);
  btn.insertAdjacentHTML('beforeend',
    '<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="#FF7EB6" ' +
    'stroke-width="5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" stroke-linecap="round"/></svg>');
  const ring = btn.querySelector('circle')!;

  let timer: number | null = null;
  let completed = false;

  const setRing = (offset: number, ms: number) => {
    ring.style.transition = ms > 0 ? `stroke-dashoffset ${ms}ms linear` : 'none';
    ring.style.strokeDashoffset = String(offset);
  };

  const cancel = () => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    setRing(100, 0);
    btn.classList.add('wiggle');
    setTimeout(() => btn.classList.remove('wiggle'), 300);
  };

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (timer !== null) return;
    completed = false;
    setRing(100, 0);
    void ring.getBoundingClientRect(); // flush so the transition starts from empty
    setRing(0, durationMs);
    timer = window.setTimeout(() => {
      timer = null;
      completed = true;
      setRing(100, 0);
      if (btn.isConnected) onComplete();
    }, durationMs);
  });
  btn.addEventListener('pointerup', () => { if (completed) { completed = false; return; } cancel(); });
  btn.addEventListener('pointerleave', () => { if (!completed) cancel(); });
  btn.addEventListener('pointercancel', () => { if (!completed) cancel(); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  return btn;
}
