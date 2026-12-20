import { useEffect, useId, useRef, useState } from 'react';
/** A glass jar that fills to `level` (0..1) with a waving top. Level rising = coins drop in with a splash. Over budget: red tint + shake. */
export function Jar({ level, color, emoji, over = false, size = 110 }: { level: number; color: string; emoji: string; over?: boolean; size?: number }) {
  const cid = useId().replace(/:/g, ''), prev = useRef(level), [drop, setDrop] = useState(0);
  useEffect(() => { if (level > prev.current + 0.005) { setDrop((n) => n + 1); const t = setTimeout(() => setDrop(0), 1300); prev.current = level; return () => clearTimeout(t); } prev.current = level; }, [level]);
  const h = 88, y = 28 + h * (1 - Math.max(0.04, level)); // liquid top
  const fill = over ? '#ff6b6b' : color;
  return (
    <svg className={`jar ${over ? 'over' : ''}`} width={size} height={size * 1.25} viewBox="0 0 100 125" role="img" aria-label={emoji}>
      <defs>
        <clipPath id={cid}><path d="M20 28 H80 V104 Q80 116 68 116 H32 Q20 116 20 104Z" /></clipPath>
        <linearGradient id={cid + 'g'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={fill} stopOpacity=".95" /><stop offset="1" stopColor={fill} stopOpacity=".65" /></linearGradient>
      </defs>
      <g clipPath={`url(#${cid})`}>
        <rect x="0" y="28" width="100" height="90" fill="#EAF7FF" opacity=".7" />
        <g className="liquid" style={{ transform: `translateY(${y}px)`, transition: 'transform 1s cubic-bezier(.3,1.4,.5,1)' }}>
          <g className="wave"><path d="M-100 0 Q-87.5 -7 -75 0 T-50 0 T-25 0 T0 0 T25 0 T50 0 T75 0 T100 0 T125 0 T150 0 V120 H-100Z" fill={`url(#${cid}g)`} /></g>
          <rect x="0" y="6" width="100" height="120" fill={`url(#${cid}g)`} />
        </g>
      </g>
      <path d="M20 28 H80 V104 Q80 116 68 116 H32 Q20 116 20 104Z" fill="#fff" fillOpacity=".12" stroke="#1E2A5A" strokeOpacity=".7" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="16" y="14" width="68" height="14" rx="7" fill="#FFB36B" stroke="#1E2A5A" strokeOpacity=".7" strokeWidth="2.5" />
      <text x="50" y="82" textAnchor="middle" fontSize="28">{emoji}</text>
      <path d="M28 40 V92" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
      {drop > 0 && <g key={drop} className="coins" aria-hidden>{[38, 50, 62].map((x, i) => <g key={x} className="coin" style={{ animationDelay: `${i * 0.18}s`, ['--ty' as string]: `${y - 4}px` }}><circle cx={x} cy="0" r="6" fill="#FFC53D" stroke="#E08A00" strokeWidth="1.5" /><text x={x} y="3.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#B86A00">$</text></g>)}
        <ellipse className="splash" cx="50" cy={y} rx="22" ry="4" fill="#fff" opacity=".0" /></g>}
    </svg>
  );
}
