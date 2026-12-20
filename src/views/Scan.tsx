import { useRef, useState } from 'react';
import { fx } from '../lib/fx';
import { Mascot } from '../components/Mascot';
import { Button, Card, Chips, H } from '../components/ui';
import { readWithClaude, canUseClaude } from '../lib/claude';
import { flatPages } from '../lib/estatement';
import { readFile } from '../lib/importer';
import { draftToTxn, rowsFromLines, rowsFromSheet, rowsFromText, toDrafts, type Draft } from '../lib/scan';
import { actions, uid, useApp } from '../lib/store';
import { useT } from '../lib/useT';
import { CATS, JARS, JAR_EMOJI, type CatId, type JarId } from '../lib/types';
import type { StRow } from '../lib/estatement';

type Mode = 'file' | 'paste' | 'photo';

export default function Scan() {
  const { kid, g, isParent } = useApp(), { t, money, lang } = useT();
  const [mode, setMode] = useState<Mode>('file'), [text, setText] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [saved, setSaved] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null), [info, setInfo] = useState(''), file = useRef<HTMLInputElement>(null);
  const fail = (e: any) => setMsg(e?.message === 'nokey' ? t('scan.needKey') : e?.message === 'badkey' ? t('scan.badKey') : e?.kind === 'need' || e?.kind === 'wrong' ? t('scan.pdfPass') : t('scan.err', { e: e?.message || e }));
  const finish = (rows: StRow[], skipped = 0) => {
    const d = toDrafts(rows, kid.txns, uid);
    setDrafts(d); setSaved(''); setInfo(d.length ? t('scan.found', { n: d.length, d: d.filter((x) => x.dup).length, s: skipped }) : t('scan.none'));
  };
  const run = async (fn: () => Promise<StRow[]>) => { setBusy(true); setMsg(''); try { finish(await fn()); } catch (e) { fail(e); } finally { setBusy(false); } };
  const onFiles = (files: File[]) => run(async () => {
    if (!files.length) return [];
    if (mode === 'photo') return readWithClaude(g.apiKey, files, lang);
    const f = files[0];
    if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
      const { pdfText } = await import('../lib/pdfText'); // pdf.js loads only when needed
      return rowsFromLines(flatPages((await pdfText(f)).pages));
    }
    return rowsFromSheet(await readFile(f));
  });
  const upd = (id: string, p: Partial<Draft>) => setDrafts((d) => d && d.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const keep = drafts?.filter((d) => d.keep) ?? [];
  const save = () => { actions.setKid((k) => ({ ...k, txns: [...keep.map(draftToTxn), ...k.txns] })); setSaved(t('scan.saved', { n: keep.length })); fx('celebrate'); setDrafts(null); setInfo(''); };
  return (
    <div className="stack">
      <Card>
        <div className="row"><Mascot mood={busy ? 'thinking' : saved ? 'celebrate' : 'happy'} size={80} /><div><H>{t('scan.title')}</H><p className="muted">{t('scan.intro')}</p></div></div>
        <Chips value={mode} onChange={(m) => { setMode(m); setMsg(''); }} options={[{ v: 'file', label: `📄 ${t('scan.file')}` }, { v: 'paste', label: `📋 ${t('scan.paste')}` }, { v: 'photo', label: `📷 ${t('scan.photo')}` }]} />
        {mode === 'paste' ? (
          <>
            <textarea rows={6} value={text} placeholder={t('scan.pasteHint')} onChange={(e) => setText(e.target.value)} />
            <Button big disabled={busy || !text.trim()} onClick={() => run(async () => rowsFromText(text))}>{busy ? t('scan.reading') : t('scan.read')}</Button>
          </>
        ) : (
          <>
            {mode === 'photo' && <p className="muted">🔒 {t('scan.photoNote')}{!canUseClaude(g.apiKey) && <><br /><b>{t('scan.needKey')}</b></>}{!isParent && ` ${t('common.parentOnly')}`}</p>}
            <input ref={file} type="file" hidden multiple={mode === 'photo'} accept={mode === 'photo' ? 'image/*,application/pdf' : '.csv,.xlsx,.xls,.pdf,.txt'} onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; void onFiles(f); }} />
            <Button big disabled={busy || (mode === 'photo' && !canUseClaude(g.apiKey))} onClick={() => file.current?.click()}>{busy ? t('scan.reading') : `📂 ${t('scan.pickFile')}`}</Button>
          </>
        )}
        {msg && <p className="err">{msg}</p>}
        {saved && <p className="good">🎉 {saved}</p>}
      </Card>
      {drafts && (
        <Card>
          <H>{info}</H>
          {drafts.map((d) => (
            <div key={d.id} className={`draft ${d.keep ? '' : 'off'}`}>
              <input type="checkbox" checked={d.keep} aria-label={t('scan.keep')} onChange={(e) => upd(d.id, { keep: e.target.checked })} />
              <div className="grow"><b>{d.description || '—'}</b><small>{d.date}{d.dup ? ` · ${t('scan.dup')}` : ''}</small>
                <div className="row sel">
                  <select value={d.cat} onChange={(e) => upd(d.id, { cat: e.target.value as CatId })}>{(Object.keys(CATS) as CatId[]).filter((c) => c !== 'invest').map((c) => <option key={c} value={c}>{CATS[c]} {t('cat.' + c)}</option>)}</select>
                  {d.type === 'out' && <select value={d.jar} onChange={(e) => upd(d.id, { jar: e.target.value as JarId })}>{JARS.map((j) => <option key={j} value={j}>{JAR_EMOJI[j]} {t('jar.' + j)}</option>)}</select>}
                </div>
              </div>
              <span className={d.type === 'in' ? 'good' : ''}>{d.type === 'in' ? '+' : '−'}{money(d.amount, true)}</span>
            </div>
          ))}
          {drafts.length > 0 && <Button big disabled={!keep.length} onClick={save}>{t('scan.saveN', { n: keep.length })}</Button>}
        </Card>
      )}
    </div>
  );
}
