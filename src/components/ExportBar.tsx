import { useEffect, useState, type ReactNode } from 'react';
import { Button, Card, Chips } from './ui';
import { canDownload, exportName, saveFile } from '../lib/download';
import { toISO } from '../lib/format';
import { toast } from '../lib/fx';
import type { Lang } from '../lib/money';
import type { Report } from '../lib/reports';
import { useApp } from '../lib/store';
import { useT } from '../lib/useT';

type Fmt = 'xlsx' | 'pdf';
/** "⬇ Excel" and "⬇ PDF": build exactly what the screen shows, in the app language, then save it. The heavy libraries load only on tap. */
export function ExportButtons({ what, build }: { what: 'Transactions' | 'Portfolio'; build: (l: Lang) => Report }) {
  const { t, lang } = useT(), { profile } = useApp(), [busy, setBusy] = useState<Fmt | ''>(''), [can, setCan] = useState(false);
  useEffect(() => { let on = true; void canDownload().then((c) => on && setCan(c)); return () => { on = false; }; }, []);
  if (!can) return null; // inside Claude without the downloads capability
  const run = async (fmt: Fmt) => {
    setBusy(fmt);
    try {
      const name = exportName(profile.name, what, toISO(new Date()), fmt);
      const data = fmt === 'xlsx'
        ? await import('../lib/exportXlsx').then((m) => new Blob([m.buildXlsx(build(lang)) as BlobPart], { type: m.XLSX_MIME }))
        : await import('../lib/exportPdf').then(async (m) => new Blob([(await m.makePdf(build, lang)) as BlobPart], { type: m.PDF_MIME }));
      if (await saveFile(name, data)) toast(t('ex.saved', { f: name }));
    } catch { toast(t('ex.fail')); } finally { setBusy(''); }
  };
  return (
    <div className="row" role="group" aria-label="Export">
      {(['xlsx', 'pdf'] as Fmt[]).map((f) => <Button key={f} kind="ghost" disabled={!!busy} aria-busy={busy === f} onClick={() => void run(f)}>{busy === f ? '⏳' : t('ex.' + f)}</Button>)}
    </div>
  );
}

/** The List | Table (or Cards | Table) switch with the export buttons next to it. `children` = extra buttons. */
export function ViewBar<V extends string>({ view, onView, options, what, build, children }: { view: V; onView: (v: V) => void; options: { v: V; label: string }[]; what: 'Transactions' | 'Portfolio'; build: (l: Lang) => Report; children?: ReactNode }) {
  return (
    <Card>
      <div className="row between"><Chips value={view} onChange={onView} options={options} /><ExportButtons what={what} build={build} /></div>
      {children}
    </Card>
  );
}
