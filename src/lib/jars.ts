import { JARS, type Goal, type JarId, type Kid, type Split, type Txn } from './types';
import { monthKey } from './format';

export const DEFAULT_SPLIT: Split = { spend: 50, save: 30, share: 10, invest: 10 };
export const splitTotal = (s: Split) => JARS.reduce((a, j) => a + (Number(s[j]) || 0), 0);
export const splitValid = (s: Split) => splitTotal(s) === 100 && JARS.every((j) => s[j] >= 0);

export interface JarState { jar: JarId; budget: number; spent: number; left: number; level: number; over: boolean }

/** Money in this month = allowance + extra income (chores, gifts…), shared out by the split; each expense comes out of its own jar. A `direct` money-in goes straight into its own jar. */
export function jarStates(k: Pick<Kid, 'allowance' | 'split' | 'txns'>, month: string): JarState[] {
  const tx = k.txns.filter((t) => monthKey(t.date) === month);
  const extra = tx.filter((t) => t.type === 'in' && !t.direct).reduce((a, t) => a + t.amount, 0);
  const pool = k.allowance + extra;
  return JARS.map((jar) => {
    const budget = Math.round((pool * k.split[jar]) / 100) + tx.filter((t) => t.type === 'in' && t.direct && t.jar === jar).reduce((a, t) => a + t.amount, 0);
    const spent = tx.filter((t) => t.type === 'out' && t.jar === jar).reduce((a, t) => a + t.amount, 0);
    const left = budget - spent;
    return { jar, budget, spent, left, level: budget > 0 ? Math.max(0, Math.min(1, left / budget)) : 0, over: left < 0 };
  });
}
export const anyOver = (s: JarState[]) => s.some((j) => j.over);
/** Everything the kid has right now: what is left in the jars + what is tucked into goals. */
export const totalMoney = (s: JarState[], goals: Goal[]) => s.reduce((a, j) => a + j.left, 0) + goals.reduce((a, g) => a + g.saved, 0);

/** Weeks until a goal is full, at the weekly saving rate (Save jar budget / 4.33). null = not saving yet. */
export function weeksToGo(g: Goal, weeklyRate: number): number | null {
  const need = g.target - g.saved;
  if (need <= 0) return 0;
  return weeklyRate > 0 ? Math.ceil(need / weeklyRate) : null;
}
export const weeklySaving = (s: JarState[]) => (s.find((j) => j.jar === 'save')?.budget ?? 0) / (52 / 12);
export const goalPct = (g: Goal) => (g.target > 0 ? Math.min(1, g.saved / g.target) : 0);

/** Put money into a goal: it leaves the Save jar (as an expense) and fills the goal. `done` is set the moment it is reached. */
export function addToGoal(k: Kid, goalId: string, amount: number, date: string, id: string, note: string): Kid {
  const g = k.goals.find((x) => x.id === goalId);
  if (!g || !(amount > 0)) return k;
  const saved = g.saved + amount;
  const txn: Txn = { id, date, amount, type: 'out', jar: 'save', cat: 'other', note };
  return { ...k, txns: [txn, ...k.txns], goals: k.goals.map((x) => (x.id === goalId ? { ...x, saved, done: x.done || (saved >= x.target ? date : undefined) } : x)) };
}
