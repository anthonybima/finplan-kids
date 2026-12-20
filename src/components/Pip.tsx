import { Eye, type SpriteProps } from './parts';

const NAVY = '#1E2A5A', ORANGE = '#FF8A3D';

/** Pip — original knitted-scarf penguin, redrawn softer: one chubby round body (no head seam), rounded flippers & feet. */
export function Pip({ m, g }: SpriteProps) {
  const up = m === 'celebrate', wave = m === 'wave', think = m === 'thinking', u = (s: string) => `url(#${g(s)})`;
  const la = up ? 130 : think ? -22 : 0, ra = up || wave ? -130 : 0;
  const scarf = 'M17 72 Q60 92 103 72 Q107 80 100 86 Q60 107 20 86 Q13 80 17 72Z';
  return (
    <>
      <defs>
        <linearGradient id={g('b')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3D5199" /><stop offset="1" stopColor="#1D2658" /></linearGradient>
        <radialGradient id={g('w')} cx=".5" cy=".4" r=".7"><stop offset="0" stopColor="#FFFBF2" /><stop offset="1" stopColor="#FFE9C9" /></radialGradient>
        <linearGradient id={g('o')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFB878" /><stop offset="1" stopColor={ORANGE} /></linearGradient>
        <linearGradient id={g('t')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#45DAC8" /><stop offset="1" stopColor="#12A596" /></linearGradient>
        <radialGradient id={g('c')}><stop offset="0" stopColor="#FF8FA3" stopOpacity=".8" /><stop offset="1" stopColor="#FF8FA3" stopOpacity="0" /></radialGradient>
        <clipPath id={g('s')}><path d={scarf} /></clipPath>
      </defs>
      <ellipse className="shadow" cx="60" cy="135" rx="38" ry="5" fill={NAVY} opacity=".16" />
      <g className="hop"><g className="sway"><g className="breath">
        <ellipse cx="42" cy="129" rx="15" ry="6.5" fill={u('o')} /><ellipse cx="78" cy="129" rx="15" ry="6.5" fill={u('o')} />
        <g transform={`rotate(${la} 22 68)`}><g className="flip l" style={{ transformOrigin: '22px 68px' }}><ellipse cx="11" cy="92" rx="10" ry="23" transform="rotate(8 11 92)" fill={u('b')} /></g></g>
        <g transform={`rotate(${ra} 98 68)`}><g className="flip r" style={{ transformOrigin: '98px 68px' }}><ellipse cx="109" cy="92" rx="10" ry="23" transform="rotate(-8 109 92)" fill={u('b')} /></g></g>
        <ellipse cx="60" cy="82" rx="47" ry="50" fill={u('b')} />
        <ellipse cx="42" cy="54" rx="17" ry="10" transform="rotate(-20 42 54)" fill="#fff" opacity=".08" />
        <ellipse cx="60" cy="99" rx="33" ry="33" fill={u('w')} />
        <ellipse cx="30" cy="68" rx="8.5" ry="5.5" fill={u('c')} /><ellipse cx="90" cy="68" rx="8.5" ry="5.5" fill={u('c')} />
        <Eye cx={45} side={-1} mood={m} dy={4} /><Eye cx={75} side={1} mood={m} dy={4} />
        <path d={up ? 'M51 65 Q60 68 69 65 Q67 78 60 78 Q53 78 51 65Z' : 'M52 65 Q60 62 68 65 Q65 76 60 76 Q55 76 52 65Z'} fill={u('o')} />
        {(m === 'happy' || m === 'wave') && <path d="M55 72 Q60 76 65 72" fill="none" stroke="#C25A1A" strokeWidth="1.6" strokeLinecap="round" opacity=".5" />}
        <g className="scarf">
          <path d={scarf} fill={u('o')} />
          <g clipPath={`url(#${g('s')})`} fill={u('t')}>{[30, 50, 70, 90].map((x) => <path key={x} d={`M${x} 64 l9 0 l-4 44 l-9 0Z`} />)}</g>
          <g className="tassel" style={{ transformOrigin: '84px 90px' }}>
            <path d="M77 88 Q85 93 93 88 L95 112 Q85 118 78 114Z" fill={u('o')} /><path d="M78 99 Q86 102 94 99 L94.5 105 Q86 108 78.4 105Z" fill={u('t')} />
            <path d="M80 115 v7 M85.5 116 v8 M91 114 v7" stroke={ORANGE} strokeWidth="3" strokeLinecap="round" />
          </g>
        </g>
        <path d="M30 46 C26 8 94 8 90 46Z" fill={u('t')} />
        <path d="M44 22 Q50 14 60 13" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".35" />
        <rect x="27" y="36" width="66" height="12" rx="6" fill="#0E9F90" />
        <path d="M36 39 v6 M44 39 v6 M52 39 v6 M60 39 v6 M68 39 v6 M76 39 v6 M84 39 v6" stroke="#45DAC8" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
        <circle className="pom" cx="60" cy="10" r="8" fill={u('o')} />
      </g></g></g>
    </>
  );
}
