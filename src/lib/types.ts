import type { Lang } from './money';
import type { ThemeId } from './themes';
export type JarId = 'spend' | 'save' | 'share' | 'invest';
export const JARS: JarId[] = ['spend', 'save', 'share', 'invest'];
export const JAR_EMOJI: Record<JarId, string> = { spend: '🛍️', save: '🐷', share: '💝', invest: '🌱' };
export const JAR_COLOR: Record<JarId, string> = { spend: '#ffb454', save: '#5cc8ff', share: '#ff8fb1', invest: '#7ddc8c' };
export const CATS = { snacks: '🍫', toys: '🧸', games: '🎮', books: '📚', transport: '🚌', gifts: '🎁', allowance: '💰', chores: '🧹', other: '✨' } as const;
export type CatId = keyof typeof CATS;
export type Split = Record<JarId, number>;
export interface Txn { id: string; date: string; amount: number; type: 'in' | 'out'; jar: JarId; cat: CatId; note: string }
export interface Goal { id: string; name: string; emoji: string; target: number; saved: number; done?: string }
export type Trend = 'rising' | 'steady' | 'falling';
export interface Macro { biRate: number; biTrend: Trend; inflation: number; growth: number; usdIdr: number; fed: string; fedTrend: Trend; asOf: string }
export type Horizon = 'short' | 'medium' | 'long';
/** Per-kid data. */
export interface Kid { allowance: number; split: Split; txns: Txn[]; goals: Goal[]; horizon: Horizon; quiz: (number | null)[] }
export interface Profile { id: string; name: string; color: string; theme?: ThemeId }
export interface Global { v: 1; lang: Lang; activeId: string; profiles: Profile[]; pin?: string; apiKey?: string; macro: Macro }
