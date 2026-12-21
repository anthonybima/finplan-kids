import type { Lang } from './money';
import type { ThemeId } from './themes';
export type JarId = 'spend' | 'save' | 'share' | 'invest';
export const JARS: JarId[] = ['spend', 'save', 'share', 'invest'];
export const JAR_EMOJI: Record<JarId, string> = { spend: '🛍️', save: '🐷', share: '💝', invest: '🌱' };
export const JAR_COLOR: Record<JarId, string> = { spend: '#ffb454', save: '#5cc8ff', share: '#ff8fb1', invest: '#7ddc8c' };
export const CATS = { snacks: '🍫', toys: '🧸', games: '🎮', books: '📚', transport: '🚌', gifts: '🎁', allowance: '💰', chores: '🧹', other: '✨', invest: '📈' } as const;
export type CatId = keyof typeof CATS;
export type Split = Record<JarId, number>;
/** `direct`: an 'in' that goes straight into its own jar (e.g. taking money out of an investment into Save) instead of being shared by the split. */
export interface Txn { id: string; date: string; amount: number; type: 'in' | 'out'; jar: JarId; cat: CatId; note: string; direct?: boolean; portfolioId?: string;
  /** Auto-invest: this 'out' of the Invest jar was made from the income txn with this id ('' = a catch-up from the jar). `parts` = where it went, so it can be reversed. */
  autoFrom?: string; parts?: { h: string; a: number }[];
  /** Shown only (never stored): the monthly allowance as a money-in row, so the running balance adds up. */
  virtual?: true }
export type Kind = 'cash' | 'bonds' | 'stocks';
export const KINDS: Kind[] = ['cash', 'bonds', 'stocks'];
export interface Holding { id: string; name: string; kind: Kind; invested: number; value: number; updated: string; note: string }
export interface Portfolio { id: string; name: string; emoji: string; target?: number; targetDate?: string; horizon?: Horizon; holdings: Holding[] }
export const PF_EMOJIS = ['💼', '🎓', '✈️', '🚀', '🏠', '🎮', '🚲', '🎁'];
/** Saved per kid; the monthly allowance itself is `Kid.allowance`. */
export interface ProjInputs { chores: number; gifts: number; raise: number; years: number; rates: Record<Kind, number> }
export interface Goal { id: string; name: string; emoji: string; target: number; saved: number; done?: string }
export type Trend = 'rising' | 'steady' | 'falling';
export interface Macro { biRate: number; biTrend: Trend; inflation: number; growth: number; usdIdr: number; fed: string; fedTrend: Trend; asOf: string }
export type Horizon = 'short' | 'medium' | 'long';
/** Per-kid data. */
export interface Kid { allowance: number; split: Split; txns: Txn[]; goals: Goal[]; horizon: Horizon; quiz: (number | null)[]; portfolios: Portfolio[]; proj: ProjInputs;
  /** Default on: the Invest jar's share of new income goes straight into My portfolio, split by Pip's plan. */
  autoInvest: boolean }
export interface Profile { id: string; name: string; color: string; theme?: ThemeId }
export interface Global { v: 1; lang: Lang; activeId: string; profiles: Profile[]; pin?: string; apiKey?: string; macro: Macro }
export const KIND_COLOR: Record<Kind, string> = { cash: '#5cc8ff', bonds: '#ffb454', stocks: '#7ddc8c' };
export const KIND_EMOJI: Record<Kind, string> = { cash: '🏦', bonds: '📜', stocks: '🏢' };
