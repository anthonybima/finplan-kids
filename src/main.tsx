import { createRoot } from 'react-dom/client';
import Gate from './views/Gate';
import { installTapFx } from './lib/fx';
import { getState } from './lib/store';
import { applyTheme, themeOf } from './lib/themes';
import './styles.css';

installTapFx();
const st = getState();
applyTheme(themeOf(st.g.profiles.find((p) => p.id === st.g.activeId)?.theme).id);

createRoot(document.getElementById('root')!).render(<Gate />);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
