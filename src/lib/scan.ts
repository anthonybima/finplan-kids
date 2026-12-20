import { detectStatement, parseStatement, type StRow } from './estatement';
import { convert, guessMapping, sheetFromText, type Sheet } from './importer';
import type { CatId, JarId, Txn } from './types';

/** Keyword rules → category (first match wins). Lower-case, matched inside the description. */
const RULES: [CatId, RegExp][] = [
  ['games', /steam|roblox|playstore|google play|app ?store|mobile legends|free ?fire|garena|nintendo|playstation|\bpsn\b|topup game|voucher game|unipin|codashop/],
  ['books', /gramedia|periplus|book|buku|toko buku|scoop|gramedia digital/],
  ['transport', /gojek|gojek ride|goride|grab|bluebird|transjakarta|\btj\b|krl|mrt|lrt|commuter|kai|ojek|angkot|parkir|tol |e-?toll|flazz/],
  ['snacks', /indomaret|alfamart|alfa ?midi|kopi|coffee|starbucks|janji jiwa|kfc|mcd|mcdonald|burger|pizza|bakery|roti|jajan|snack|warung|restoran|resto|cafe|boba|chatime|kulina|gofood|grabfood|shopeefood|es krim|ice cream|chicken/],
  ['toys', /toys|mainan|lego|miniso|mr\.? ?diy|hobby|kidz|timezone|funworld/],
  ['gifts', /gift|kado|hadiah|donasi|donation|kitabisa|zakat|infaq|sedekah/],
  ['chores', /chores|bantu|membantu|upah|helping/],
  ['allowance', /uang saku|allowance|jajan dari|pocket money|transfer dari (ayah|ibu|papa|mama)|kiriman/],
];
const JAR_OF: Record<CatId, JarId> = { snacks: 'spend', toys: 'spend', games: 'spend', books: 'spend', transport: 'spend', gifts: 'share', allowance: 'spend', chores: 'spend', other: 'spend', invest: 'invest' };

/** Guess jar + category from a description. Money in: Chores / Allowance. */
export function guess(description: string, dir: 'in' | 'out'): { jar: JarId; cat: CatId } {
  const d = description.toLowerCase();
  const hit = RULES.find(([c, re]) => re.test(d) && (dir === 'out' ? c !== 'allowance' && c !== 'chores' : c === 'allowance' || c === 'chores'))?.[0];
  const cat: CatId = hit ?? (dir === 'in' ? 'allowance' : 'other');
  return { jar: JAR_OF[cat], cat };
}

export interface Draft { id: string; date: string; description: string; amount: number; type: 'in' | 'out'; jar: JarId; cat: CatId; keep: boolean; dup: boolean }

export const txnKey = (t: { date: string; type: string; amount: number; note?: string; description?: string }) => `${t.date}|${t.type}|${Math.round(t.amount)}|${(t.note ?? t.description ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 30)}`;

/** Statement rows → review drafts: guessed jar/category; rows already saved (or repeated in the file) are marked duplicate and unticked. */
export function toDrafts(rows: StRow[], existing: Txn[], newId: () => string): Draft[] {
  const seen = new Set(existing.map(txnKey));
  return rows.map((r) => {
    const type = r.direction, key = txnKey({ date: r.date, type, amount: r.amount, description: r.description });
    const dup = seen.has(key); seen.add(key);
    return { id: newId(), date: r.date, description: r.description, amount: r.amount, type, ...guess(r.description, type), keep: !dup, dup };
  });
}
export const draftToTxn = (d: Draft): Txn => ({ id: d.id, date: d.date, amount: d.amount, type: d.type, jar: d.jar, cat: d.cat, note: d.description });

/** Rows from a table (CSV / XLSX / pasted). */
export function rowsFromSheet(sheet: Sheet): StRow[] {
  if (!sheet.headers.length) return [];
  return convert(sheet, guessMapping(sheet.headers)).rows;
}
/** Rows from the text lines of a PDF or pasted text: a CSV-like table with date + amount headers first, else the bank-statement parser. */
export function rowsFromLines(lines: string[]): StRow[] {
  const sheet = sheetFromText(lines.join('\n'));
  const tabular = sheet.headers.length >= 3 && sheet.headers.some((h) => /tanggal|tgl|date/i.test(h)) && sheet.headers.some((h) => /amount|jumlah|nominal|debit|debet|kredit|credit|mutasi/i.test(h));
  const fromSheet = tabular ? rowsFromSheet(sheet) : [];
  return fromSheet.length ? fromSheet : parseStatement(lines, detectStatement(lines));
}
export const rowsFromText = (text: string) => rowsFromLines(text.split(/\r?\n/));

/** Rows from Claude's JSON reply. */
export function rowsFromAI(raw: any): StRow[] {
  return (Array.isArray(raw?.rows) ? raw.rows : []).map((r: any) => ({
    date: String(r?.date || '').slice(0, 10), description: String(r?.description || '').trim(), amount: Math.abs(Number(r?.amount) || 0), direction: r?.direction === 'in' ? 'in' : 'out',
  })).filter((r: StRow) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.amount > 0);
}
