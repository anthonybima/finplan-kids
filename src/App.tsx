import { useState } from 'react';
import { FxHost, Snow } from './components/Fx';
import { Penguin } from './components/Penguin';
import Advisor from './views/Advisor';
import Home from './views/Home';
import Jars from './views/Jars';
import Me from './views/Me';
import Scan from './views/Scan';
import { useT } from './lib/useT';

const TABS = [['home', '🏠'], ['jars', '🫙'], ['scan', '📷'], ['advisor', '🧠'], ['me', '🐧']] as const;

export default function App() {
  const [tab, setTab] = useState<string>('home'), { t } = useT();
  const idx = Math.max(0, TABS.findIndex(([id]) => id === tab));
  return (
    <div className="app">
      <div className="aurora" aria-hidden />
      <Snow />
      <FxHost />
      <header className="top"><Penguin mood="wave" size={34} tappable={false} /><span>{t('app.name')}</span></header>
      <main key={tab} className="page">{tab === 'jars' ? <Jars /> : tab === 'scan' ? <Scan /> : tab === 'advisor' ? <Advisor /> : tab === 'me' ? <Me /> : <Home go={setTab} />}</main>
      <nav className="tabs" style={{ ['--i' as string]: idx }}>
        <i className="ind" aria-hidden />
        {TABS.map(([id, e]) => <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id} onClick={() => { setTab(id); window.scrollTo(0, 0); }}><span key={tab === id ? 'a' : 'b'}>{e}</span>{t('tab.' + id)}</button>)}
      </nav>
    </div>
  );
}
