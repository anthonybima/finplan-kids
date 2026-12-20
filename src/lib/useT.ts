import { translate, type Key, type T } from './i18n';
import { useApp } from './store';
import { formatMoney, type Lang } from './money';
import type { ThemeDef } from './themes';
/** t() + money() bound to the current language and theme copy overrides. */
export function useT(): { t: T; money: (n: number, compact?: boolean) => string; lang: Lang; theme: ThemeDef } {
  const { lang, theme } = useApp(), over = theme.copy[lang];
  return { lang, theme, t: (k, p) => translate(lang, k, p, over[k as Key]), money: (n, c) => formatMoney(n, lang, c) };
}
