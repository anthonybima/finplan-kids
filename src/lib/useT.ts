import { translate, type T } from './i18n';
import { useApp } from './store';
import { formatMoney } from './money';
/** t() + money() bound to the current language. */
export function useT(): { t: T; money: (n: number, compact?: boolean) => string; lang: 'en' | 'id' } {
  const { lang } = useApp();
  return { lang, t: (k, p) => translate(lang, k, p), money: (n, c) => formatMoney(n, lang, c) };
}
