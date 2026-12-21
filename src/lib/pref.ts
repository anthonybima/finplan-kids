import { useState } from 'react';
/** A small per-device choice (e.g. List / Table), kept in localStorage outside the account data so signing out does not reset it. */
export function usePref<T extends string>(key: string, def: T, ok: readonly T[]): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { const x = localStorage.getItem(key) as T | null; return x && ok.includes(x) ? x : def; } catch { return def; } });
  return [v, (n) => { set(n); try { localStorage.setItem(key, n); } catch { /* blocked */ } }];
}
