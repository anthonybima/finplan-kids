/** One way to hand a file to the person: Claude's download capability inside artifacts, an <a download> on the website. */
import { hostCap, inClaude } from './claude';

/** Letters, digits, space and . _ - only (any language's letters), so a name is safe on every OS. */
export const cleanPart = (s: string, fallback = 'Kid', max = 40) => s.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, max) || fallback;
export const safeFilename = (name: string) => {
  const dot = name.lastIndexOf('.'), ext = dot > 0 ? name.slice(dot + 1).replace(/[^A-Za-z0-9]/g, '').slice(0, 5) : '';
  return cleanPart(dot > 0 ? name.slice(0, dot) : name, 'file', 150) + (ext ? '.' + ext : ''); // only the kid's name part is capped at 40
};
/** FinPlanKids_<Kid>_<What>_YYYY-MM-DD.<ext> */
export const exportName = (kidName: string, what: 'Transactions' | 'Portfolio', date: string, ext: 'xlsx' | 'pdf') => `FinPlanKids_${cleanPart(kidName)}_${what}_${date}.${ext}`;

/** Can this place save files? Always on the website; inside Claude only when the host offers downloads. */
export const canDownload = async () => !inClaude() || !!(await hostCap('downloads'));

/** Save a file. Resolves true when saved, false when the person declined; throws on a real error. Returns the name used. */
export async function saveFile(filename: string, data: Blob | string): Promise<boolean> {
  const name = safeFilename(filename);
  if (inClaude()) {
    const dl = await hostCap('downloads');
    if (!dl) throw new Error('no downloads');
    try { await dl.save({ filename: name, data }); return true; } catch (e: any) { if (e?.declined || e?.name === 'declined' || /declin/i.test(String(e?.message ?? e))) return false; throw e; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type: 'application/json' }) : data); a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
