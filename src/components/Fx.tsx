import { useEffect, useMemo, useState } from 'react';
import { useFx, useToast, type FxKind } from '../lib/fx';
import { Mascot } from './Mascot';
import { useApp } from '../lib/store';
const COLORS = ['#ff5d8f', '#ffb454', '#5cc8ff', '#7ddc8c', '#b79cff', '#ffd84d'];

/** Confetti burst; calls onDone after ~3s. Hidden for prefers-reduced-motion (CSS). */
export function Confetti({ onDone }: { onDone?: () => void }) {
  const bits = useMemo(() => Array.from({ length: 48 }, (_, i) => ({ i, left: Math.random() * 100, delay: Math.random() * 0.6, dur: 1.8 + Math.random() * 1.4, c: COLORS[i % COLORS.length], r: Math.random() * 360 })), []);
  useEffect(() => { const t = setTimeout(() => onDone?.(), 3200); return () => clearTimeout(t); }, [onDone]);
  return <div className="confetti" aria-hidden>{bits.map((b) => <i key={b.i} style={{ left: `${b.left}%`, background: b.c, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.r}deg)` }} />)}</div>;
}

/** Background particles for the active theme: snowfall, rising bubbles, or nothing (Basic). */
export function Particles() {
  const { theme } = useApp(), kind = theme.particles;
  const bits = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ i, left: (i * 37) % 100, size: 4 + ((i * 7) % 8), dur: 9 + ((i * 5) % 9), delay: -((i * 3) % 12) })), []);
  if (kind === 'none') return null;
  return <div key={kind} className={`particles ${kind}`} aria-hidden>{bits.map((f) => <i key={f.i} style={{ left: `${f.left}%`, width: f.size * (kind === 'bubbles' ? 2.2 : 1), height: f.size * (kind === 'bubbles' ? 2.2 : 1), animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }} />)}</div>;
}

/** Unit stack for the advisor (fish / seeds / coin dots by theme): n pop in one by one. */
export function UnitPile({ n, label }: { n: number; label: string }) {
  const [shown, setShown] = useState(0), { theme } = useApp();
  useEffect(() => { setShown(0); const t = setInterval(() => setShown((s) => (s >= n ? s : s + 1)), 70); return () => clearInterval(t); }, [n]);
  return <div className="fish-pile" aria-label={label}>{Array.from({ length: shown }, (_, i) => <span key={i} className={theme.unit ? 'fish' : 'fish coin-dot'}>{theme.unit}</span>)}</div>;
}

/** Global celebrate / worry moment: the mascot pops up (confetti when celebrating, shake when worried). Mount once. */
export function FxHost() {
  const [ev, setEv] = useState<{ k: FxKind; n: number } | null>(null);
  useFx((k) => setEv((e) => ({ k, n: (e?.n ?? 0) + 1 })));
  useEffect(() => { if (!ev) return; const t = setTimeout(() => setEv(null), ev.k === 'celebrate' ? 3200 : 2200); return () => clearTimeout(t); }, [ev]);
  const { theme } = useApp();
  if (!ev) return null;
  return <>{ev.k === 'celebrate' && <Confetti key={'c' + ev.n} />}{theme.mascot !== 'none' && <div key={ev.n} className={`pip-toast ${ev.k}`} aria-hidden><Mascot mood={ev.k === 'celebrate' ? 'celebrate' : 'worried'} size={96} tappable={false} /></div>}</>;
}

/** App messages (e.g. "went into My portfolio"). Mount once. */
export function ToastHost() {
  const [m, setM] = useState<{ msg: string; n: number } | null>(null);
  useToast((msg) => setM((x) => ({ msg, n: (x?.n ?? 0) + 1 })));
  useEffect(() => { if (!m) return; const t = setTimeout(() => setM(null), 3400); return () => clearTimeout(t); }, [m]);
  return m ? <div key={m.n} className="toast-bar" role="status">{m.msg}</div> : null;
}
