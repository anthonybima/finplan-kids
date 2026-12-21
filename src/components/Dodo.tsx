import type { SpriteProps } from './parts';

const INK = '#1A1A1A';

/** Dodo — original generic rubber-duck bath toy: chubby matte-vinyl body, big round head, wide flat orange bill, wing nubs, floating on ripples. No outlines, soft shapes only. */
export function Dodo({ m, g }: SpriteProps) {
  const u = (s: string) => `url(#${g(s)})`, up = m === 'celebrate', wave = m === 'wave', worry = m === 'worried', think = m === 'thinking', sleepy = m === 'sleepy';
  const la = up ? 120 : 0, ra = up || wave ? -120 : 0;
  const ey = think ? 43 : 49, tilt = worry ? 14 : 0;
  const lip = m === 'happy' || wave ? 'M37 65 Q58 76 79 65' : up ? 'M36 64 Q58 80 80 64' : worry ? 'M40 71 Q58 65 76 71' : 'M38 67 Q58 71 78 67';
  const eye = (cx: number, side: 1 | -1) => {
    if (up) return <path key={cx} d={`M${cx - 6} 52 Q${cx} 43 ${cx + 6} 52`} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />;
    if (sleepy) return <path key={cx} d={`M${cx - 6} 47 Q${cx} 54 ${cx + 6} 47`} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />;
    return (
      <g key={cx} className="eye"><g transform={`rotate(${side * tilt} ${cx} ${ey})`}>
        <ellipse cx={cx} cy={ey} rx="4.4" ry="5.8" fill={INK} /><circle cx={cx + 1.6} cy={ey - 2.2} r="1.6" fill="#fff" />
      </g></g>
    );
  };
  return (
    <>
      <defs>
        <radialGradient id={g('y')} cx=".32" cy=".25" r=".95"><stop offset="0" stopColor="#FFE866" /><stop offset=".45" stopColor="#FFD21F" /><stop offset="1" stopColor="#F5B800" /></radialGradient>
        <radialGradient id={g('h')} cx=".35" cy=".28" r=".85"><stop offset="0" stopColor="#FFE866" /><stop offset=".5" stopColor="#FFD21F" /><stop offset="1" stopColor="#F7BC05" /></radialGradient>
        <linearGradient id={g('s')} x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stopColor="#D98E00" stopOpacity="0" /><stop offset="1" stopColor="#D98E00" stopOpacity=".45" /></linearGradient>
        <radialGradient id={g('k')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#C97F00" stopOpacity=".5" /><stop offset="1" stopColor="#C97F00" stopOpacity="0" /></radialGradient>
        <radialGradient id={g('l')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <linearGradient id={g('o')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF9A3F" /><stop offset="1" stopColor="#FF7A1A" /></linearGradient>
        <linearGradient id={g('w')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9AD8F3" stopOpacity=".85" /><stop offset="1" stopColor="#5BC0EB" stopOpacity=".92" /></linearGradient>
      </defs>
      <g className="dbody">
        <path d="M96 100 Q119 98 117 74 Q109 85 98 88Z" fill="#F5B800" />
        <path d="M14 100 Q14 68 60 68 Q106 68 106 100 Q106 124 88 127 L32 127 Q14 124 14 100Z" fill={u('y')} />
        <path d="M14 100 Q14 68 60 68 Q106 68 106 100 Q106 124 88 127 L32 127 Q14 124 14 100Z" fill={u('s')} />
        <ellipse cx="60" cy="84" rx="38" ry="11" fill={u('k')} />
        <g transform={`rotate(${la} 24 92)`}><g className="wing l" style={{ transformOrigin: '24px 92px' }}><ellipse cx="16" cy="102" rx="9.5" ry="15" transform="rotate(16 16 102)" fill="#F7BC05" /><ellipse cx="14" cy="97" rx="3.5" ry="6" transform="rotate(16 14 97)" fill={u('l')} /></g></g>
        <g transform={`rotate(${ra} 96 92)`}><g className="wing r" style={{ transformOrigin: '96px 92px' }}><ellipse cx="104" cy="102" rx="9.5" ry="15" transform="rotate(-16 104 102)" fill="#F7BC05" /></g></g>
        <ellipse cx="42" cy="88" rx="14" ry="6" transform="rotate(-18 42 88)" fill={u('l')} opacity=".5" />
        <circle cx="60" cy="48" r="33" fill={u('h')} />
        <ellipse cx="45" cy="30" rx="13" ry="8" transform="rotate(-32 45 30)" fill={u('l')} />
        {eye(44, -1)}{eye(72, 1)}
        <path d="M33 59 Q58 48 83 59 Q92 69 80 74 Q58 80 36 74 Q24 69 33 59Z" fill={u('o')} />
        <ellipse cx="50" cy="57" rx="7" ry="2.2" transform="rotate(-8 50 57)" fill="#fff" opacity=".35" />
        <path d={lip} fill="none" stroke="#D95F0A" strokeWidth="1.5" strokeLinecap="round" opacity=".55" />
      </g>
      <ellipse cx="60" cy="126" rx="58" ry="12" fill={u('w')} />
      <path className="shimmer" d="M16 124 Q26 120 36 124 M82 129 Q92 125 102 129" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      {[0, 1, 2].map((i) => <ellipse key={i} className="ring" style={{ animationDelay: `${i * 1.2}s` }} cx="60" cy="128" rx="30" ry="6" fill="none" stroke="#fff" strokeWidth="2" />)}
      {worry && <path className="sweat" d="M95 30 q6 9 0 13 q-6 -4 0 -13z" fill="#8FD8FF" />}
      {think && <g className="dots"><circle cx="96" cy="26" r="2.4" fill="#5BC0EB" /><rect x="94" y="2" width="26" height="17" rx="8.5" fill="#fff" /><circle cx="101" cy="10.5" r="2" fill="#5BC0EB" /><circle cx="107" cy="10.5" r="2" fill="#5BC0EB" /><circle cx="113" cy="10.5" r="2" fill="#5BC0EB" /></g>}
      {sleepy && <g className="zzz" fill="#5BC0EB" fontWeight="800" fontFamily="inherit"><text x="94" y="30" fontSize="14">z</text><text x="104" y="16" fontSize="10">z</text></g>}
      {up && <g className="sparkle" fill="#FF7A1A"><path d="M12 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" /><path d="M106 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6Z" /><path d="M96 4 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2Z" fill="#FFD21F" /></g>}
    </>
  );
}
