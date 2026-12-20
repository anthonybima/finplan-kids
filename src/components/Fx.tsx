import { useEffect, useMemo, useState } from 'react';
const COLORS = ['#ff5d8f', '#ffb454', '#5cc8ff', '#7ddc8c', '#b79cff', '#ffd84d'];

/** Confetti burst; calls onDone after ~3s. Hidden for prefers-reduced-motion (CSS). */
export function Confetti({ onDone }: { onDone?: () => void }) {
  const bits = useMemo(() => Array.from({ length: 48 }, (_, i) => ({ i, left: Math.random() * 100, delay: Math.random() * 0.6, dur: 1.8 + Math.random() * 1.4, c: COLORS[i % COLORS.length], r: Math.random() * 360 })), []);
  useEffect(() => { const t = setTimeout(() => onDone?.(), 3200); return () => clearTimeout(t); }, [onDone]);
  return <div className="confetti" aria-hidden>{bits.map((b) => <i key={b.i} style={{ left: `${b.left}%`, background: b.c, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.r}deg)` }} />)}</div>;
}

/** Soft snowfall behind everything. */
export function Snow() {
  const flakes = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ i, left: (i * 37) % 100, size: 4 + ((i * 7) % 8), dur: 9 + ((i * 5) % 9), delay: -((i * 3) % 12) })), []);
  return <div className="snow" aria-hidden>{flakes.map((f) => <i key={f.i} style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }} />)}</div>;
}

/** Fish stack for the advisor: n fish pop in one by one. */
export function FishPile({ n, label }: { n: number; label: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { setShown(0); const t = setInterval(() => setShown((s) => (s >= n ? s : s + 1)), 70); return () => clearInterval(t); }, [n]);
  return <div className="fish-pile" aria-label={label}>{Array.from({ length: shown }, (_, i) => <span key={i} className="fish" style={{ animationDelay: `${(i % 5) * 0.05}s` }}>🐟</span>)}</div>;
}
