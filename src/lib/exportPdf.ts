/** PDF export (jsPDF + autotable). Always imported lazily, only when someone taps "⬇ PDF". */
import { fmtMonth, fmtPct, fmtShort } from './format';
import { formatMoney, type Lang } from './money';
import type { Cell, Col, Report } from './reports';

const NAVY: [number, number, number] = [30, 42, 90], GREEN: [number, number, number] = [22, 128, 61], RED: [number, number, number] = [200, 40, 40];
const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
/** Characters the built-in PDF fonts can draw (Latin-1 + a few punctuation marks). */
const LATIN = /^[\x20-\x7E\xA0-\xFF\u2013\u2014\u2018-\u201D\u2022\u2026\u20AC\s]*$/;
const noEmoji = (s: string) => s.replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim();

const strings = (r: Report) => [r.title, r.kid, ...r.meta, ...r.tables.flatMap((t) => [t.heading ?? '', ...t.cols.map((c) => c.label), ...[...t.rows, ...(t.totals ? [t.totals] : [])].flat().filter((v): v is string => typeof v === 'string')])];
/** True when some text cannot be drawn with the built-in fonts (Chinese names, notes …). */
export const needsCjk = (r: Report) => strings(r).some((s) => !LATIN.test(noEmoji(s)));

/** The CJK subset font, or null when it cannot be fetched (artifact, offline). */
export async function fetchCjkFont(): Promise<Uint8Array | null> {
  try {
    const r = await fetch(`${(import.meta as any).env?.BASE_URL ?? './'}fonts/NotoSansSC-subset.ttf`);
    if (!r.ok) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    return b.length > 10000 && b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0 ? b : null; // a TrueType header, not an HTML fallback page
  } catch { return null; }
}
const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

const rp = (n: number, lang: Lang) => (n < 0 ? '-' : '') + formatMoney(Math.abs(n), lang).replace(/\u00a0/g, ' ');
function show(v: Cell, c: Col, lang: Lang, clean: (s: string) => string): string {
  if (v === null || v === '') return '';
  if (c.kind === 'money') return rp(Number(v), lang);
  if (c.kind === 'pct') return fmtPct(Number(v), lang);
  if (c.kind === 'date') return clean(fmtShort(String(v), lang));
  if (c.kind === 'month') return clean(fmtMonth(String(v), lang));
  return clean(String(v));
}
const tone = (v: Cell, c: Col): [number, number, number] | undefined => (c.tone === 'good' ? GREEN : c.tone === 'bad' ? RED : c.tone === 'sign' && typeof v === 'number' ? (v > 0 ? GREEN : v < 0 ? RED : undefined) : undefined);

/** Build the PDF. `build(lang)` makes the report in a language; Chinese needs the CJK font, without it the English report is used. */
export async function makePdf(build: (l: Lang) => Report, lang: Lang, loadFont: () => Promise<Uint8Array | null> = fetchCjkFont): Promise<Uint8Array> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  let rep = build(lang), font: Uint8Array | null = null;
  if (lang === 'zh' || needsCjk(rep)) font = await loadFont();
  if (lang === 'zh' && !font) rep = build('en');
  const L = rep.lang, fam = font ? 'NotoSansSC' : 'helvetica';
  const clean = (s: string) => { const x = noEmoji(s); return font ? x : x.replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018-\u201D\u2022\u2026\u20AC]/g, '?'); };

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  if (font) { doc.addFileToVFS('NotoSansSC.ttf', b64(font)); doc.addFont('NotoSansSC.ttf', 'NotoSansSC', 'normal'); doc.addFont('NotoSansSC.ttf', 'NotoSansSC', 'bold'); }
  doc.setProperties({ title: clean(rep.title), author: 'FinPlan Kids' });
  doc.setFont(fam, 'bold'); doc.setFontSize(16); doc.setTextColor(...NAVY); doc.text(clean(rep.title), M, M + 5);
  doc.setFont(fam, 'normal'); doc.setFontSize(9); doc.setTextColor(60, 60, 60);
  let y = M + 11;
  for (const line of [`${clean(rep.kid)} | ${clean(rep.generated)}`, ...rep.meta.map(clean)]) for (const part of doc.splitTextToSize(line, W - 2 * M) as string[]) { doc.text(part, M, y); y += 4.6; }
  y += 2;

  for (const tb of rep.tables.filter((x) => x.pdf)) {
    if (tb.heading) { if (y > H - 40) { doc.addPage(); y = M + 4; } doc.setFont(fam, 'bold'); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(clean(tb.heading), M, y + 3); y += 6; }
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: M, bottom: 14 }, theme: 'striped', showHead: 'everyPage', showFoot: 'lastPage',
      head: [tb.cols.map((c) => clean(c.label))],
      body: tb.rows.map((r) => r.map((v, i) => show(v, tb.cols[i], L, clean))),
      foot: tb.totals ? [tb.totals.map((v, i) => show(v, tb.cols[i], L, clean))] : undefined,
      styles: { font: fam, fontSize: 8, cellPadding: 1.6, textColor: [30, 30, 30], overflow: 'linebreak' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [225, 231, 245], textColor: NAVY, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [243, 246, 251] },
      columnStyles: Object.fromEntries(tb.cols.map((c, i) => [i, { halign: c.kind === 'money' || c.kind === 'pct' ? 'right' : 'left', ...(c.kind === 'date' || c.kind === 'month' ? { cellWidth: 24 } : {}) }])),
      didParseCell: (d) => {
        const k = tb.cols[d.column.index].kind;
        if (d.section !== 'body' && (k === 'money' || k === 'pct')) d.cell.styles.halign = 'right';
        if (d.section === 'head') return;
        const src = d.section === 'foot' ? tb.totals?.[d.column.index] ?? null : tb.rows[d.row.index]?.[d.column.index] ?? null, c = tone(src, tb.cols[d.column.index]);
        if (c) d.cell.styles.textColor = c;
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 8;
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont(fam, 'normal'); doc.setFontSize(8); doc.setTextColor(110, 110, 110); doc.text(`${i} / ${n}`, W - M, H - 7, { align: 'right' }); doc.text('FinPlan Kids', M, H - 7); }
  return new Uint8Array(doc.output('arraybuffer'));
}
export const PDF_MIME = 'application/pdf';
