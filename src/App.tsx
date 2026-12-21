import { useEffect, useState } from 'react';
import { applyTheme } from './lib/themes';
import { actions, useApp } from './lib/store';
import { monthKey, today } from './lib/format';
import { FxHost, Particles, ToastHost } from './components/Fx';
import { Mascot } from './components/Mascot';
import Home from './views/Home';
import Jars from './views/Jars';
import Me from './views/Me';
import Invest from './views/Invest';
import Money from './views/Money';
import { useT } from './lib/useT';

const TABS = [['home', '🏠'], ['jars', '🫙'], ['money', '💰'], ['invest', '📈'], ['me', '🙂']] as const;

export default function App() {
  const [tab, setTab] = useState<string>('home'), { t } = useT(), { theme, lang, kid } = useApp();
  const [mo, setMo] = useState(monthKey(today()));
  useEffect(() => { const id = setInterval(() => setMo(monthKey(today())), 60000); return () => clearInterval(id); }, []);
  useEffect(() => { actions.syncAllowance(); }, [mo, kid]); // allowance → My portfolio, once a month; no-op when nothing changed
  useEffect(() => applyTheme(theme.id), [theme.id]);
  useEffect(() => { document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang; }, [lang]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const idx = Math.max(0, TABS.findIndex(([id]) => id === tab));
  return (
    <div className="app" data-scrolled={scrolled}>
      <div className="aurora" aria-hidden />
      <Particles />
      <FxHost /><ToastHost />
      <header className="top">{theme.mascot !== 'none' && <Mascot mood="wave" size={scrolled ? 26 : 34} tappable={false} />}<span>{t('app.name')}</span></header>
      <main key={tab} className="page">{tab === 'jars' ? <Jars go={setTab} /> : tab === 'money' ? <Money /> : tab === 'invest' ? <Invest /> : tab === 'me' ? <Me /> : <Home go={setTab} />}</main>
      <nav className="tabs" style={{ ['--i' as string]: idx }}>
        <i className="ind" aria-hidden />
        {TABS.map(([id, e]) => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id} onClick={() => { setTab(id); window.scrollTo(0, 0); }}><span key={tab === id ? 'a' : 'b'}>{id === 'me' ? theme.icon : e}</span>{t('tab.' + id)}</button>)}
      </nav>
    </div>
  );
}
