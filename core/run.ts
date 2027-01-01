import { CARRY, CLOUD, FREE_BARS, HARD, HOME_ROW, JUDGE, LANES, LOST, MIDDLE, MISSES, PARTS, PHRASE, PICKS, PLACES, RESCUE, STARS, STARTS, STRAYS, STREAKS, TAPIO, TRUST, WON, barSeconds, isGate, placeAt, type Level, type Mark } from './balance.ts';
import { makeChart, type Note } from './chart.ts';

// Rules only. On the boom the trees step into the way. Every string that is played in time opens its lane, and she runs where it opened.
// On Easy and Normal nobody can fail: what is not played stays closed, and she slips through between the branches.
// On Hard and Impossible the forest loses its trust with every miss, and when nothing is left of it, it closes the way.
export type Happening = { kind: 'missed' | 'place' | 'home' | 'jacket' | 'closed' | 'gate'; row: number; lost?: number; note?: Note; open?: number; count?: number }; // gate: how far it was open when she came through, and what stood behind it
export type Timing = Mark | 'stray';
export type Pluck = { timing: Timing; lane: number; note?: Note; count: number; whole: boolean; lost: number; off: number }; // off: seconds, below 0 is early. // whole: the last string of its chord
export type Run = {
  level: Level;
  notes: Note[]; start: number; at: number; first: number; next: number; // first: the first note that is not over yet. next: the next place
  lane: number; opened: boolean[][]; // where she runs to, and which lanes of which bar are open
  jacket: boolean; freeUntil: number;
  gate: number; // the next bar that has not been looked at for a gate
  basket: number; streak: number; longest: number; missed: number; strays: number;
  marks: Record<Mark | 'miss', number>; off: number; near: number[]; // how every string was played, and all the seconds too late added up. near: how late those were that were too far from a note to count
  hits: number[]; totals: number[]; over: boolean;
  astray: number; // misses in a row, whatever the streak does
  trust: number; // 1: the forest lets her pass. 0: it closes
};
export const newRun = (place = 0, level: Level = HARD): Run => {
  const start = STARTS[place], notes = makeChart(level), totals = PLACES.map(() => 0);
  for (const n of notes) totals[n.place]++;
  return {
    level, notes, start, at: start - 1, first: notes.findIndex(n => n.t >= start), next: place, lane: MIDDLE, opened: Array.from({ length: HOME_ROW }, () => Array<boolean>(LANES).fill(false)),
    jacket: false, freeUntil: -1, gate: start, basket: 0, streak: 0, longest: 0, missed: 0, strays: 0, marks: { perfect: 0, good: 0, bad: 0, miss: 0 }, off: 0, near: [], hits: PLACES.map(() => 0), totals, over: false, astray: 0, trust: 1,
  };
};
export const times = (run: Run) => 1 + STREAKS.filter(s => run.streak >= s).length;
/** The jacket is inside out: for a while every string is the right one. */
export const isFree = (run: Run, at: number) => at <= run.freeUntil;
/** How far from its moment a note may be played, in bars. */
const reach = (run: Run, t: number, mark: Mark = 'bad') => JUDGE[run.level][mark] / barSeconds(t);
export const played = (run: Run) => run.marks.perfect + run.marks.good + run.marks.bad;
/** How many seconds this player is late on average, below 0 is early, or null when nobody can tell yet. Somebody with slow headphones
 *  hits almost nothing, and that is who needs it most: then the plucks beside the notes tell it, if they agree with each other. */
export function habit(run: Run): number | null {
  const n = played(run);
  if (n >= 20 && n >= run.marks.miss) return run.off / n;
  const near = [...run.near].sort((a, b) => a - b), q = (f: number) => near[Math.floor(near.length * f)];
  return near.length >= 10 && q(0.75) - q(0.25) < 0.13 ? q(0.5) : null;
}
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
/** A bad one sounds and opens the way, but it does not lengthen the streak and the forest does not trust her more. */
function hit(run: Run, note: Note, k: number, mark: Mark) {
  if (mark !== 'bad') trust(run, 'hit');
  run.marks[mark]++;
  note.hit[k] = true;
  note.done = note.hit.every(Boolean);
  run.hits[note.place] += PARTS[mark] / note.lanes.length;
  run.missed = run.strays = run.astray = 0;
  if (mark !== 'bad') run.streak++;
  run.longest = Math.max(run.longest, run.streak);
  const count = PLACES[note.place].worth * times(run) * PICKS[mark];
  run.basket += count;
  return count;
}
/** One string is plucked, now. */
export function pluck(run: Run, lane: number): Pluck | null {
  if (run.over) return null;
  const free = isFree(run, run.at), window = reach(run, run.at);
  let best: Note | undefined, k = -1;
  for (let i = run.first; i < run.notes.length && run.notes[i].t <= run.at + window; i++) {
    const n = run.notes[i];
    if (n.done || n.closed || Math.abs(run.at - n.t) > window) continue;
    const exact = n.lanes.findIndex((l, j) => l === lane && !n.hit[j]), j = exact >= 0 ? exact : free ? n.hit.indexOf(false) : -1;
    if (j < 0 || (best && Math.abs(run.at - best.t) <= Math.abs(run.at - n.t))) continue;
    best = n; k = j;
  }
  if (!best) {
    trust(run, 'stray');
    let close = 0.4;
    for (let i = Math.max(0, run.first - 4); i < run.notes.length && run.notes[i].t < run.at + 1; i++) { const n = run.notes[i], off = (run.at - n.t) * barSeconds(n.t); if (!n.done && n.lanes.includes(lane) && Math.abs(off) < Math.abs(close)) close = off; }
    if (close !== 0.4) run.near.push(close);
  }
  if (!best) return { timing: 'stray', lane, count: 0, whole: false, off: 0, lost: ++run.strays >= STRAYS && run.level >= HARD ? end(run) : 0 };
  const off = (run.at - best.t) * barSeconds(best.t), limits = JUDGE[run.level], timing = Math.abs(off) <= limits.perfect ? 'perfect' : Math.abs(off) <= limits.good ? 'good' : 'bad', count = hit(run, best, k, timing), to = free ? lane : best.lanes[k];
  run.off += off;
  run.opened[best.bar][to] = true;
  run.lane = to;
  return { timing, lane, note: best, count, whole: best.done, lost: 0, off };
}
/** Runs on to the given bar and tells what happened on the way. */
export function advance(run: Run, to: number) {
  const out: Happening[] = [];
  if (run.over) return out;
  run.at = Math.max(run.at, to);
  for (; run.next < STARTS.length && STARTS[run.next] <= run.at; run.next++) out.push({ kind: 'place', row: STARTS[run.next] });
  for (; run.first >= 0 && run.first < run.notes.length && run.notes[run.first].t + reach(run, run.at) < run.at; run.first++) {
    const n = run.notes[run.first];
    if (n.done || n.closed) continue;
    n.closed = true;
    run.marks.miss += n.hit.filter(h => !h).length;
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
  for (; run.gate < HOME_ROW && run.gate + 1.1 < run.at; run.gate++) if (isGate(run.gate)) { // just behind it, when every string on the way is judged
    const open = openness(run, run.gate - PHRASE + 1, run.gate), count = open >= WON ? Math.round(CARRY * open * PLACES[placeAt(run.gate)].worth * times(run)) : 0;
    run.basket += count;
    out.push({ kind: 'gate', row: run.gate, open, count });
  }
  if (run.trust <= 0) { run.over = true; out.push({ kind: 'closed', row: Math.floor(run.at) }); return out; }
  if (run.at >= HOME_ROW) { run.over = true; out.push({ kind: 'home', row: HOME_ROW }); }
  return out;
}
