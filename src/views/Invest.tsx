import { useState } from 'react';
import { Seg } from '../components/ui';
import { useT } from '../lib/useT';
import Advisor from './Advisor';
import Future from './Future';
import Portfolio from './Portfolio';

type Part = 'portfolio' | 'advisor' | 'future';

/** The Invest tab: Portfolio · Advisor · Future. */
export default function Invest() {
  const { t } = useT(), [part, setPart] = useState<Part>('portfolio');
  return (
    <div className="stack">
      <div className="seg-sticky"><Seg value={part} onChange={setPart} options={(['portfolio', 'advisor', 'future'] as Part[]).map((v) => ({ v, label: t('inv.' + v) }))} /></div>
      {part === 'portfolio' ? <Portfolio /> : part === 'advisor' ? <Advisor /> : <Future />}
    </div>
  );
}
