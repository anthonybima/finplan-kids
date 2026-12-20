import { useState } from 'react';
import { Button, Chips, Field, Modal, NumInput } from './ui';
import { actions, uid } from '../lib/store';
import { useT } from '../lib/useT';
import { today } from '../lib/format';
import { guess } from '../lib/scan';
import { CATS, JARS, JAR_EMOJI, type CatId, type JarId } from '../lib/types';

/** Add money in / out. Money out comes from a jar; money in is shared into the jars by the split. */
export function TxnModal({ jar: j0, onClose }: { jar?: JarId; onClose: () => void }) {
  const { t } = useT();
  const [type, setType] = useState<'in' | 'out'>('out'), [amount, setAmount] = useState(0), [jar, setJar] = useState<JarId>(j0 ?? 'spend');
  const [cat, setCat] = useState<CatId>('snacks'), [note, setNote] = useState(''), [date, setDate] = useState(today()), [err, setErr] = useState(false);
  const pickType = (v: 'in' | 'out') => { setType(v); setCat(v === 'in' ? 'allowance' : 'snacks'); };
  const submit = () => {
    if (!(amount > 0)) return setErr(true);
    actions.setKid((k) => ({ ...k, txns: [{ id: uid(), date, amount, type, jar: type === 'in' ? 'spend' : jar, cat, note: note.trim() }, ...k.txns] }));
    onClose();
  };
  const cats = (Object.keys(CATS) as CatId[]).filter((c) => (type === 'in' ? c === 'allowance' || c === 'chores' || c === 'gifts' || c === 'other' : c !== 'allowance' && c !== 'chores'));
  return (
    <Modal title={t('jars.addTxn')} onClose={onClose}>
      <Chips value={type} onChange={pickType} options={[{ v: 'out', label: `💸 ${t('txn.out')}` }, { v: 'in', label: `💰 ${t('txn.in')}` }]} />
      <Field label={t('common.amount')}><NumInput value={amount} onChange={(n) => { setAmount(n); setErr(false); }} placeholder="Rp" autoFocus /></Field>
      {err && <p className="err">{t('txn.bad')}</p>}
      {type === 'out' && <Field label={t('txn.jar')}><Chips value={jar} onChange={setJar} options={JARS.map((x) => ({ v: x, label: `${JAR_EMOJI[x]} ${t('jar.' + x)}` }))} /></Field>}
      <Field label={t('txn.cat')}><Chips value={cat} onChange={setCat} options={cats.map((c) => ({ v: c, label: `${CATS[c]} ${t('cat.' + c)}` }))} /></Field>
      <Field label={t('common.note')}><input value={note} maxLength={60} onChange={(e) => { setNote(e.target.value); if (type === 'out' && cat === 'snacks') { const g = guess(e.target.value, 'out'); if (g.cat !== 'other') { setCat(g.cat); setJar(g.jar); } } }} /></Field>
      <Field label={t('common.date')}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Button big onClick={submit}>{t('common.save')}</Button>
    </Modal>
  );
}
