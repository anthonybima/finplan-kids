import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useCountUp } from '../lib/fx';
import { useT } from '../lib/useT';

export const Card = ({ children, className = '', ...r }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) => <div className={`card ${className}`} {...r}>{children}</div>;
export const H = ({ children }: { children: ReactNode }) => <h2 className="h">{children}</h2>;
export function Button({ kind = 'primary', big, className = '', ...r }: { kind?: 'primary' | 'ghost' | 'danger'; big?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`btn ${kind} ${big ? 'big' : ''} ${className}`} {...r} />;
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="close">✕</button></div>
        {children}
      </div>
    </div>
  );
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>;
/** Chips: one choice among a few. */
export function Chips<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return <div className="chips">{options.map((o) => <button key={String(o.v)} type="button" aria-pressed={o.v === value} className={`chip ${o.v === value ? 'on' : ''}`} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>;
}
/** Money that counts up/down when it changes. */
export function Money({ n, compact }: { n: number; compact?: boolean }) { const { money } = useT(), v = useCountUp(n); return <>{money(Math.round(v), compact)}</>; }
export const Bar = ({ pct, color = 'var(--accent)' }: { pct: number; color?: string }) => <div className="bar"><i style={{ width: `${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%`, background: color }} /></div>;
/** Number input (decimals ok): keeps the raw text while typing and reports a number. */
export function NumInput({ value, onChange, ...r }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [txt, setTxt] = useState(value ? String(value) : '');
  useEffect(() => { if ((Number(txt) || 0) !== value) setTxt(value ? String(value) : ''); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input inputMode="decimal" {...r} value={txt} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); setTxt(v); onChange(Number(v) || 0); }} />;
}
