import { createRoot } from 'react-dom/client';
import App from './App';
import { installTapFx } from './lib/fx';
import './styles.css';

installTapFx();

createRoot(document.getElementById('root')!).render(<App />);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
