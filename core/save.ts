import { EASY, HARD, IMPOSSIBLE, type Level } from './balance.ts';

// What is remembered between runs: the best five of every level, and the settings. Only on this device.
export type Score = { mushrooms: number; share: number; streak: number; level: Level };
export type Save = { best: Score[]; runs: number; soft: boolean; lag: number; level: Level; hard: boolean; music: number; sounds: number };
/** Impossible opens when somebody has come home on Hard. */
export const isOpen = (s: Save, level: Level) => level < IMPOSSIBLE || s.hard;
export const newSave = (): Save => ({ best: [], runs: 0, soft: false, lag: 0, level: EASY, hard: false, music: 0.7, sounds: 0.8 });
/** Reads what was stored. Anything broken or missing falls back to a fresh start for that part. */
export function readSave(text: string | null): Save {
  const level = (v: unknown) => v === 0 || v === 1 || v === 2 || v === 3 ? v : null;
  const s = newSave(), number = (v: unknown, most = 1e9) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : null;
  try {
    const old = JSON.parse(text ?? '{}') ?? {};
    s.runs = Math.floor(number(old.runs) ?? 0);
    for (const k of ['music', 'sounds'] as const) s[k] = number(old[k], 1) ?? s[k];
    s.soft = old.soft === true;
    if (typeof old.lag === 'number' && Math.abs(old.lag) <= 0.3) s.lag = old.lag; // seconds that this player hears or presses later
    s.hard = old.hard === true;
    s.level = level(old.level) ?? EASY;
    if (!isOpen(s, s.level)) s.level = HARD;
    if (Array.isArray(old.best)) for (const b of old.best) {
      const mushrooms = number(b?.mushrooms), share = number(b?.share, 1), streak = number(b?.streak);
      if (mushrooms !== null && share !== null && streak !== null) add(s, { mushrooms, share, streak, level: level(b?.level) ?? HARD });
    }
  } catch { /* not readable: a fresh start */ }
  return s;
}
/** Puts a run on the list of its level: a harder one gives fewer mushrooms at first, and must not look like a step back. Tells its place there, 0 for the best, or -1 when five others were better. */
export function add(s: Save, score: Score) {
  const same = [...s.best.filter(b => b.level === score.level), score].sort((a, b) => b.mushrooms - a.mushrooms).slice(0, 5);
  s.best = [...s.best.filter(b => b.level !== score.level), ...same];
  return same.indexOf(score);
}
export const bestOf = (s: Save, level: Level) => s.best.filter(b => b.level === level);
