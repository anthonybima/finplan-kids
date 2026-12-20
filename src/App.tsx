import { useState } from 'react';
import { Snow } from './components/Fx';
import Advisor from './views/Advisor';
import Home from './views/Home';
import Jars from './views/Jars';
import Me from './views/Me';
import Scan from './views/Scan';
import { useT } from './lib/useT';

const TABS = [['home', '🏠'], ['jars', '🫙'], ['scan', '📷'], ['advisor', '🧠'], ['me', '🐧']] as const;

export default function App() {
  const [tab, setTab] = useState<string>('home'), { t } = useT();
  return (
    <div className="app">
      <Snow />
      <header className="top"><span>🐧 {t('app.name')}</span></header>
      <main>{tab === 'jars' ? <Jars /> : tab === 'scan' ? <Scan /> : tab === 'advisor' ? <Advisor /> : tab === 'me' ? <Me /> : <Home go={setTab} />}</main>
      <nav className="tabs">{TABS.map(([id, e]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); window.scrollTo(0, 0); }}><span>{e}</span>{t('tab.' + id)}</button>)}</nav>
    </div>
  );
}
