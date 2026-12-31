import { CLOUD, FREE_BARS, HARD, HOME_ROW, LANES, LOST, MISSES, PERFECT, PLACES, RESCUE, STARS, STARTS, STRAYS, STREAKS, TAPIO, TRUST, WINDOW, placeAt, type Level } from './balance.ts';
import { makeChart, type Note } from './chart.ts';

// Rules only. On the boom the trees step into the way. Every string that is played in time opens its lane, and she runs where it opened.
// On Easy and Normal nobody can fail: what is not played stays closed, and she slips through between the branches.
// On Hard and Impossible the forest loses its trust with every miss, and when nothing is left of it, it closes the way.
export type Happening = { kind: 'missed' | 'place' | 'home' | 'jacket' | 'closed'; row: number; lost?: number; note?: Note };
export type Timing = 'perfect' | 'good' | 'stray';
export type Pluck = { timing: Timing; lane: number; note?: Note; count: number; whole: boolean; lost: number }; // whole: the last string of its chord
export type Run = {
  level: Level;
  notes: Note[]; start: number; at: number; first: number; next: number; // first: the first note that is not over yet. next: the next place
  lane: number; opened: boolean[][]; // where she runs to, and which lanes of which bar are open
  jacket: boolean; freeUntil: number;
  basket: number; streak: number; longest: number; missed: number; strays: number; perfect: number; played: number;
  hits: number[]; totals: number[]; over: boolean;
  astray: number; // misses in a row, whatever the streak does
  trust: number; // 1: the forest lets her pass. 0: it closes
};
const MIDDLE = (LANES - 1) / 2;
export const newRun = (place = 0, level: Level = HARD): Run => {
  const start = STARTS[place], notes = makeChart(level), totals = PLACES.map(() => 0);
  for (const n of notes) totals[n.place]++;
  return {
    level, notes, start, at: start - 1, first: notes.findIndex(n => n.t >= start), next: place, lane: MIDDLE, opened: Array.from({ length: HOME_ROW }, () => Array<boolean>(LANES).fill(false)),
    jacket: false, freeUntil: -1, basket: 0, streak: 0, longest: 0, missed: 0, strays: 0, perfect: 0, played: 0, hits: PLACES.map(() => 0), totals, over: false, astray: 0, trust: 1,
  };
};
export const times = (run: Run) => 1 + STREAKS.filter(s => run.streak >= s).length;
/** The jacket is inside out: for a while every string is the right one. */
export const isFree = (run: Run, at: number) => at <= run.freeUntil;
export const share = (run: Run, place: number) => Math.min(1, run.hits[place] / run.totals[place] + 1e-9);
/** How far the gate at the end of these bars is open, 0 to 1: the share of its notes that were played. */
export function openness(run: Run, from: number, to: number) {
  let all = 0, hits = 0;
  for (const n of run.notes) if (n.bar >= from && n.bar <= to) { all += n.lanes.length; hits += n.hit.filter(Boolean).length; }
  return all ? hits / all : 1;
}
/** The share of the whole way. */
export const whole = (run: Run) => Math.min(1, run.hits.reduce((a, b) => a + b, 0) / run.totals.reduce((a, b) => a + b, 0) + 1e-9);
/** 1 to 5 for the whole run. */
export const stars = (part: number) => Math.max(1, STARS.filter(s => part >= s).length);

/** Tells how long the streak was. On Hard it is gone, else she only steps down by one, from x4 to x3. */
function end(run: Run) { const lost = run.streak; run.streak = run.level >= HARD ? 0 : STREAKS[times(run) - 3] ?? 0; run.missed = run.level >= HARD ? run.missed : 0; return lost; }
/** Up on the cloud and at home nothing can happen any more. */
function trust(run: Run, what: 'hit' | 'miss' | 'stray', many = 1) {
  const t = TRUST[run.level];
  if (placeAt(run.at) < CLOUD) run.trust = Math.max(t.least, Math.min(1, run.trust + (what === 'hit' ? t.hit : -t[what]) * many));
}
function hit(run: Run, note: Note, k: number) {
  trust(run, 'hit');
  note.hit[k] = true;
  note.done = note.hit.every(Boolean);
  run.hits[note.place] += 1 / note.lanes.length;
  run.missed = run.strays = run.astray = 0;
  run.streak++;
  run.longest = Math.max(run.longest, run.streak);
  const count = PLACES[note.place].worth * times(run);
  run.basket += count;
  return count;
}
/** One string is plucked, now. */
export function pluck(run: Run, lane: number): Pluck | null {
  if (run.over) return null;
  const free = isFree(run, run.at), window = WINDOW[run.level];
  let best: Note | undefined, k = -1;
  for (let i = run.first; i < run.notes.length && run.notes[i].t <= run.at + window; i++) {
    const n = run.notes[i];
    if (n.done || n.closed || Math.abs(run.at - n.t) > window) continue;
    const exact = n.lanes.findIndex((l, j) => l === lane && !n.hit[j]), j = exact >= 0 ? exact : free ? n.hit.indexOf(false) : -1;
    if (j < 0 || (best && Math.abs(run.at - best.t) <= Math.abs(run.at - n.t))) continue;
    best = n; k = j;
  }
  if (!best) trust(run, 'stray');
  if (!best) return { timing: 'stray', lane, count: 0, whole: false, lost: ++run.strays >= STRAYS && run.level >= HARD ? end(run) : 0 };
  const timing = Math.abs(run.at - best.t) <= PERFECT[run.level] ? 'perfect' : 'good', count = hit(run, best, k), to = free ? lane : best.lanes[k];
  run.played++;
  if (timing === 'perfect') run.perfect++;
  run.opened[best.bar][to] = true;
  run.lane = to;
  return { timing, lane, note: best, count, whole: best.done, lost: 0 };
}
/** Runs on to the given bar and tells what happened on the way. */
export function advance(run: Run, to: number) {
  const out: Happening[] = [];
  if (run.over) return out;
  run.at = Math.max(run.at, to);
  for (; run.next < STARTS.length && STARTS[run.next] <= run.at; run.next++) out.push({ kind: 'place', row: STARTS[run.next] });
  for (; run.first >= 0 && run.first < run.notes.length && run.notes[run.first].t + WINDOW[run.level] < run.at; run.first++) {
    const n = run.notes[run.first];
    if (n.done || n.closed) continue;
    n.closed = true;
    trust(run, 'miss', n.hit.filter(h => !h).length);
    if (n.hit.some(Boolean)) continue; // a part of a chord is not a miss
    run.astray++;
    out.push({ kind: 'missed', row: n.bar, note: n, lost: ++run.missed >= MISSES[run.level] ? end(run) : 0 });
    if (!run.jacket && n.place >= TAPIO && run.astray >= LOST) { // once in every run, when the forest has her in its cover
      run.jacket = true;
      run.missed = 0;
      run.trust = Math.min(1, run.trust + RESCUE);
      run.freeUntil = n.bar + FREE_BARS;
      out.push({ kind: 'jacket', row: n.bar });
    }
  }
  if (run.trust <= 0) { run.over = true; out.push({ kind: 'closed', row: Math.floor(run.at) }); return out; }
  if (run.at >= HOME_ROW) { run.over = true; out.push({ kind: 'home', row: HOME_ROW }); }
  return out;
}
