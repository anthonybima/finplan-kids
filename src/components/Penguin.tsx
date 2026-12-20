export type Mood = 'happy' | 'worried' | 'thinking' | 'celebrate';
/** Pip, the one penguin. Pure SVG; CSS (styles.css) animates waddle, blink, flap, bounce per mood. */
export function Penguin({ mood = 'happy', size = 140, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  const up = mood === 'celebrate';
  return (
    <svg className={`peng ${mood} ${className}`} width={size} height={size * 1.15} viewBox="0 0 120 138" role="img" aria-label={`Penguin (${mood})`}>
      <g className="peng-body">
        <ellipse cx="42" cy="128" rx="14" ry="6" fill="#ff9a2e" stroke="#2b3a67" strokeWidth="3" className="foot l" />
        <ellipse cx="78" cy="128" rx="14" ry="6" fill="#ff9a2e" stroke="#2b3a67" strokeWidth="3" className="foot r" />
        <ellipse cx="60" cy="80" rx="42" ry="50" fill="#33457a" stroke="#2b3a67" strokeWidth="4" />
        <ellipse cx="60" cy="88" rx="28" ry="38" fill="#fff" />
        <g className="wing l" style={{ transformOrigin: '22px 62px' }}><path d={up ? 'M24 66 C6 50 2 34 10 28 C20 36 28 50 30 62Z' : mood === 'thinking' ? 'M24 62 C12 70 14 86 28 96 C34 84 32 72 30 62Z' : 'M24 62 C8 72 8 92 20 102 C30 92 32 76 30 62Z'} fill="#33457a" stroke="#2b3a67" strokeWidth="4" strokeLinejoin="round" /></g>
        <g className="wing r" style={{ transformOrigin: '98px 62px' }}><path d={up ? 'M96 66 C114 50 118 34 110 28 C100 36 92 50 90 62Z' : 'M96 62 C112 72 112 92 100 102 C90 92 88 76 90 62Z'} fill="#33457a" stroke="#2b3a67" strokeWidth="4" strokeLinejoin="round" /></g>
        <g className="head">
          <g className="eyes">
            <g className="eye"><ellipse cx="46" cy="52" rx="9" ry="10" fill="#fff" stroke="#2b3a67" strokeWidth="3" /><circle cx={mood === 'thinking' ? 48 : 47} cy={mood === 'thinking' ? 49 : 54} r="4.5" fill="#2b3a67" /><circle cx="49" cy="51" r="1.6" fill="#fff" /></g>
            <g className="eye"><ellipse cx="74" cy="52" rx="9" ry="10" fill="#fff" stroke="#2b3a67" strokeWidth="3" /><circle cx={mood === 'thinking' ? 76 : 73} cy={mood === 'thinking' ? 49 : 54} r="4.5" fill="#2b3a67" /><circle cx="76" cy="51" r="1.6" fill="#fff" /></g>
          </g>
          {mood === 'worried' && <><path d="M36 38 L54 44" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><path d="M84 38 L66 44" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><path className="sweat" d="M92 30 q6 9 0 13 q-6 -4 0 -13z" fill="#7fd6ff" stroke="#2b3a67" strokeWidth="2" /></>}
          <path d={up ? 'M48 64 Q60 86 72 64 Q60 70 48 64Z' : mood === 'worried' ? 'M50 72 Q60 62 70 72 L60 66Z' : 'M50 64 L70 64 L60 78Z'} fill="#ff9a2e" stroke="#2b3a67" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="36" cy="64" rx="6" ry="4" fill="#ff9fb8" opacity=".7" /><ellipse cx="84" cy="64" rx="6" ry="4" fill="#ff9fb8" opacity=".7" />
          {up && <path d="M44 24 L60 -2 L76 24Z" fill="#ff5d8f" stroke="#2b3a67" strokeWidth="3" strokeLinejoin="round" />}
          {up && <circle cx="60" cy="-3" r="5" fill="#ffd84d" stroke="#2b3a67" strokeWidth="2.5" />}
        </g>
      </g>
      {mood === 'thinking' && <g className="dots"><circle cx="100" cy="22" r="3.5" fill="#5cc8ff" /><circle cx="108" cy="12" r="5" fill="#5cc8ff" /><circle cx="116" cy="-2" r="7" fill="#5cc8ff" /></g>}
    </svg>
  );
}
