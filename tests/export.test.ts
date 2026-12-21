import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { unzipSync, strFromU8 } from 'fflate';
import { cleanPart, exportName, safeFilename } from '../src/lib/download';
import { buildXlsx } from '../src/lib/exportXlsx';
import { makePdf, needsCjk } from '../src/lib/exportPdf';
import { pfReport, txnReport } from '../src/lib/reports';
import { pfView } from '../src/lib/pfTable';
import { ALL } from '../src/lib/portfolio';
import { DEFAULT_SORT, NO_FILTER, balances, sortRows, totalsOf, txnView, type Labels } from '../src/lib/txns';
import { newKid } from '../src/lib/kid';
import type { Kid, Txn } from '../src/lib/types';

const tx = (id: string, date: string, amount: number, type: 'in' | 'out', jar: Txn['jar'], cat: Txn['cat'], note = ''): Txn => ({ id, date, amount, type, jar, cat, note });
const L: Labels = { cat: (c) => c, jar: (j) => j, pf: () => 'PF' };
const kid = (): Kid => {
  const k = newKid(); k.allowance = 0; // allowance rows have their own test
  k.txns = [tx('1', '2026-11-05', 20000, 'out', 'spend', 'snacks', 'Bakso'), tx('2', '2026-12-01', 100000, 'in', 'spend', 'allowance'), tx('3', '2026-12-09', 15000, 'out', 'spend', 'toys', 'Lego'), tx('4', '2026-12-20', 30000, 'in', 'spend', 'chores', 'Washed car')];
  k.portfolios[0].holdings = [{ id: 'h1', name: 'Savings', kind: 'cash', invested: 100000, value: 110000, updated: '2026-12-10', note: '' }, { id: 'h2', name: 'Index fund', kind: 'stocks', invested: 50000, value: 40000, updated: '2026-12-11', note: '' }];
  return k;
};
const NOW = new Date(2026, 11, 21, 10, 30);

test('filenames: only letters, digits, space . _ -', () => {
  assert.equal(cleanPart('Ana/Budi: <x>'), 'AnaBudi x');
  assert.equal(cleanPart('  '), 'Kid'); assert.equal(cleanPart('小明 Li'), '小明 Li');
  assert.equal(exportName('Ana Maria*', 'Transactions', '2026-12-21', 'xlsx'), 'FinPlanKids_Ana Maria_Transactions_2026-12-21.xlsx');
  assert.equal(safeFilename('../../etc/passwd.json'), 'etcpasswd.json'); assert.equal(safeFilename('finplan-kids-2026-12-21.json'), 'finplan-kids-2026-12-21.json');
  assert.match(exportName('a?b', 'Portfolio', '2026-12-21', 'pdf'), /^[\p{L}\p{N} ._-]+$/u);
});
test('table rows: running balance over the whole history, totals follow the filters', () => {
  const k = kid(), b = balances(k.txns);
  assert.deepEqual(['1', '2', '3', '4'].map((i) => b.get(i)), [-20000, 80000, 65000, 95000]);
  const v = txnView(k, { ...NO_FILTER, month: '2026-12' }, DEFAULT_SORT, L);
  assert.deepEqual(v.rows.map((r) => r.x.id), ['4', '3', '2']); assert.deepEqual(v.rows.map((r) => r.bal), [95000, 65000, 80000]);
  assert.deepEqual(v.totals, { in: 130000, out: 15000, net: 115000 }); assert.deepEqual(v.list.map((x) => x.id), ['4', '3', '2']);
  assert.deepEqual(totalsOf([]), { in: 0, out: 0, net: 0 });
});
test('sorting: by column, both ways, stable; date asc reverses the list', () => {
  const rows = txnView(kid(), NO_FILTER, DEFAULT_SORT, L).rows, ids = (s: Parameters<typeof sortRows>[1]) => sortRows(rows, s).map((r) => r.x.id).join();
  assert.equal(ids({ key: 'date', dir: 'desc' }), '4,3,2,1'); assert.equal(ids({ key: 'date', dir: 'asc' }), '1,2,3,4');
  assert.equal(ids({ key: 'in', dir: 'desc' }), '2,4,3,1'); assert.equal(ids({ key: 'out', dir: 'asc' }), '4,2,3,1');
  assert.equal(sortRows(rows, { key: 'desc', dir: 'asc' })[0].desc, 'allowance');
});
test('xlsx: sheet names, real numbers, dates, formats, totals, header, freeze', () => {
  const b = buildXlsx(txnReport(kid(), 'Ana', NO_FILTER, DEFAULT_SORT, 'en', NOW));
  const wb = XLSX.read(b, { type: 'array', cellNF: true });
  assert.deepEqual(wb.SheetNames, ['Transactions', 'Monthly summary']);
  const ws = wb.Sheets.Transactions;
  assert.equal(ws.A1.v, 'Date'); assert.equal(ws.A2.t, 'n'); assert.equal(ws.A2.w, '20 Dec 2026');
  assert.equal(ws.F2.t, 'n'); assert.equal(ws.F2.v, 30000);
  const rows = XLSX.utils.sheet_to_json<any>(ws, { header: 1, raw: true });
  assert.equal(rows.length, 6); assert.equal(typeof rows[1][7], 'number'); assert.equal(rows[1][7], 95000);
  assert.deepEqual(rows[5].slice(0, 1).concat(rows[5].slice(5)), ['Total', 130000, 35000, 95000]);
  assert.equal(ws.F2.z, '#,##0'); assert.ok(ws['!autofilter']); 
  const m = XLSX.utils.sheet_to_json<any>(wb.Sheets['Monthly summary'], { header: 1, raw: true });
  assert.deepEqual(m.slice(1).map((r: any[]) => r.slice(1)), [[130000, 15000, 115000], [0, 20000, -20000], [130000, 35000, 95000]]);
  const z = unzipSync(b), sheet1 = strFromU8(z['xl/worksheets/sheet1.xml']);
  assert.match(sheet1, /<cols>(<col [^>]*>){8}<\/cols>/); assert.match(sheet1, /<pane ySplit="1"[^>]*state="frozen"/); assert.match(strFromU8(z['xl/styles.xml']), /<b\/>/); assert.match(sheet1, /<row r="1">\s*<c s="\d+"/);
});
test('xlsx: Indonesian sheet names, portfolio workbook (holdings, portfolios, jars; percents as fractions)', () => {
  const k = kid(), idWb = XLSX.read(buildXlsx(txnReport(k, 'Ana', NO_FILTER, DEFAULT_SORT, 'id', NOW)), { type: 'array' });
  assert.deepEqual(idWb.SheetNames, ['Transaksi', 'Ringkasan bulanan']);
  const wb = XLSX.read(buildXlsx(pfReport(k, 'Ana', ALL, 'en', NOW)), { type: 'array', cellNF: true });
  assert.deepEqual(wb.SheetNames, ['Holdings', 'Portfolios', 'Jars']);
  const h = XLSX.utils.sheet_to_json<any>(wb.Sheets.Holdings, { header: 1, raw: true });
  assert.equal(h[1][3], 100000); assert.equal(h[1][4], 110000); assert.equal(h[1][5], 10000); assert.ok(Math.abs(h[1][6] - 0.1) < 1e-9); assert.equal(wb.Sheets.Holdings.G2.z, '0.0%');
  assert.equal(h[3][0], 'Total'); assert.equal(h[3][4], 150000); assert.equal(h[3][5], 0 + 10000 - 10000);
  assert.ok(XLSX.utils.sheet_to_json<any>(wb.Sheets.Jars, { header: 1 }).length >= 3);
});
test('portfolio view: weights sum to 100% with jars; one portfolio vs all', () => {
  const k = kid(), v = pfView(k, ALL, '2026-12-21', { kind: (x) => x, jar: (j) => j });
  assert.equal(v.rows.length, 2); assert.ok(Math.abs(v.rows.reduce((a, r) => a + r.weight, 0) + v.jars.reduce((a, j) => a + j.weight, 0) - 1) < 1e-9);
  assert.equal(v.totals.value, 150000); assert.equal(v.grand, 150000 + v.jarsTotal);
});
test('pdf: a real, non-empty A4 PDF; Chinese falls back to English without the font', async () => {
  const k = kid(), tb = await makePdf((l) => txnReport(k, 'Ana', NO_FILTER, DEFAULT_SORT, l, NOW), 'en');
  assert.ok(tb instanceof Uint8Array && tb.length > 1500); assert.equal(Buffer.from(tb.subarray(0, 5)).toString(), '%PDF-');
  const pf = await makePdf((l) => pfReport(k, 'Ana', ALL, l, NOW), 'id');
  assert.equal(Buffer.from(pf.subarray(0, 4)).toString(), '%PDF');
  const zhNoFont = await makePdf((l) => txnReport(k, 'Ana', NO_FILTER, DEFAULT_SORT, l, NOW), 'zh', async () => null);
  assert.equal(Buffer.from(zhNoFont.subarray(0, 4)).toString(), '%PDF');
  const rep = txnReport({ ...k, txns: [tx('9', '2026-12-01', 5, 'in', 'spend', 'other', '小明的钱')] }, 'Ana', NO_FILTER, DEFAULT_SORT, 'en', NOW);
  assert.equal(needsCjk(rep), true); assert.equal(needsCjk(txnReport(k, 'Ana', NO_FILTER, DEFAULT_SORT, 'en', NOW)), false);
});
test('pdf: Chinese with the subset font embeds it and stays small', async () => {
  const { readFileSync } = await import('node:fs'), font = new Uint8Array(readFileSync('public/fonts/NotoSansSC-subset.ttf'));
  assert.ok(font.length < 4e6);
  const k = kid(), out = await makePdf((l) => txnReport(k, '小明', NO_FILTER, DEFAULT_SORT, l, NOW), 'zh', async () => font);
  assert.equal(Buffer.from(out.subarray(0, 4)).toString(), '%PDF'); assert.ok(out.length > 20000);
});

test('allowance rows make the running balance add up', async () => {
  const { txnView, NO_FILTER, DEFAULT_SORT, allowanceRows } = await import('../src/lib/txns');
  const kid = { allowance: 100000, txns: [
    { id: 'a', date: '2026-11-20', amount: 12500, type: 'out' as const, jar: 'spend' as const, cat: 'snacks' as const, note: '' },
    { id: 'b', date: '2026-12-02', amount: 10000, type: 'out' as const, jar: 'invest' as const, cat: 'invest' as const, note: '' },
  ] };
  assert.deepEqual(allowanceRows(kid, '2026-12').map((x) => x.id), ['allow:2026-11', 'allow:2026-12']);
  const L = { cat: (c: string) => c, jar: (j: string) => j, pf: () => '', allow: 'Monthly allowance', split: 'Split' };
  const v = txnView(kid, NO_FILTER, DEFAULT_SORT, L as any, '2026-12');
  assert.equal(v.rows[0].bal, 177500); // 2×100.000 − 12.500 − 10.000
  assert.equal(v.totals.in, 200000);
  assert.equal(v.rows.find((r) => r.x.virtual)!.desc, 'Monthly allowance');
  assert.equal(txnView(kid, { ...NO_FILTER, jar: 'spend' }, DEFAULT_SORT, L as any, '2026-12').rows.length, 1); // jar filter hides the split rows
  assert.equal(allowanceRows({ ...kid, allowance: 0 }, '2026-12').length, 0);
});
