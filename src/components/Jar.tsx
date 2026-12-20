import { useId } from 'react';
/** A glass jar that fills to `level` (0..1) with a waving top. Over budget: red tint + shake. */
export function Jar({ level, color, emoji, over = false, size = 110 }: { level: number; color: string; emoji: string; over?: boolean; size?: number }) {
  const cid = useId().replace(/:/g, '');
  const h = 88, y = 28 + h * (1 - Math.max(0.04, level)); // liquid top
  const fill = over ? '#ff6b6b' : color;
  return (
    <svg className={`jar ${over ? 'over' : ''}`} width={size} height={size * 1.25} viewBox="0 0 100 125" role="img" aria-label={emoji}>
      <defs><clipPath id={cid}><path d="M20 28 H80 V104 Q80 116 68 116 H32 Q20 116 20 104Z" /></clipPath></defs>
      <g clipPath={`url(#${cid})`}>
        <rect x="0" y="28" width="100" height="90" fill="#eaf7ff" />
        <g className="liquid" style={{ transform: `translateY(${y}px)`, transition: 'transform 1s cubic-bezier(.3,1.4,.5,1)' }}>
          <g className="wave"><path d="M-100 0 Q-87.5 -7 -75 0 T-50 0 T-25 0 T0 0 T25 0 T50 0 T75 0 T100 0 T125 0 T150 0 V120 H-100Z" fill={fill} /></g>
          <rect x="0" y="6" width="100" height="120" fill={fill} opacity=".25" />
        </g>
      </g>
      <path d="M20 28 H80 V104 Q80 116 68 116 H32 Q20 116 20 104Z" fill="none" stroke="#2b3a67" strokeWidth="4.5" strokeLinejoin="round" />
      <rect x="16" y="14" width="68" height="14" rx="7" fill="#ffd84d" stroke="#2b3a67" strokeWidth="4.5" />
      <text x="50" y="82" textAnchor="middle" fontSize="30">{emoji}</text>
      <path d="M28 40 V92" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}
