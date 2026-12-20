import { parseAmount } from '../lib/format';
import { createPortal } from 'react-dom';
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
  return createPortal( // on <body>: a page's transform/z-index can never trap the sheet under the tab bar
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="x" onClick={onClose} aria-label="close">✕</button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>;
/** Chips: one choice among a few. */
export function Chips<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return <div className="chips">{options.map((o) => <button key={String(o.v)} type="button" aria-pressed={o.v === value} className={`chip ${o.v === value ? 'on' : ''}`} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>;
}
/** Segmented control: 2–3 big side-by-side choices (sub-pages of a tab). */
export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return <div className="seg" role="tablist" style={{ ['--n' as string]: options.length, ['--i' as string]: Math.max(0, options.findIndex((o) => o.v === value)) }}><i className="seg-ind" aria-hidden />{options.map((o) => <button key={o.v} type="button" role="tab" aria-selected={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>;
}
/** Money that counts up/down when it changes. */
export function Money({ n, compact }: { n: number; compact?: boolean }) { const { money } = useT(), v = useCountUp(n); return <>{money(Math.round(v), compact)}</>; }
export const Bar = ({ pct, color = 'var(--accent)' }: { pct: number; color?: string }) => <div className="bar"><i style={{ width: `${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%`, background: color }} /></div>;
/** Number input (decimals ok): keeps the raw text while typing and reports a number. */
/** Money/number box: accepts Indonesian (25.000 · 1.250.000 · 15,2jt · 250rb) and English (25,000) formats. */
export function NumInput({ value, onChange, ...r }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [txt, setTxt] = useState(value ? String(value) : '');
  const parse = (v: string) => { const n = parseAmount(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  useEffect(() => { if (parse(txt) !== value) setTxt(value ? String(value) : ''); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input inputMode="decimal" {...r} value={txt} onChange={(e) => { const v = e.target.value.replace(/[^\d.,a-zA-Z ]/g, ''); setTxt(v); onChange(parse(v)); }} />;
}
