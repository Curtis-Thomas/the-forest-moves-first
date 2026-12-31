import { FREE_BARS, HARD, HOME_ROW, LANES, LOST, MISSES, PERFECT, PLACES, STARS, STARTS, STRAYS, STREAKS, TAPIO, WINDOW, type Level } from './balance.ts';
import { makeChart, type Note } from './chart.ts';

// Rules only. On the boom the trees step into the way. Every string that is played in time opens its lane, and she runs where it opened.
// Nobody can fail: what is not played stays closed, and she slips through between the branches.
export type Happening = { kind: 'missed' | 'place' | 'home' | 'jacket'; row: number; lost?: number; note?: Note };
export type Timing = 'perfect' | 'good' | 'stray';
export type Pluck = { timing: Timing; lane: number; note?: Note; count: number; whole: boolean; chose: boolean; lost: number }; // whole: the last string of its chord. chose: this took one way of a fork
export type Run = {
  level: Level;
  notes: Note[]; start: number; at: number; first: number; next: number; // first: the first note that is not over yet. next: the next place
  lane: number; opened: boolean[][]; // where she runs to, and which lanes of which bar are open
  both: Set<string>; // notes that were played together with the other way of their fork
  jacket: boolean; freeUntil: number;
  basket: number; streak: number; longest: number; missed: number; strays: number; perfect: number; played: number;
  hits: number[]; totals: number[]; over: boolean;
};
const MIDDLE = (LANES - 1) / 2;
export const newRun = (place = 0, level: Level = HARD): Run => {
  const start = STARTS[place], notes = makeChart(level), totals = PLACES.map(() => 0);
  for (const n of notes) if (!n.rich) totals[n.place] += n.worth;
  return {
    level, notes, start, at: start - 1, first: notes.findIndex(n => n.t >= start), next: place, lane: MIDDLE, opened: Array.from({ length: HOME_ROW }, () => Array<boolean>(LANES).fill(false)),
    both: new Set(), jacket: false, freeUntil: -1, basket: 0, streak: 0, longest: 0, missed: 0, strays: 0, perfect: 0, played: 0, hits: PLACES.map(() => 0), totals, over: false,
  };
};
export const times = (run: Run) => 1 + STREAKS.filter(s => run.streak >= s).length;
/** The jacket is inside out: for a while every string is the right one. */
export const isFree = (run: Run, at: number) => at <= run.freeUntil;
export const share = (run: Run, place: number) => Math.min(1, run.hits[place] / run.totals[place] + 1e-9);
/** How far the gate at the end of these bars is open, 0 to 1: the share of its notes that were played. */
export function openness(run: Run, from: number, to: number) {
  let all = 0, hits = 0;
  for (const n of run.notes) if (n.bar >= from && n.bar <= to && (n.fork < 0 || !n.rich || n.hit.some(Boolean) || n.done) && !(n.closed && !n.rich && n.fork >= 0 && run.notes.some(o => o.fork === n.fork && o.rich && o.hit.some(Boolean)))) { all += n.lanes.length; hits += n.hit.filter(Boolean).length; }
  return all ? hits / all : 1;
}
/** The share of the whole way. */
export const whole = (run: Run) => Math.min(1, run.hits.reduce((a, b) => a + b, 0) / run.totals.reduce((a, b) => a + b, 0) + 1e-9);
/** 1 to 5 for the whole run. */
export const stars = (part: number) => Math.max(1, STARS.filter(s => part >= s).length);

/** Tells how long the streak was. On Hard it is gone, else she only steps down by one, from x4 to x3. */
function end(run: Run) { const lost = run.streak; run.streak = run.level === HARD ? 0 : STREAKS[times(run) - 3] ?? 0; run.missed = run.level === HARD ? run.missed : 0; return lost; }
function choose(run: Run, note: Note) {
  if (note.fork < 0) return false;
  let any = false;
  for (const n of run.notes) if (n.fork === note.fork && n.rich !== note.rich && !n.done && !n.closed) n.closed = any = true;
  return any;
}
function hit(run: Run, note: Note, k: number) {
  note.hit[k] = true;
  note.done = note.hit.every(Boolean);
  run.hits[note.place] += note.worth / note.lanes.length;
  run.missed = run.strays = 0;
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
  if (!best) { // Where the path splits, two notes come side by side. Whoever plays both has played both: the first one decides the way, the other counts as well
    const other = run.notes.find(n => n.closed && !n.done && n.fork >= 0 && Math.abs(run.at - n.t) <= window && n.lanes.some(l => l === lane && !run.both.has(`${n.t} ${l}`)) && run.notes.some(o => o.fork === n.fork && o.rich !== n.rich && Math.abs(o.t - n.t) < 0.01 && o.hit.some(Boolean)));
    if (other) {
      run.both.add(`${other.t} ${lane}`);
      run.strays = run.missed = 0;
      run.streak++;
      run.longest = Math.max(run.longest, run.streak);
      const count = PLACES[other.place].worth * times(run);
      run.basket += count;
      run.opened[other.bar][lane] = true;
      return { timing: Math.abs(run.at - other.t) <= PERFECT[run.level] ? 'perfect' : 'good', lane, note: other, count, whole: true, chose: false, lost: 0 };
    }
  }
  if (!best) return { timing: 'stray', lane, count: 0, whole: false, chose: false, lost: ++run.strays >= STRAYS && run.level === HARD ? end(run) : 0 };
  const chose = choose(run, best), timing = Math.abs(run.at - best.t) <= PERFECT[run.level] ? 'perfect' : 'good', count = hit(run, best, k), to = free ? lane : best.lanes[k];
  run.played++;
  if (timing === 'perfect') run.perfect++;
  run.opened[best.bar][to] = true;
  run.lane = to;
  return { timing, lane, note: best, count, whole: best.done, chose, lost: 0 };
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
    if (n.hit.some(Boolean)) continue; // a part of a chord is not a miss
    if (n.rich && !run.notes.some(o => o.fork === n.fork && o.rich && o.hit.some(Boolean))) continue; // while nothing is chosen, only the easy way counts
    out.push({ kind: 'missed', row: n.bar, note: n, lost: ++run.missed >= MISSES[run.level] ? end(run) : 0 });
    if (!run.jacket && n.place >= TAPIO && run.missed >= LOST) { // once in every run, when the forest has her in its cover
      run.jacket = true;
      run.missed = 0;
      run.freeUntil = n.bar + FREE_BARS;
      out.push({ kind: 'jacket', row: n.bar });
    }
  }
  if (run.at >= HOME_ROW) { run.over = true; out.push({ kind: 'home', row: HOME_ROW }); }
  return out;
}
