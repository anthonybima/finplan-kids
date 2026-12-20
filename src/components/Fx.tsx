import { useEffect, useMemo, useState } from 'react';
import { useFx, type FxKind } from '../lib/fx';
import { Penguin } from './Penguin';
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
  return <div className="fish-pile" aria-label={label}>{Array.from({ length: shown }, (_, i) => <span key={i} className="fish">🐟</span>)}</div>;
}

/** Global celebrate / worry moment: Pip pops up (confetti when celebrating, shake when worried). Mount once. */
export function FxHost() {
  const [ev, setEv] = useState<{ k: FxKind; n: number } | null>(null);
  useFx((k) => setEv((e) => ({ k, n: (e?.n ?? 0) + 1 })));
  useEffect(() => { if (!ev) return; const t = setTimeout(() => setEv(null), ev.k === 'celebrate' ? 3200 : 2200); return () => clearTimeout(t); }, [ev]);
  if (!ev) return null;
  return <>{ev.k === 'celebrate' && <Confetti key={'c' + ev.n} />}<div key={ev.n} className={`pip-toast ${ev.k}`} aria-hidden><Penguin mood={ev.k === 'celebrate' ? 'celebrate' : 'worried'} size={96} tappable={false} /></div></>;
}
