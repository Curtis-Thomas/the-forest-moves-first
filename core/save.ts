import { EASY, HARD, type Level } from './balance.ts';

// What is remembered between runs: the best five, and the settings. Only on this device.
export type Score = { mushrooms: number; share: number; streak: number; level: Level };
export type Save = { best: Score[]; runs: number; soft: boolean; level: Level; music: number; sounds: number };
export const newSave = (): Save => ({ best: [], runs: 0, soft: false, level: EASY, music: 0.7, sounds: 0.8 });
/** Reads what was stored. Anything broken or missing falls back to a fresh start for that part. */
export function readSave(text: string | null): Save {
  const level = (v: unknown) => v === 0 || v === 1 || v === 2 ? v : null;
  const s = newSave(), number = (v: unknown, most = 1e9) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : null;
  try {
    const old = JSON.parse(text ?? '{}') ?? {};
    s.runs = Math.floor(number(old.runs) ?? 0);
    for (const k of ['music', 'sounds'] as const) s[k] = number(old[k], 1) ?? s[k];
    s.soft = old.soft === true;
    s.level = level(old.level) ?? EASY;
    if (Array.isArray(old.best)) for (const b of old.best) {
      const mushrooms = number(b?.mushrooms), share = number(b?.share, 1), streak = number(b?.streak);
      if (mushrooms !== null && share !== null && streak !== null) add(s, { mushrooms, share, streak, level: level(b?.level) ?? HARD });
    }
  } catch { /* not readable: a fresh start */ }
  return s;
}
/** Puts a run on the list. Tells its place, 0 for the best, or -1 when five others were better. */
export function add(s: Save, score: Score) {
  s.best = [...s.best, score].sort((a, b) => b.mushrooms - a.mushrooms).slice(0, 5);
  return s.best.indexOf(score);
}
