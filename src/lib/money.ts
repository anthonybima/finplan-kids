export type Lang = 'en' | 'id';
const LOC: Record<Lang, string> = { en: 'en-ID', id: 'id-ID' };
/** The one money formatter: Rp 15.250.000 (compact: Rp 15,3 jt / Rp 15.3M). */
export function formatMoney(n: number, lang: Lang = 'id', compact = false): string {
  if (!isFinite(n)) return '–';
  try {
    return new Intl.NumberFormat(LOC[lang], { style: 'currency', currency: 'IDR', maximumFractionDigits: compact ? 1 : 0, notation: compact ? 'compact' : 'standard' }).format(n);
  } catch { return 'Rp ' + Math.round(n); }
}
