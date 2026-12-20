import { Mascot, type Mood } from '../components/Mascot';
import { Jar } from '../components/Jar';
import { Bar, Card, H, Money } from '../components/ui';
import { anyOver, goalPct, jarStates, totalMoney } from '../lib/jars';
import { monthKey, today } from '../lib/format';
import { portfolioValue } from '../lib/portfolio';
import { useApp } from '../lib/store';
import { useT } from '../lib/useT';
import { JAR_COLOR, JAR_EMOJI } from '../lib/types';

export default function Home({ go }: { go: (tab: string) => void }) {
  const { profile, kid } = useApp(), { t, money } = useT();
  const js = jarStates(kid, monthKey(today())), over = anyOver(js);
  const recent = kid.goals.some((g) => g.done && g.done >= today().slice(0, 8) + '01');
  const mood: Mood = over ? 'worried' : recent ? 'celebrate' : 'happy';
  const next = kid.goals.filter((g) => !g.done).sort((a, b) => b.saved / (b.target || 1) - a.saved / (a.target || 1))[0];
  const tip = t('tip.' + (new Date().getDate() % 7));
  return (
    <div className="stack">
      <Card className="hero">
        <Mascot mood={mood} size={120} />
        <div>
          <h1>{t('home.hi', { name: profile.name })}</h1>
          <p className="muted">{over ? t('home.moodOver') : recent ? t('home.moodGoal') : t('home.moodOk')}</p>
          <div className="label">{t('home.total')}</div>
          <div className="big-money"><Money n={totalMoney(js, kid.goals) + portfolioValue(kid.holdings)} /></div>
        </div>
      </Card>
      <Card onClick={() => go('jars')} className="tap">
        <H>{t('home.jars')}</H>
        <div className="row jar-row">
          {js.map((j) => (
            <div key={j.jar} className="mini-jar">
              <Jar level={j.level} color={JAR_COLOR[j.jar]} emoji={JAR_EMOJI[j.jar]} over={j.over} size={62} />
              <b>{t('jar.' + j.jar)}</b><small className={j.over ? 'bad' : ''}><Money n={j.left} compact /></small>
            </div>
          ))}
        </div>
      </Card>
      <Card onClick={() => go('jars')} className="tap">
        <H>{t('home.nextGoal')}</H>
        {next ? (<><div className="row between"><b>{next.emoji} {next.name}</b><span>{t('goal.of', { a: money(next.saved, true), b: money(next.target, true) })}</span></div><Bar pct={goalPct(next)} /></>) : <p className="muted">{t('home.noGoal')}</p>}
      </Card>
      <Card><H>💡 {t('home.tip')}</H><p>{tip}</p></Card>
    </div>
  );
}
