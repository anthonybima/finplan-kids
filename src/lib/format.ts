// Date + amount helpers (trimmed from FinPlan). Indonesian formats: 15.250.000 · DB/CR · 15,2jt · 250rb
import { DATE_LOC, NUM_LOC, type Lang } from './money';
export const today = () => toISO(new Date());
export function toISO(d: Date) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}
export const monthKey = (iso: string) => iso.slice(0, 7);
/** Parse numbers in "1.234.567,89", "1,234,567.89", "Rp 50.000", "(1.000)", "50,000.00 DB" etc. */
export function parseAmount(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (raw == null) return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;
  let mult = 1;
  s = s.replace(/(\d)\s*(jt|juta|rb|ribu|k)\b/i, (_, d, u) => { mult = /^(jt|juta)$/i.test(u) ? 1e6 : 1e3; return d; }); // 15,2jt · 250rb
  let neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /\bDB\b|\bD\b$|debit/i.test(s);
  s = s.replace(/[^\d.,-]/g, '');
  s = s.replace(/-/g, '');
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,56
    else s = s.replace(/,/g, ''); // 1,234.56
  } else if (lastComma >= 0) {
    const dec = s.length - lastComma - 1;
    s = (s.match(/,/g)!.length === 1 && dec <= 2) ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if (lastDot >= 0) {
    const dec = s.length - lastDot - 1;
    if (s.match(/\./g)!.length > 1 || dec === 3) s = s.replace(/\./g, ''); // 50.000 => thousands
  }
  const v = parseFloat(s);
  return isNaN(v) ? NaN : neg ? -v * mult : v * mult;
}

/** Parse dates: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YY, DD MMM YYYY (id/en), Excel serial. */
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
};
export function parseDate(raw: unknown, preferDayFirst = true): string | null {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date && !isNaN(raw.getTime())) return toISO(raw);
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) { // Excel serial
    const d = new Date(Math.round((raw - 25569) * 86400 * 1000));
    return d.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/);
  if (m) {
    let a = +m[1], b = +m[2];
    let y = m[3] ? +m[3] : new Date().getFullYear();
    if (y < 100) y += 2000;
    let day = preferDayFirst ? a : b, mon = preferDayFirst ? b : a;
    if (mon > 12 && day <= 12) [day, mon] = [mon, day];
    return iso(y, mon, day);
  }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{2,4})/);
  if (m && MONTHS[m[2].toLowerCase()]) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, MONTHS[m[2].toLowerCase()], +m[1]); }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : toISO(d);
}
function iso(y: number, m: number, d: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "16 Dec 2026" / "16 Des 2026". */
export function fmtShort(iso: string, lang: Lang) {
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString(DATE_LOC[lang], { day: 'numeric', month: 'short', year: 'numeric' });
}
/** "December 2026" / "Desember 2026" from "2026-12". */
export function fmtMonth(ym: string, lang: Lang) {
  const d = new Date(ym + '-01T00:00:00');
  return isNaN(d.getTime()) ? ym : d.toLocaleDateString(DATE_LOC[lang], { month: 'long', year: 'numeric' });
}

/** 0.052 → "5.2%" (one decimal, the language's decimal mark). */
export const fmtPct = (frac: number, lang: Lang) => new Intl.NumberFormat(NUM_LOC[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(frac * 100) + '%';
