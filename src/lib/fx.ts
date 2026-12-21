import { themeOf } from './themes';
import { useEffect, useRef, useState } from 'react';

/** Shared motion helpers: ONE global tap effect (squish + ripple + sparkles + haptic), count-up, and a tiny celebrate/worry bus. */
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const TARGET = 'button, .tap, .chip';
const el = (cls: string, css: Record<string, string>, txt = '') => { const e = document.createElement('i'); e.className = cls; e.textContent = txt; for (const k in css) e.style.setProperty(k, css[k]); return e; };

/** Install once (main.tsx). Any button / .chip / .tap element gets the effect automatically; opt out with data-nofx. */
export function installTapFx(): () => void {
  const down = (ev: PointerEvent) => {
    const t = (ev.target as Element | null)?.closest?.(TARGET) as HTMLElement | null;
    if (!t || t.closest('[data-nofx]') || (t as HTMLButtonElement).disabled) return;
    t.classList.add('pressed');
    const up = () => { t.classList.remove('pressed'); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    navigator.vibrate?.(10);
    const bits = themeOf(document.documentElement.dataset.theme).sparks; // Basic: squish only, no ripple or sparks
    if (reducedMotion() || !bits.length) return;
    const r = t.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
    const rip = el('ripple', { left: `${ev.clientX - r.left}px`, top: `${ev.clientY - r.top}px`, width: `${size}px`, height: `${size}px` });
    t.appendChild(rip); rip.addEventListener('animationend', () => rip.remove());
    const host = el('sparks', { left: `${ev.clientX}px`, top: `${ev.clientY}px` });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random(), d = 28 + Math.random() * 22;
      host.appendChild(el('spark', { '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d - 10}px`, '--s': `${0.7 + Math.random() * 0.6}` }, bits[i % bits.length]));
    }
    document.body.appendChild(host); setTimeout(() => host.remove(), 750);
  };
  document.addEventListener('pointerdown', down, { passive: true });
  return () => document.removeEventListener('pointerdown', down);
}

/** Eases a number toward `v` whenever it changes (instant with reduced motion). */
export function useCountUp(v: number, ms = 700): number {
  const [d, setD] = useState(v), from = useRef(v);
  useEffect(() => {
    if (reducedMotion() || from.current === v) { from.current = v; setD(v); return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const step = (now: number) => { const p = Math.min(1, (now - t0) / ms); from.current = a + (v - a) * (1 - (1 - p) ** 3); setD(from.current); if (p < 1) raf = requestAnimationFrame(step); else from.current = v; };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [v, ms]);
  return d;
}

export type FxKind = 'celebrate' | 'worry';
const EV = 'fpk:fx';
/** Fire a Pip celebration (confetti) or worry (shake); <FxHost/> shows it. */
export const fx = (kind: FxKind) => window.dispatchEvent(new CustomEvent(EV, { detail: kind }));
export function useFx(cb: (k: FxKind) => void) {
  const ref = useRef(cb); ref.current = cb;
  useEffect(() => { const f = (e: Event) => ref.current((e as CustomEvent<FxKind>).detail); window.addEventListener(EV, f); return () => window.removeEventListener(EV, f); }, []);
}

const TOAST = 'fpk:toast';
/** A short message at the top of the screen (<ToastHost/> shows it). */
export const toast = (msg: string) => window.dispatchEvent(new CustomEvent(TOAST, { detail: msg }));
export function useToast(cb: (msg: string) => void) {
  const ref = useRef(cb); ref.current = cb;
  useEffect(() => { const f = (e: Event) => ref.current((e as CustomEvent<string>).detail); window.addEventListener(TOAST, f); return () => window.removeEventListener(TOAST, f); }, []);
}
