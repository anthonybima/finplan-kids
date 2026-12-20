export type Mood = 'happy' | 'worried' | 'thinking' | 'celebrate' | 'wave' | 'sleepy';
export interface SpriteProps { m: Mood; g: (s: string) => string }
const NAVY = '#1E2A5A';

/** Shared eye: glossy white + pupil (arc when happy-closed, curve when sleepy). `dy` shifts it for the character's face. */
export function Eye({ cx, side, mood, dy = 0 }: { cx: number; side: 1 | -1; mood: Mood; dy?: number }) {
  const t = `translate(0 ${dy})`;
  if (mood === 'celebrate') return <path transform={t} d={`M${cx - 8} 57 Q${cx} 45 ${cx + 8} 57`} fill="none" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />;
  if (mood === 'sleepy') return <path transform={t} d={`M${cx - 8} 53 Q${cx} 60 ${cx + 8} 53`} fill="none" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />;
  const look = mood === 'thinking' ? { x: 2 * side + 1, y: -3 } : { x: 0, y: mood === 'worried' ? 1 : 0 }, pr = mood === 'worried' ? 5 : 6;
  return (
    <g className="eye" transform={t}>
      <ellipse cx={cx} cy="53" rx="10" ry="11" fill="#fff" />
      <circle cx={cx + look.x} cy={54 + look.y} r={pr} fill={NAVY} />
      <circle cx={cx + look.x + 2} cy={51.5 + look.y} r="2.2" fill="#fff" /><circle cx={cx + look.x - 2} cy={57 + look.y} r="1" fill="#fff" opacity=".8" />
    </g>
  );
}

/** Mood overlays shared by every character: worried sweat (+brows), thinking dots, sleepy zzz, celebrate sparkles. */
export function MoodMarks({ m, browY }: { m: Mood; browY?: number }) {
  return (
    <>
      {m === 'worried' && <>
        {browY != null && <><path d={`M34 ${browY} L54 ${browY + 6}`} stroke={NAVY} strokeWidth="3" strokeLinecap="round" /><path d={`M86 ${browY} L66 ${browY + 6}`} stroke={NAVY} strokeWidth="3" strokeLinecap="round" /></>}
        <path className="sweat" d="M96 48 q6 9 0 13 q-6 -4 0 -13z" fill="#8FD8FF" />
      </>}
      {m === 'thinking' && <g className="dots"><circle cx="100" cy="22" r="3" fill="var(--accent2)" /><circle cx="107" cy="12" r="4.5" fill="var(--accent2)" /><circle cx="114" cy="-2" r="6.5" fill="var(--accent2)" /></g>}
      {m === 'sleepy' && <g className="zzz" fill="var(--accent2)" fontWeight="800" fontFamily="inherit"><text x="92" y="30" fontSize="14">z</text><text x="102" y="16" fontSize="10">z</text></g>}
      {m === 'celebrate' && <g className="sparkle" fill="var(--accent)"><path d="M14 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" /><path d="M104 28 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6Z" /></g>}
    </>
  );
}

