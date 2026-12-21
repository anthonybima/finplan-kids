import { useSyncExternalStore } from 'react';
import { migrateKid, newKid } from './kid';
import { SEED_MACRO } from './advisor';
import { migrateTheme, themeOf } from './themes';
import { detectLang, formatMoney } from './money';
import { translate } from './i18n';
import { fx, toast } from './fx';
import * as ai from './autoinvest';
import { planMix } from './portfolio';
import { today } from './format';
import { KINDS, type Global, type Kid, type Profile, type Txn } from './types';

const GK = 'fpk:v1:global', KK = (id: string) => `fpk:v1:kid:${id}`;
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const COLORS = ['#5cc8ff', '#ffb454', '#ff8fb1', '#7ddc8c', '#b79cff', '#ffd84d'];

const newProfile = (name: string, i = 0): Profile => ({ id: uid(), name, color: COLORS[i % COLORS.length] });
function fresh(): State {
  const p = newProfile('Friend');
  return { g: { v: 1, lang: detectLang(), activeId: p.id, profiles: [p], macro: { ...SEED_MACRO } }, kids: { [p.id]: newKid() }, parent: false };
}
interface State { g: Global; kids: Record<string, Kid>; parent: boolean }

/** Saved profiles may carry the retired 'basic' theme id. */
const fixG = (g: Global): Global => ({ ...g, profiles: g.profiles.map((p) => ({ ...p, theme: migrateTheme(p.theme) })) });
function load(): State {
  try {
    const g = JSON.parse(localStorage.getItem(GK) || 'null') as Global | null;
    if (g?.v === 1 && g.profiles?.length) {
      const kids: Record<string, Kid> = {};
      for (const p of g.profiles) kids[p.id] = ai.dedupeAllowance(migrateKid(JSON.parse(localStorage.getItem(KK(p.id)) || '{}')));
      if (!g.profiles.some((p) => p.id === g.activeId)) g.activeId = g.profiles[0].id;
      return { g: fixG(g), kids, parent: false };
    }
  } catch { /* fall through to a fresh start */ }
  return fresh();
}

let state: State = load();
const subs = new Set<() => void>();
const save = (prev: State) => {
  try {
    if (prev.g !== state.g) localStorage.setItem(GK, JSON.stringify(state.g));
    for (const id of Object.keys(state.kids)) if (prev.kids[id] !== state.kids[id] || !localStorage.getItem(KK(id))) localStorage.setItem(KK(id), JSON.stringify(state.kids[id]));
    for (const id of Object.keys(prev.kids)) if (!state.kids[id]) localStorage.removeItem(KK(id));
  } catch { /* storage full or blocked: keep working in memory */ }
};
function set(fn: (s: State) => State) { const prev = state; state = fn(prev); save(prev); subs.forEach((f) => f()); }
export const getState = () => state;
export const subscribeStore = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/* ---- account sync helpers (see account.ts): the server copy is the truth, localStorage is a cache */
const OWNER = 'fpk:v1:owner';
export const hasLocalData = () => { try { return !!localStorage.getItem(GK); } catch { return false; } };
export const localOwner = () => { try { return localStorage.getItem(OWNER); } catch { return null; } };
export const setLocalOwner = (email: string | null) => { try { if (email) localStorage.setItem(OWNER, email); else localStorage.removeItem(OWNER); } catch { /* blocked */ } };
/** What goes to the server: everything except the Claude API key (stays on this device). */
export const serialize = () => JSON.stringify({ app: 'finplan-kids', g: { ...state.g, apiKey: undefined }, kids: state.kids });
/** Replace the whole state with a server copy (keeps this device's API key). */
export function applyRemote(text: string) {
  const j = JSON.parse(text);
  if (j?.app !== 'finplan-kids' || !j.g?.profiles?.length || !j.kids) throw new Error('bad data');
  set((s) => ({ g: fixG({ ...j.g, v: 1, apiKey: s.g.apiKey, activeId: j.g.profiles.some((p: Profile) => p.id === j.g.activeId) ? j.g.activeId : j.g.profiles[0].id }), kids: Object.fromEntries(j.g.profiles.map((p: Profile) => [p.id, ai.dedupeAllowance(migrateKid(j.kids[p.id]))])), parent: false }));
}
/** Forget everything on this device (sign-out on a shared device). */
export function wipeLocal() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('fpk:')) localStorage.removeItem(k); } catch { /* blocked */ }
  state = fresh(); subs.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

/** Soft parent lock (not real security: it keeps little hands off the settings). */
export const hashPin = (pin: string) => { let h = 5381; for (const c of 'fpk:' + pin) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

/** Run an auto-invest-aware change on the active kid; if money moved into My portfolio, celebrate + say so. Returns the amount moved. */
function runAuto(fn: (k: Kid, c: ai.AutoCtx) => { kid: Kid; moved: number }): number {
  let moved = 0, lang = state.g.lang;
  set((s) => {
    const i = s.g.activeId, k = s.kids[i], names = Object.fromEntries(KINDS.map((x) => [x, translate(s.g.lang, 'pf.ex.' + x)])) as ai.AutoCtx['names'];
    const r = fn(k, { mix: planMix(k, s.g.macro), names, newId: uid }); moved = r.moved; lang = s.g.lang;
    return { ...s, kids: { ...s.kids, [i]: r.kid } };
  });
  if (moved > 0) { toast(translate(lang, 'ai.toast', { a: formatMoney(moved, lang) })); fx('celebrate'); }
  return moved;
}

/** Every kid's allowance Invest share for the current month (once; safe to call any time). Only the kid on screen gets the toast. */
function runAllowance() {
  let moved = 0, lang = state.g.lang;
  set((s) => {
    let changed = false;
    const kids = { ...s.kids };
    for (const id of Object.keys(kids)) {
      const k = kids[id], names = Object.fromEntries(KINDS.map((x) => [x, translate(s.g.lang, 'pf.ex.' + x)])) as ai.AutoCtx['names'];
      const r = ai.syncAllowance(k, today(), { mix: planMix(k, s.g.macro), names, newId: uid });
      if (r.kid !== k) { kids[id] = r.kid; changed = true; if (id === s.g.activeId) moved += r.moved; }
    }
    lang = s.g.lang;
    return changed ? { ...s, kids } : s;
  });
  if (moved > 0) { toast(translate(lang, 'ai.toast', { a: formatMoney(moved, lang) })); fx('celebrate'); }
}

export const actions = {
  syncAllowance: runAllowance,
  /** Money in/out added by hand, from a scan or anywhere: income auto-invests. */
  addTxns: (txns: Txn[]) => runAuto((k, c) => ai.addTxns(k, txns, c)),
  editTxn: (t: Txn) => runAuto((k, c) => ai.editTxn(k, t, c)),
  /** Delete a txn (an income one takes its auto-invest back). Returns what an undo needs. */
  removeTxn: (id: string) => { const at = state.kids[state.g.activeId].txns.findIndex((t) => t.id === id), txn = state.kids[state.g.activeId].txns[at]; let hadAuto = false; set((s) => { const i = s.g.activeId, r = ai.removeTxn(s.kids[i], id); hadAuto = r.hadAuto; return { ...s, kids: { ...s.kids, [i]: r.kid } }; }); return { txn, at, hadAuto }; },
  restoreTxn: (u: { txn: Txn; at: number; hadAuto: boolean }) => runAuto((k, c) => ai.restoreTxn(k, u.txn, u.at, u.hadAuto, c)),
  /** Move what the Invest jar holds into My portfolio now. */
  catchUp: (date: string) => runAuto((k, c) => ai.catchUp(k, date, c)),
  setG: (p: Partial<Global>) => set((s) => ({ ...s, g: { ...s.g, ...p } })),
  setKid: (fn: (k: Kid) => Kid, id?: string) => set((s) => { const i = id ?? s.g.activeId; return { ...s, kids: { ...s.kids, [i]: fn(s.kids[i]) } }; }),
  setParent: (parent: boolean) => set((s) => ({ ...s, parent })),
  addProfile: (name: string) => set((s) => { const p = newProfile(name || 'Kid', s.g.profiles.length); return { ...s, g: { ...s.g, profiles: [...s.g.profiles, p], activeId: p.id }, kids: { ...s.kids, [p.id]: newKid() } }; }),
  editProfile: (id: string, patch: Partial<Profile>) => set((s) => ({ ...s, g: { ...s.g, profiles: s.g.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)) } })),
  removeProfile: (id: string) => set((s) => {
    if (s.g.profiles.length < 2) return s;
    const profiles = s.g.profiles.filter((p) => p.id !== id), kids = { ...s.kids }; delete kids[id];
    return { ...s, g: { ...s.g, profiles, activeId: s.g.activeId === id ? profiles[0].id : s.g.activeId }, kids };
  }),
  reset: () => set(() => fresh()),
  /** Backup = everything except the API key and PIN. */
  exportJSON: () => JSON.stringify({ app: 'finplan-kids', at: today(), g: { ...state.g, apiKey: undefined, pin: undefined }, kids: state.kids }, null, 1),
  importJSON: (text: string) => {
    const j = JSON.parse(text);
    if (j?.app !== 'finplan-kids' || !j.g?.profiles?.length || !j.kids) throw new Error('bad backup');
    set((s) => ({ ...s, g: fixG({ ...j.g, v: 1, pin: s.g.pin, apiKey: s.g.apiKey, activeId: j.g.profiles.some((p: Profile) => p.id === j.g.activeId) ? j.g.activeId : j.g.profiles[0].id }), kids: Object.fromEntries(j.g.profiles.map((p: Profile) => [p.id, ai.dedupeAllowance(migrateKid(j.kids[p.id]))])) }));
  },
};

/** Convenience: the active profile + kid + whether parent tools are open (no PIN set = always open). */
export function useApp() {
  const s = useStore();
  const profile = s.g.profiles.find((p) => p.id === s.g.activeId)!;
  return { g: s.g, lang: s.g.lang, profile, theme: themeOf(profile.theme), kid: s.kids[profile.id], isParent: !s.g.pin || s.parent, hasPin: !!s.g.pin };
}
