export type Lang = 'en' | 'id' | 'zh';
export const LANGS: Lang[] = ['id', 'en', 'zh'];
/** Money always uses Rp + IDR grouping (zh too). */
const LOC: Record<Lang, string> = { en: 'en-ID', id: 'id-ID', zh: 'id-ID' };
export const DATE_LOC: Record<Lang, string> = { en: 'en-GB', id: 'id-ID', zh: 'zh-CN' };
export const NUM_LOC: Record<Lang, string> = { en: 'en-US', id: 'id-ID', zh: 'zh-CN' };
/** Browser language → app language (id / zh / en, default en). */
export const detectLang = (nav = typeof navigator !== 'undefined' ? navigator.language : ''): Lang => { const l = (nav || '').toLowerCase(); return l.startsWith('id') || l.startsWith('in') ? 'id' : l.startsWith('zh') ? 'zh' : 'en'; };
/** The one money formatter: Rp 15.250.000 (compact: Rp 15,3 jt / Rp 15.3M). */
export function formatMoney(n: number, lang: Lang = 'id', compact = false): string {
  if (!isFinite(n)) return '–';
  try {
    return new Intl.NumberFormat(LOC[lang], { style: 'currency', currency: 'IDR', maximumFractionDigits: compact ? 1 : 0, notation: compact ? 'compact' : 'standard' }).format(n);
  } catch { return 'Rp ' + Math.round(n); }
}
