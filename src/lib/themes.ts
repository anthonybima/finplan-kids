import type { Key } from './i18n';
import type { Lang } from './money';

/** ONE place for everything theme-specific. Colors/radius/shadows live in styles.css under [data-theme=…]. */
export type ThemeId = 'basic-light' | 'basic-dark' | 'penguin' | 'duck';
export const THEME_IDS: ThemeId[] = ['basic-light', 'basic-dark', 'penguin', 'duck'];
/** Saved profiles from before Basic split into Light / Dark. */
export const migrateTheme = (id?: string): ThemeId | undefined => (id === 'basic' ? 'basic-light' : (THEME_IDS as string[]).includes(id ?? '') ? (id as ThemeId) : undefined);
export const DEFAULT_THEME: ThemeId = 'penguin';
export type ReactKind = 'jump' | 'flap' | 'spin' | 'heart' | 'quack' | 'splash';
type Copy = Partial<Record<Key, string>>;

export interface ThemeDef {
  id: ThemeId;
  mascot: 'none' | 'pip' | 'dodo';
  /** Mascot's name (used in aria-labels and the Claude prompt). */
  mascotName: string;
  /** Persona line for the Claude chat system prompt. */
  coach: string;
  /** Background particles. */
  particles: 'none' | 'snow' | 'bubbles';
  /** Tap sparkles (empty = squish only). */
  sparks: string[];
  /** Advisor pile unit: emoji, or null for plain coin dots. */
  unit: string | null;
  /** Emoji for profile chips and the Me tab. */
  icon: string;
  /** Tap reactions the mascot picks from. */
  reacts: ReactKind[];
  /** Reaction → i18n key of the speech bubble (otherwise a random tip is shown). */
  say: Partial<Record<ReactKind, Key>>;
  swatch: [string, string, string];
  /** <meta name=theme-color> (matches the top bar) and the CSS color-scheme (form controls, date pickers). */
  metaColor: string;
  scheme: 'light' | 'dark';
  /** Per-language copy overrides on top of the shared dictionary. */
  copy: Record<Lang, Copy>;
}

/** Both Basic themes: the same flat fintech look and copy, only the palette (styles.css) differs. */
const BASIC: Omit<ThemeDef, 'id' | 'swatch' | 'metaColor' | 'scheme'> = {
  mascot: 'none', mascotName: 'Coach', coach: 'a friendly money coach', particles: 'none', sparks: [], unit: null, icon: '👤', reacts: [], say: {},
  copy: {
      en: { 'home.tip': 'Money tip', 'adv.title': 'Advisor', 'adv.result': 'Suggested split', 'ask.title': 'Ask the coach', 'ask.hello': 'Hi! Ask me about saving, jars or the money weather!', 'ask.needKey': 'A grown-up can add a Claude key in Me to chat with the coach.', 'ask.thinking': 'Thinking…', 'ask.err': 'Could not answer: {e}', 'tip.6': 'Write down what you spend. Counting every coin helps!', 'quiz.title': 'Money quiz', 'quiz.q0': 'Your 10 coins become 8 coins for a while, then maybe 14. What do you do?', 'scan.intro': 'Pick a bank or e-wallet statement and we find the transactions.' },
      id: { 'home.tip': 'Tips uang', 'adv.title': 'Penasihat', 'adv.result': 'Saran pembagian', 'ask.title': 'Tanya pelatih', 'ask.hello': 'Hai! Tanya aku soal menabung, toples, atau cuaca uang!', 'ask.needKey': 'Orang dewasa bisa menambahkan kunci Claude di Aku agar bisa ngobrol dengan pelatih.', 'ask.thinking': 'Sedang berpikir…', 'ask.err': 'Tidak bisa menjawab: {e}', 'tip.6': 'Catat uang yang kamu pakai. Menghitung setiap koin itu membantu!', 'quiz.title': 'Kuis uang', 'quiz.q0': '10 koinmu jadi 8 koin sebentar, lalu mungkin 14. Kamu pilih apa?', 'scan.intro': 'Pilih mutasi bank atau e-wallet, kami cari transaksinya.' },
      zh: { 'home.tip': '理财小贴士', 'adv.title': '顾问', 'adv.result': '建议分配', 'ask.title': '问问教练', 'ask.hello': '你好！问我储蓄、罐子或金钱天气吧！', 'ask.needKey': '大人可以在“我的”里添加 Claude 密钥，就能和教练聊天了。', 'ask.thinking': '正在想……', 'ask.err': '没能回答：{e}', 'tip.6': '把花的钱记下来。数清每一枚硬币很有帮助！', 'quiz.title': '理财小测验', 'quiz.q0': '你的10枚硬币先变成8枚，之后也许变成14枚。你怎么办？', 'scan.intro': '选一份银行或电子钱包的账单，我们帮你找出每一笔交易。' },
  },
};

export const THEMES: Record<ThemeId, ThemeDef> = {
  'basic-light': { ...BASIC, id: 'basic-light', swatch: ['#F5F6F8', '#00C08B', '#0F1419'], metaColor: '#F5F6F8', scheme: 'light' },
  'basic-dark': { ...BASIC, id: 'basic-dark', swatch: ['#0B0D10', '#00C08B', '#F2F4F7'], metaColor: '#0B0D10', scheme: 'dark' },
  penguin: {
    id: 'penguin', mascot: 'pip', mascotName: 'Pip', coach: 'Pip, a friendly penguin money coach', particles: 'snow', sparks: ['❄️', '🐟', '❄', '✨', '🐟'], unit: '🐟', icon: '🐧',
    reacts: ['jump', 'flap', 'spin', 'heart'], say: {}, swatch: ['#1E2A5A', '#FF8A3D', '#14B8A6'], metaColor: '#7FD3F7', scheme: 'light',
    copy: { en: {}, id: {}, zh: {} },
  },
  duck: {
    id: 'duck', mascot: 'dodo', mascotName: 'Dodo', coach: 'Dodo, a cheerful yellow duckling money coach', particles: 'bubbles', sparks: ['🫧', '💧', '✨', '🌾', '💛'], unit: '🌾', icon: '🐥',
    reacts: ['quack', 'splash', 'heart', 'flap'], say: { quack: 'mascot.quack' }, swatch: ['#FFD21F', '#FF7A1A', '#5BC0EB'], metaColor: '#FFF6D6', scheme: 'light',
    copy: {
      en: { 'home.tip': 'Duckling tip', 'adv.title': 'Duck Advisor', 'adv.result': 'Where Dodo would plant the seeds', 'ask.title': 'Ask Dodo', 'ask.hello': 'Quack! I’m Dodo. Ask me about saving, jars or the money weather!', 'ask.needKey': 'A grown-up can add a Claude key in Me to chat with Dodo.', 'ask.thinking': 'Dodo is thinking…', 'ask.err': 'Dodo could not answer: {e}', 'tip.6': 'Write down what you spend. Ducklings count their seeds every day!', 'quiz.q0': 'Your 10 seeds become 8 seeds for a while, then maybe 14. What do you do?', 'scan.intro': 'Pick a bank or e-wallet statement and Dodo finds the transactions.' },
      id: { 'home.tip': 'Tips si bebek', 'adv.title': 'Penasihat Bebek', 'adv.result': 'Begini Dodo menanam bijinya', 'ask.title': 'Tanya Dodo', 'ask.hello': 'Kwek! Aku Dodo. Tanya aku soal menabung, toples, atau cuaca uang!', 'ask.needKey': 'Orang dewasa bisa menambahkan kunci Claude di Aku agar bisa ngobrol dengan Dodo.', 'ask.thinking': 'Dodo sedang berpikir…', 'ask.err': 'Dodo tidak bisa menjawab: {e}', 'tip.6': 'Catat uang yang kamu pakai. Anak bebek menghitung bijinya tiap hari!', 'quiz.q0': '10 bijimu jadi 8 biji sebentar, lalu mungkin 14. Kamu pilih apa?', 'scan.intro': 'Pilih mutasi bank atau e-wallet, Dodo akan mencari transaksinya.' },
      zh: { 'home.tip': '小鸭小贴士', 'adv.title': '小鸭顾问', 'adv.result': 'Dodo 会这样播种', 'ask.title': '问问 Dodo', 'ask.hello': '嘎嘎！我是 Dodo。问我储蓄、罐子或金钱天气吧！', 'ask.needKey': '大人可以在“我的”里添加 Claude 密钥，就能和 Dodo 聊天了。', 'ask.thinking': 'Dodo 正在想……', 'ask.err': 'Dodo 没能回答：{e}', 'tip.6': '把花的钱记下来。小鸭每天都数自己的种子哦！', 'quiz.q0': '你的10颗种子先变成8颗，之后也许变成14颗。你怎么办？', 'scan.intro': '选一份银行或电子钱包的账单，Dodo 会帮你找出每一笔交易。' },
    },
  },
};

export const themeOf = (id?: string): ThemeDef => THEMES[migrateTheme(id) ?? DEFAULT_THEME];

/** Apply a theme to <html> (CSS variables + meta color). With `smooth`, crossfades via the View Transitions API (CSS fade fallback). */
export function applyTheme(id: ThemeId, smooth = false, commit?: () => void) {
  const root = document.documentElement, run = () => {
    root.dataset.theme = id; root.style.colorScheme = THEMES[id].scheme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES[id].metaColor);
    commit?.();
  };
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!smooth || still || root.dataset.theme === id) return run();
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
  if (vt) { vt.call(document, run); return; }
  root.classList.add('theme-fade'); run(); setTimeout(() => root.classList.remove('theme-fade'), 650);
}
