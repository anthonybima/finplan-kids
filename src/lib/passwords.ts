import { COMMON_PASSWORDS } from './commonPw';

/** Password rules, checked in the browser (the server only ever sees a derived login key, never the password). */
export const MIN_LEN = 10;
export const emailName = (email: string) => email.trim().toLowerCase().split('@')[0];
export interface Rule { id: 'len' | 'name' | 'common'; ok: boolean }
export function passwordRules(pw: string, email = ''): Rule[] {
  const low = pw.toLowerCase(), name = emailName(email), core = low.replace(/[\d\W_]+$/g, '');
  return [
    { id: 'len', ok: pw.length >= MIN_LEN },
    { id: 'name', ok: name.length < 3 || !low.includes(name) },
    { id: 'common', ok: !!pw && !COMMON_PASSWORDS.has(low) && !COMMON_PASSWORDS.has(core) },
  ];
}
export const passwordOk = (pw: string, email = '') => passwordRules(pw, email).every((r) => r.ok);
/** 0 = not allowed / too weak … 3 = strong. */
export function passwordStrength(pw: string, email = ''): 0 | 1 | 2 | 3 {
  if (!passwordOk(pw, email)) return 0;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length, words = pw.trim().split(/\s+/).length;
  let s = 1;
  if (pw.length >= 14) s++;
  if (classes >= 3 || words >= 3) s++;
  if (new Set(pw).size < 6) s = 1; // "aaaaaaaaaaaa"
  return Math.min(3, s) as 1 | 2 | 3;
}
