import { Button, Card, H } from './ui';
import { today } from '../lib/format';
import { investLeft } from '../lib/portfolio';
import { actions, useApp } from '../lib/store';
import { useT } from '../lib/useT';

/** The auto-invest switch (grown-ups only) + a line saying what it does. */
export function AutoToggle() {
  const { kid, isParent } = useApp(), { t, theme } = useT(), m = theme.mascotName;
  return (
    <>
      <label className="row"><input type="checkbox" checked={kid.autoInvest} disabled={!isParent} onChange={(e) => actions.setKid((k) => ({ ...k, autoInvest: e.target.checked }))} />
        <span><b>🤖 {t('ai.toggle', { m })}</b><br /><small className="muted">{t('ai.toggle.d', { m })}{!isParent && ` · ${t('common.parentOnly')}`}</small></span></label>
    </>
  );
}

/** When the Invest jar already holds money: one button moves it into My portfolio by Pip's plan. */
export function CatchUp() {
  const { kid } = useApp(), { t, money, theme } = useT(), left = Math.floor(investLeft(kid, today()));
  if (left < 1) return null;
  return (
    <Card>
      <H>🌱 {t('ai.catch.t')}</H>
      <Button big onClick={() => actions.catchUp(today())}>{t('ai.catch', { a: money(left), m: theme.mascotName })}</Button>
    </Card>
  );
}
