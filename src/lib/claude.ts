/** Claude API with the user's own key (browser → api.anthropic.com). Reading statements: Haiku. Penguin chat: Sonnet. */
import { rowsFromAI } from './scan';
import type { StRow } from './estatement';
import type { Lang } from './money';

/** Language name for prompts (zh → Simplified Chinese). */
export const LANG_NAME: Record<Lang, string> = { en: 'English', id: 'Bahasa Indonesia', zh: 'Simplified Chinese (简体中文, zh-CN)' };

export const READ_MODEL = 'claude-haiku-5-5';
export const CHAT_MODEL = 'claude-sonnet-5-5';
const URL = 'https://api.anthropic.com/v1/messages';

/** Inside a Claude artifact: Claude answers on the viewer's own account (no API key). */
type Host = { use(name: string): Promise<any> };
const host = (): Host | undefined => (globalThis as any).claude;
export const inClaude = () => typeof host()?.use === 'function';
const memo: Record<string, Promise<any>> = {};
export const hostCap = (name: string): Promise<any> => (memo[name] ??= inClaude() ? host()!.use(name).catch(() => null) : Promise.resolve(null));
/** True when Claude features can run: own key, or running inside Claude. */
export const canUseClaude = (apiKey?: string) => !!apiKey || inClaude();
async function viaHost(input: string | { role: 'user' | 'assistant'; content: string }[], opts: object): Promise<string> {
  const sample = await hostCap('sample');
  if (!sample) throw new Error('nokey');
  return (await sample(input, { cache: false, ...opts })).text as string;
}

async function post(apiKey: string | undefined, body: object, timeoutMs: number): Promise<string> {
  if (!apiKey) throw new Error('nokey');
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(URL, {
      method: 'POST', signal: ac.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify(body),
    });
    let j: any; try { j = await r.json(); } catch { throw new Error(`Claude API: HTTP ${r.status}`); }
    if (r.status >= 400) throw new Error(r.status === 401 ? 'badkey' : `Claude API: ${j?.error?.message || r.status}`);
    return (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
  } finally { clearTimeout(timer); }
}

export function extractJSON(text: string): any {
  const t = text.trim();
  try { return JSON.parse(t); } catch { /* fall through */ }
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (fence) { try { return JSON.parse(fence[1]); } catch { /* */ } }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('Could not read the reply');
}

/** Draw an image into a JPEG, long side ≤ max (also drops EXIF / GPS). */
async function toJpeg(f: Blob, max = 1800): Promise<Blob> {
  const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read image'))), 'image/jpeg', 0.88));
}
async function b64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function fileToBlock(f: File) {
  if (f.type === 'application/pdf') {
    if (f.size > 20e6) throw new Error(`${f.name} > 20 MB`);
    return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await b64(f) } };
  }
  if (!/^image\//.test(f.type)) throw new Error(`${f.name}: use PNG, JPG, WebP or PDF`);
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await b64(await toJpeg(f)) } };
}

export const READ_PROMPT = (lang: Lang) => `Read this bank / e-wallet statement (photo, screenshot or PDF) and list the transactions.
Reply with ONLY JSON: {"rows":[{"date":"YYYY-MM-DD","description":string,"amount":number,"direction":"in|out"}]}
amount is positive, a plain number (1.234.567 = 1234567; "250rb" = 250000). direction "in" = money received (credit / CR / masuk), "out" = money spent (debit / DB / keluar). Skip balances, totals and headers. Dates DD/MM unless stated; use the statement period for missing years. Do not invent rows. Keep descriptions short; if you rewrite one, write it in ${LANG_NAME[lang]}.`;

export async function readWithClaude(apiKey: string | undefined, files: File[], lang: Lang = 'en'): Promise<StRow[]> {
  if (files.length > 6) throw new Error('Up to 6 files');
  if (!apiKey && inClaude()) {
    if (files.some((f) => !/^image\//.test(f.type))) throw new Error('Inside Claude, use photos or screenshots (PDF: use the File option)');
    const images = await Promise.all(files.map((f) => toJpeg(f)));
    return rowsFromAI(extractJSON(await viaHost(READ_PROMPT(lang), { images, modelTier: 'default' })));
  }
  const blocks = await Promise.all(files.map(fileToBlock));
  const text = await post(apiKey, { model: READ_MODEL, max_tokens: 8000, messages: [{ role: 'user', content: [...blocks, { type: 'text', text: READ_PROMPT(lang) }] }] }, 120000);
  return rowsFromAI(extractJSON(text));
}

export const PENGUIN_SYSTEM = (context: string, lang: Lang, coach = 'Pip, a friendly penguin money coach') => `You are ${coach} for kids aged 8-14. Always reply in ${LANG_NAME[lang]}, in short, simple, cheerful sentences (max 120 words), with an emoji or two.
Use the kid's own numbers from the app when relevant. Teach ideas (saving, budgeting, cash vs bonds vs stocks, inflation, interest). NEVER name specific stocks, funds, coins, apps or brokers, never promise returns, and never tell the kid to buy or sell anything. This is education, not financial advice. Encourage asking a parent or grown-up before any real investing. If asked something unrelated or unsafe, gently steer back to money learning.
App numbers:
${context}`;

/** Host sampling has no system field: drop leading assistant turns, put the system text in the first user turn. */
const withSystem = (system: string, ms: { role: 'user' | 'assistant'; content: string }[]) => {
  const rest = ms.slice(ms.findIndex((m) => m.role === 'user'));
  return rest.map((m, i) => (i ? m : { ...m, content: `${system}\n\n---\n${m.content}` }));
};
export const askPenguin = (apiKey: string | undefined, system: string, messages: { role: 'user' | 'assistant'; content: string }[]) =>
  !apiKey && inClaude()
    ? viaHost(withSystem(system, messages.slice(-12)), { modelTier: 'default' })
    : post(apiKey, { model: CHAT_MODEL, max_tokens: 600, system, messages: messages.slice(-12) }, 60000);
