import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../lib/useT';

export type Mood = 'happy' | 'worried' | 'thinking' | 'celebrate' | 'wave' | 'sleepy';
const REACTS = ['jump', 'flap', 'spin', 'heart'] as const;
const NAVY = '#1E2A5A', ORANGE = '#FF8A3D', TEAL = '#14B8A6';

/** One eye: glossy white with a big pupil and two highlights; arcs when happy-closed, line when sleepy. */
function Eye({ cx, side, mood }: { cx: number; side: 1 | -1; mood: Mood }) {
  if (mood === 'celebrate') return <path d={`M${cx - 8} 57 Q${cx} 45 ${cx + 8} 57`} fill="none" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />;
  if (mood === 'sleepy') return <path d={`M${cx - 8} 53 Q${cx} 60 ${cx + 8} 53`} fill="none" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />;
  const look = mood === 'thinking' ? { x: 2 * side + 1, y: -3 } : { x: 0, y: mood === 'worried' ? 1 : 0 }, pr = mood === 'worried' ? 5 : 6;
  return (
    <g className="eye">
      <ellipse cx={cx} cy="53" rx="10" ry="11" fill="#fff" />
      <circle cx={cx + look.x} cy={54 + look.y} r={pr} fill={NAVY} />
      <circle cx={cx + look.x + 2} cy={51.5 + look.y} r="2.2" fill="#fff" /><circle cx={cx + look.x - 2} cy={57 + look.y} r="1" fill="#fff" opacity=".8" />
    </g>
  );
}

/** Pip — original knitted-scarf penguin. Pure SVG; idle blink/breathe/tassel sway; tap = random reaction + tip bubble. */
export function Penguin({ mood = 'happy', size = 140, className = '', tappable = true }: { mood?: Mood; size?: number; className?: string; tappable?: boolean }) {
  const id = useId().replace(/:/g, ''), { t } = useT();
  const [react, setReact] = useState<{ k: (typeof REACTS)[number]; n: number } | null>(null), [tip, setTip] = useState('');
  const timer = useRef<number>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const tap = () => {
    setReact((r) => ({ k: REACTS[Math.floor(Math.random() * REACTS.length)], n: (r?.n ?? 0) + 1 }));
    setTip(t('tip.' + Math.floor(Math.random() * 7)));
    clearTimeout(timer.current); timer.current = window.setTimeout(() => { setReact(null); setTip(''); }, 3400);
  };
  const m: Mood = react?.k === 'flap' ? 'wave' : mood;
  const up = m === 'celebrate', wave = m === 'wave', think = m === 'thinking';
  const lw = up ? 'M26 68 C8 54 2 38 10 31 C21 38 29 52 31 63Z' : think ? 'M26 63 C12 74 18 92 40 94 C42 82 36 72 31 62Z' : 'M26 62 C8 70 8 98 21 107 C31 96 33 78 31 62Z';
  const rw = up || wave ? 'M94 68 C112 54 118 38 110 31 C99 38 91 52 89 63Z' : 'M94 62 C112 70 112 98 99 107 C89 96 87 78 89 62Z';
  const g = (s: string) => `${s}${id}`;
  return (
    <span className={`pip-wrap ${className}`} style={{ width: size, height: size * 1.17 }}>
      {tip && <span className="pip-bubble" role="status">{tip}</span>}
      <button type="button" data-nofx className={`pip ${tappable ? '' : 'static'}`} tabIndex={tappable ? 0 : -1} aria-label={`Pip (${mood})`} onClick={tappable ? tap : undefined} style={{ width: size, height: size * 1.17 }}>
        <svg key={react?.n ?? 0} className={`peng ${m} ${react ? 'r-' + react.k : ''}`} width={size} height={size * 1.17} viewBox="0 0 120 140" aria-hidden>
          <defs>
            <linearGradient id={g('b')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#34478F" /><stop offset="1" stopColor="#18204B" /></linearGradient>
            <linearGradient id={g('w')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF9EC" /><stop offset="1" stopColor="#FFE8C4" /></linearGradient>
            <linearGradient id={g('o')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFB070" /><stop offset="1" stopColor={ORANGE} /></linearGradient>
            <linearGradient id={g('t')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3DD6C4" /><stop offset="1" stopColor="#0E9F90" /></linearGradient>
            <radialGradient id={g('c')}><stop offset="0" stopColor="#FF8FA3" stopOpacity=".85" /><stop offset="1" stopColor="#FF8FA3" stopOpacity="0" /></radialGradient>
            <clipPath id={g('s')}><path d="M20 70 Q60 88 100 70 L98 83 Q60 101 22 83Z" /></clipPath>
          </defs>
          <ellipse className="shadow" cx="60" cy="135" rx="36" ry="5" fill={NAVY} opacity=".16" />
          <g className="peng-body">
            <ellipse cx="44" cy="130" rx="13" ry="5.5" fill={`url(#${g('o')})`} /><ellipse cx="76" cy="130" rx="13" ry="5.5" fill={`url(#${g('o')})`} />
            <g className="flip l" style={{ transformOrigin: '28px 62px' }}><path d={lw} fill={`url(#${g('b')})`} /></g>
            <g className="flip r" style={{ transformOrigin: '92px 62px' }}><path d={rw} fill={`url(#${g('b')})`} /></g>
            <ellipse cx="60" cy="82" rx="42" ry="50" fill={`url(#${g('b')})`} />
            <ellipse cx="46" cy="52" rx="20" ry="14" fill="#fff" opacity=".07" />
            <ellipse cx="60" cy="97" rx="29" ry="33" fill={`url(#${g('w')})`} />
            <ellipse cx="34" cy="64" rx="9" ry="6" fill={`url(#${g('c')})`} /><ellipse cx="86" cy="64" rx="9" ry="6" fill={`url(#${g('c')})`} />
            <Eye cx={46} side={-1} mood={m} /><Eye cx={74} side={1} mood={m} />
            {m === 'worried' && <><path d="M35 40 L54 46" stroke={NAVY} strokeWidth="3" strokeLinecap="round" /><path d="M85 40 L66 46" stroke={NAVY} strokeWidth="3" strokeLinecap="round" /><path className="sweat" d="M95 46 q6 9 0 13 q-6 -4 0 -13z" fill="#8FD8FF" /></>}
            <path d={up ? 'M51 63 Q60 66 69 63 Q67 76 60 76 Q53 76 51 63Z' : 'M52 63 Q60 61 68 63 Q64 73 60 73 Q56 73 52 63Z'} fill={`url(#${g('o')})`} />
            {m === 'happy' || m === 'wave' ? <path d="M54 70 Q60 75 66 70" fill="none" stroke="#C25A1A" strokeWidth="1.6" strokeLinecap="round" opacity=".55" /> : null}
            <g className="scarf">
              <path d="M20 70 Q60 88 100 70 L98 83 Q60 101 22 83Z" fill={`url(#${g('o')})`} />
              <g clipPath={`url(#${g('s')})`} fill={`url(#${g('t')})`}>{[34, 52, 70, 88].map((x) => <path key={x} d={`M${x} 64 l9 0 l-4 40 l-9 0Z`} />)}</g>
              <g className="tassel" style={{ transformOrigin: '84px 88px' }}>
                <path d="M78 86 L92 86 L94 112 L80 114Z" fill={`url(#${g('o')})`} /><path d="M79 98 L93 97 L93.5 104 L79.6 105Z" fill={`url(#${g('t')})`} />
                <path d="M81 114 v7 M85.5 113.5 v8 M90 113 v7" stroke={ORANGE} strokeWidth="2.4" strokeLinecap="round" />
              </g>
            </g>
            <path d="M32 42 C30 6 90 6 88 42Z" fill={`url(#${g('t')})`} />
            <path d="M44 20 Q50 12 60 11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".35" />
            <rect x="28" y="36" width="64" height="11" rx="5.5" fill="#0E9F90" />
            <path d="M36 38 v7 M44 38 v7 M52 38 v7 M60 38 v7 M68 38 v7 M76 38 v7 M84 38 v7" stroke="#3DD6C4" strokeWidth="1.6" opacity=".6" />
            <circle className="pom" cx="60" cy="9" r="7.5" fill={`url(#${g('o')})`} />
          </g>
          {think && <g className="dots"><circle cx="100" cy="22" r="3" fill={TEAL} /><circle cx="107" cy="12" r="4.5" fill={TEAL} /><circle cx="114" cy="-2" r="6.5" fill={TEAL} /></g>}
          {m === 'sleepy' && <g className="zzz" fill={TEAL} fontWeight="800" fontFamily="inherit"><text x="92" y="30" fontSize="14">z</text><text x="102" y="16" fontSize="10">z</text></g>}
          {up && <g className="sparkle" fill={ORANGE}><path d="M14 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" /><path d="M104 28 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6Z" /></g>}
        </svg>
        {react?.k === 'heart' && <span key={react.n} className="heart" aria-hidden>💖</span>}
      </button>
    </span>
  );
}
