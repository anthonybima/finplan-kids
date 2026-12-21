import * as XLSX from 'xlsx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Cell, Col, Report, RTable } from './reports';

/** Excel number formats. */
export const FMT = { money: '#,##0', pct: '0.0%', date: 'dd mmm yyyy', month: 'mmm yyyy' } as const;
/** Real Excel date serial for YYYY-MM-DD (or YYYY-MM): a number, so no time-zone shift. */
export const serial = (iso: string): number | null => { const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(iso); return m ? Date.UTC(+m[1], +m[2] - 1, m[3] ? +m[3] : 1) / 864e5 + 25569 : null; };

function cell(v: Cell, c: Col): XLSX.CellObject | null {
  if (v === null || v === '') return null;
  if (c.kind === 'text' || typeof v === 'string' && c.kind !== 'date' && c.kind !== 'month') return { t: 's', v: String(v) };
  if (c.kind === 'date' || c.kind === 'month') { const n = typeof v === 'string' ? serial(v) : v; return n === null ? { t: 's', v: String(v) } : { t: 'n', v: n, z: FMT[c.kind] }; }
  return { t: 'n', v: Number(v), z: FMT[c.kind] };
}
/** Excel forbids \ / ? * [ ] : in sheet names and caps them at 31 characters. */
const sheetName = (s: string, used: Set<string>) => { let n = s.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet', i = 2; while (used.has(n.toLowerCase())) n = `${n.slice(0, 28)} ${i++}`; used.add(n.toLowerCase()); return n; };

function sheet(tb: RTable): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {}, all = [tb.cols.map((c) => c.label), ...tb.rows, ...(tb.totals ? [tb.totals] : [])];
  all.forEach((row, r) => row.forEach((v, c) => {
    const o = r === 0 ? { t: 's', v: String(v) } as XLSX.CellObject : cell(v, tb.cols[c]);
    if (o) ws[XLSX.utils.encode_cell({ r, c })] = o;
  }));
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, all.length - 1), c: tb.cols.length - 1 } });
  ws['!cols'] = tb.cols.map((c) => ({ wch: Math.max(c.w, c.label.length + 2) }));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, tb.rows.length), c: tb.cols.length - 1 } }) };
  return ws;
}

/** The community SheetJS cannot write styles or panes, so the finished .xlsx gets two small XML patches: a bold header row and a frozen header. */
function polish(bytes: Uint8Array): Uint8Array {
  const z = unzipSync(bytes), count = (xml: string, tag: string) => +(new RegExp(`<${tag} count="(\\d+)"`).exec(xml)?.[1] ?? 0);
  let st = strFromU8(z['xl/styles.xml']);
  const fonts = count(st, 'fonts'), xfs = count(st, 'cellXfs');
  st = st.replace(/<fonts count="\d+">/, `<fonts count="${fonts + 1}">`).replace('</fonts>', '<font><b/><sz val="12"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts>')
    .replace(/<cellXfs count="\d+">/, `<cellXfs count="${xfs + 1}">`).replace('</cellXfs>', `<xf numFmtId="0" fontId="${fonts}" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>`);
  z['xl/styles.xml'] = strToU8(st);
  for (const name of Object.keys(z).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) {
    z[name] = strToU8(strFromU8(z[name])
      .replace(/<sheetView workbookViewId="0"\/>/, '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView>')
      .replace(/<row r="1"[^>]*>[\s\S]*?<\/row>/, (row) => row.replace(/<c r=/g, `<c s="${xfs}" r=`)));
  }
  return zipSync(z);
}

/** The whole workbook as bytes (.xlsx). */
export function buildXlsx(rep: Report): Uint8Array {
  const wb = XLSX.utils.book_new(), used = new Set<string>();
  for (const tb of rep.tables) XLSX.utils.book_append_sheet(wb, sheet(tb), sheetName(tb.sheet, used));
  return polish(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer));
}
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
