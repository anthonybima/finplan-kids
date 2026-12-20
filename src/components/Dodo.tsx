import { Eye, type SpriteProps } from './parts';


/** Dodo — original sunny duckling: round yellow body, small orange bill, tiny wings, blue sailor bandana, floating on ripples. */
export function Dodo({ m, g }: SpriteProps) {
  const up = m === 'celebrate', wave = m === 'wave', u = (s: string) => `url(#${g(s)})`;
  const la = up ? 115 : 0, ra = up || wave ? -115 : 0;
  return (
    <>
      <defs>
        <radialGradient id={g('y')} cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#FFEA85" /><stop offset=".6" stopColor="#FFD84D" /><stop offset="1" stopColor="#F5BE2B" /></radialGradient>
        <linearGradient id={g('o')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFB84A" /><stop offset="1" stopColor="#FF9F1C" /></linearGradient>
        <linearGradient id={g('u')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7DD3F5" /><stop offset="1" stopColor="#3FA9D8" /></linearGradient>
        <linearGradient id={g('w')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8FD8F5" stopOpacity=".85" /><stop offset="1" stopColor="#5BC0EB" stopOpacity=".92" /></linearGradient>
        <radialGradient id={g('c')}><stop offset="0" stopColor="#FF8FA3" stopOpacity=".8" /><stop offset="1" stopColor="#FF8FA3" stopOpacity="0" /></radialGradient>
      </defs>
      <g className="dbody">
        <path d="M100 98 Q113 92 116 80 Q113 100 106 110Z" fill="#F5BE2B" />
        <ellipse cx="60" cy="100" rx="44" ry="30" fill={u('y')} />
        <g transform={`rotate(${la} 28 88)`}><g className="wing l" style={{ transformOrigin: '28px 88px' }}><ellipse cx="18" cy="102" rx="11" ry="18" transform="rotate(14 18 102)" fill="#F5BE2B" /></g></g>
        <g transform={`rotate(${ra} 92 88)`}><g className="wing r" style={{ transformOrigin: '92px 88px' }}><ellipse cx="102" cy="102" rx="11" ry="18" transform="rotate(-14 102 102)" fill="#F5BE2B" /></g></g>
        <circle cx="60" cy="52" r="32" fill={u('y')} />
        <ellipse cx="46" cy="36" rx="12" ry="7" transform="rotate(-25 46 36)" fill="#fff" opacity=".28" />
        <path className="tuft" style={{ transformOrigin: '60px 22px' }} d="M58 22 Q50 8 60 5 Q66 10 63 22Z" fill="#F5BE2B" />
        <path d="M32 78 Q60 94 88 78 Q86 86 81 90 L60 111 L39 90 Q34 86 32 78Z" fill={u('u')} />
        <path d="M34 80 Q60 95 86 80" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".9" />
        <circle cx="60" cy="97" r="3" fill="#fff" opacity=".85" />
        <ellipse cx="35" cy="63" rx="8" ry="5.5" fill={u('c')} /><ellipse cx="85" cy="63" rx="8" ry="5.5" fill={u('c')} />
        <Eye cx={46} side={-1} mood={m} dy={-3} /><Eye cx={74} side={1} mood={m} dy={-3} />
        {up
          ? <><path d="M49 57 Q60 51 71 57 Q70 62 60 62 Q50 62 49 57Z" fill={u('o')} /><path d="M51 62 Q60 61 69 62 Q68 74 60 74 Q52 74 51 62Z" fill="#E8761A" /><ellipse cx="60" cy="70" rx="5" ry="3" fill="#FF8FA3" /></>
          : <><path d="M48 58 Q60 51 72 58 Q72 71 60 72 Q48 71 48 58Z" fill={u('o')} /><ellipse cx="57" cy="57" rx="4" ry="1.6" fill="#fff" opacity=".35" />
            <circle cx="56" cy="60" r="1" fill="#C25A1A" opacity=".6" /><circle cx="64" cy="60" r="1" fill="#C25A1A" opacity=".6" />
            {(m === 'happy' || m === 'wave') && <path d="M54 67 Q60 71 66 67" fill="none" stroke="#C25A1A" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />}</>}
      </g>
      <ellipse cx="60" cy="123" rx="58" ry="14" fill={u('w')} />
      <path className="shimmer" d="M18 121 Q28 117 38 121 M80 126 Q90 122 100 126" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      {[0, 1, 2].map((i) => <ellipse key={i} className="ring" style={{ animationDelay: `${i * 1.2}s` }} cx="60" cy="126" rx="30" ry="6" fill="none" stroke="#fff" strokeWidth="2" />)}
    </>
  );
}
