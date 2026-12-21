import type { T } from './i18n';

/** "{g} in 5 months" / "in about 2.5 years" / "already full" … one sentence for any goal or portfolio target. `m`: months (0 = reached, null = not within 10 years). */
export function etaLine(t: T, m: number | null, name: string, canSave: boolean): string {
  return m === 0 ? t('fu.eta.now', { g: name }) : m == null ? t(canSave ? 'fu.eta.far' : 'fu.eta.never', { g: name }) : m === 1 ? t('fu.eta.1', { g: name }) : m >= 24 ? t('fu.eta.y', { g: name, y: (m / 12).toFixed(1).replace(/\.0$/, '') }) : t('fu.eta', { g: name, m });
}
