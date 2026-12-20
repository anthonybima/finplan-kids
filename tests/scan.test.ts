import test from 'node:test';
import assert from 'node:assert/strict';
import { guess, rowsFromAI, rowsFromLines, rowsFromText, toDrafts } from '../src/lib/scan';
import { guessMapping, sheetFromText } from '../src/lib/importer';
import { parseAmount, parseDate } from '../src/lib/format';
import { en, id, translate } from '../src/lib/i18n';

test('Indonesian amounts: 15.250.000 · DB/CR · 15,2jt · 250rb', () => {
  assert.equal(parseAmount('15.250.000'), 15250000);
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount('Rp 50.000'), 50000);
  assert.equal(parseAmount('15,2jt'), 15200000);
  assert.equal(parseAmount('250rb'), 250000);
  assert.equal(parseAmount('50,000.00 DB'), -50000);
  assert.equal(parseDate('05/12/2026'), '2026-12-05');
  assert.equal(parseDate('5 Des 2026'), '2026-12-05');
});
test('keyword guesses: jar + category', () => {
  assert.deepEqual(guess('INDOMARET POINT 1234', 'out'), { jar: 'spend', cat: 'snacks' });
  assert.equal(guess('GOJEK RIDE', 'out').cat, 'transport');
  assert.equal(guess('STEAM PURCHASE', 'out').cat, 'games');
  assert.equal(guess('Roblox topup', 'out').cat, 'games');
  assert.equal(guess('Gramedia Pondok Indah', 'out').cat, 'books');
  assert.equal(guess('Donasi kitabisa', 'out').jar, 'share');
  assert.equal(guess('Uang saku dari ayah', 'in').cat, 'allowance');
  assert.equal(guess('whatever', 'out').cat, 'other');
});
test('CSV text with debit/credit columns and Indonesian dates', () => {
  const csv = 'Tanggal,Keterangan,Debit,Kredit\n05/12/2026,ALFAMART 889,25.000,\n06/12/2026,TRSF UANG SAKU,,100.000\n07/12/2026,GOJEK,15.000,\n';
  const rows = rowsFromText(csv);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { date: '2026-12-05', description: 'ALFAMART 889', amount: 25000, direction: 'out' });
  assert.equal(rows[1].direction, 'in'); assert.equal(rows[1].amount, 100000);
  assert.equal(guessMapping(sheetFromText(csv).headers).debit, 2);
});
test('CSV with one amount column and DB/CR type column', () => {
  const rows = rowsFromText('Date;Description;Amount;DB/CR\n2026-12-01;STEAM;150.000;DB\n2026-12-02;Gift;50.000;CR');
  assert.deepEqual(rows.map((r) => [r.amount, r.direction]), [[150000, 'out'], [50000, 'in']]);
});
test('bank statement text lines (PDF-like): DB/CR + running balance', () => {
  const lines = ['BANK CENTRAL ASIA', 'REKENING TAHAPAN', 'PERIODE : DESEMBER 2026', 'NO. REKENING : 1234567890', 'TANGGAL   KETERANGAN   MUTASI   SALDO',
    'SALDO AWAL   1.000.000,00', '05/12 INDOMARET JKT   25.000,00 DB   975.000,00', '06/12 SETORAN UANG SAKU   100.000,00 CR   1.075.000,00', 'SALDO AKHIR 1.075.000,00'];
  const rows = rowsFromLines(lines);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].direction, 'out'); assert.equal(rows[0].amount, 25000); assert.equal(rows[0].date, '2026-12-05');
  assert.equal(rows[1].direction, 'in'); assert.equal(rows[1].amount, 100000);
});
test('drafts: duplicates of saved txns and repeats are unticked', () => {
  const rows = rowsFromAI({ rows: [{ date: '2026-12-05', description: 'Alfamart', amount: 25000, direction: 'out' }, { date: '2026-12-05', description: 'Alfamart', amount: 25000, direction: 'out' }, { date: 'bad', amount: 1 }] });
  assert.equal(rows.length, 2);
  const d = toDrafts(rows, [{ id: 'e', date: '2026-12-05', amount: 25000, type: 'out', jar: 'spend', cat: 'snacks', note: 'ALFAMART' }], () => 'i');
  assert.deepEqual(d.map((x) => [x.dup, x.keep]), [[true, false], [true, false]]);
  const d2 = toDrafts(rows, [], () => 'i');
  assert.deepEqual(d2.map((x) => x.keep), [true, false]);
});
test('i18n: EN and ID have the same keys, params fill in', () => {
  assert.deepEqual(Object.keys(id).sort(), Object.keys(en).sort());
  assert.equal(translate('en', 'home.hi', { name: 'Ana' }), 'Hi Ana!');
  assert.equal(translate('id', 'home.hi', { name: 'Ana' }), 'Hai Ana!');
});
