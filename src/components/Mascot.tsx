import { useEffect, useId, useRef, useState } from 'react';
import { useFx } from '../lib/fx';
import { useApp } from '../lib/store';
import { THEMES, type ReactKind, type ThemeId } from '../lib/themes';
import { useT } from '../lib/useT';
import { Dodo } from './Dodo';
import { Pip } from './Pip';
import { MoodMarks, type Mood } from './parts';
export type { Mood } from './parts';

const GLYPH: Record<Mood, string> = { happy: '✓', worried: '!', thinking: '…', celebrate: '★', wave: '✓', sleepy: 'z' };

/** Basic theme: no character, just a simple round icon. */
function BasicIcon({ mood, size }: { mood: Mood; size: number }) {
  const d = Math.max(28, Math.round(size * 0.42));
  return <span className="basic-icon" data-mood={mood} style={{ width: d, height: d, fontSize: d * 0.5 }} aria-hidden>{GLYPH[mood]}</span>;
}

const DROPS = Array.from({ length: 8 }, (_, i) => ({ dx: Math.cos((i / 8) * Math.PI * 2 - Math.PI / 2) * (26 + (i % 3) * 8), dy: Math.sin((i / 8) * Math.PI * 2 - Math.PI / 2) * (26 + (i % 3) * 8) - 6 }));

const BURST = Array.from({ length: 10 }, (_, i) => ({ dx: Math.cos((i / 10) * Math.PI * 2) * (34 + (i % 2) * 14), dy: Math.sin((i / 10) * Math.PI * 2) * (34 + (i % 2) * 14) - 8 }));

function Creature({ theme, mood, size, className, tappable }: { theme: ThemeId; mood: Mood; size: number; className: string; tappable: boolean }) {
  const th = THEMES[theme], id = useId().replace(/:/g, ''), { t } = useT();
  const [react, setReact] = useState<{ k: ReactKind; n: number } | null>(null), [tip, setTip] = useState('');
  const timer = useRef<number>();
  const [fxs, setFxs] = useState<{ k: 'celebrate' | 'worry'; n: number } | null>(null), fxTimer = useRef<number>();
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(fxTimer.current); }, []);
  // Every mascot on screen plays the global celebrate / worry reaction in place (no second floating mascot).
  useFx((k) => { setFxs((x) => ({ k, n: (x?.n ?? 0) + 1 })); clearTimeout(fxTimer.current); fxTimer.current = window.setTimeout(() => setFxs(null), 1400); });
  const tap = () => {
    const k = th.reacts[Math.floor(Math.random() * th.reacts.length)], say = th.say[k];
    setReact((r) => ({ k, n: (r?.n ?? 0) + 1 }));
    setTip(say ? t(say) : t('tip.' + Math.floor(Math.random() * 7)));
    clearTimeout(timer.current); timer.current = window.setTimeout(() => { setReact(null); setTip(''); }, say ? 1800 : 3400);
  };
  const m: Mood = fxs ? (fxs.k === 'celebrate' ? 'celebrate' : 'worried') : react?.k === 'flap' ? 'wave' : mood, g = (s: string) => `${s}${id}`, h = size * 1.17;
  return (
    <span className={`pip-wrap ${className}`} style={{ width: size, height: h }}>
      {tip && <span className="pip-bubble" role="status">{tip}</span>}
      <button type="button" data-nofx className={`pip ${tappable ? '' : 'static'}`} tabIndex={tappable ? 0 : -1} aria-label={`${th.mascotName} (${mood})`} onClick={tappable ? tap : undefined} style={{ width: size, height: h }}>
        <svg key={`${react?.n ?? 0}-${fxs?.n ?? 0}`} className={`mx ${th.mascot}-c ${m} ${react ? 'r-' + react.k : ''} ${fxs ? 'fx-' + fxs.k : ''}`} width={size} height={h} viewBox="0 0 120 140" aria-hidden>
          {th.mascot === 'dodo' ? <Dodo m={m} g={g} /> : <Pip m={m} g={g} />}
          {th.mascot !== 'dodo' && <MoodMarks m={m} />}
        </svg>
        {fxs?.k === 'celebrate' && <span key={`b${fxs.n}`} className="burst" aria-hidden>{BURST.map((b, i) => <i key={i} style={{ ['--dx' as string]: `${b.dx}px`, ['--dy' as string]: `${b.dy}px`, animationDelay: `${(i % 4) * 40}ms` }}>✦</i>)}</span>}
        {react?.k === 'heart' && <span key={react.n} className="heart" aria-hidden>💖</span>}
        {react?.k === 'splash' && <span key={react.n} className="drops" aria-hidden>{DROPS.map((d, i) => <i key={i} style={{ ['--dx' as string]: `${d.dx}px`, ['--dy' as string]: `${d.dy}px`, animationDelay: `${(i % 3) * 30}ms` }} />)}</span>}
      </button>
    </span>
  );
}

/** The ONE mascot: renders the active theme's character (or a plain icon for Basic). `theme` defaults to the active profile's. */
export function Mascot({ theme, mood = 'happy', size = 140, className = '', tappable = true }: { theme?: ThemeId; mood?: Mood; size?: number; className?: string; tappable?: boolean }) {
  const { theme: cur } = useApp(), id = theme ?? cur.id;
  return THEMES[id].mascot === 'none' ? <BasicIcon mood={mood} size={size} /> : <Creature key={id} theme={id} mood={mood} size={size} className={className} tappable={tappable} />;
}
