import {
  BETWEEN, BURST, CALM, CLAP, CROSS, FREE_STRIPS, HIMMELI, HOME_ROW, LANES, MISSES, MOVE_BARS, ON_CLAP, PERFECT, PLACES, SKY, SKY_MUSHROOMS, SLIDE, STARS, SPRUCE, STARTS, STREAKS, TAPIO, placeAt,
} from './balance.ts';

// Rules only. Every moving strip moves on every boom, all of them together. Strip i lands for the last time on boom i,
// the clap follows at i + 0.5, and the player crosses it at i + 0.75. So the forest always moves first.
export type Motion = 'still' | 'step' | 'swing';
export type Row = {
  i: number; motion: Motion; dir: 1 | -1; open: boolean[]; mushroom: boolean[];
  between: number; betweenTaken: boolean; // the lane of a mushroom in front of the strip, or -1
  safe: number; risky: number; taken: boolean; // two lines through the forest that always work
};
export type Happening = { kind: 'mushroom' | 'missed' | 'stumble' | 'place' | 'home' | 'jacket'; row: number; count?: number; between?: boolean };
export type Run = {
  rows: (i: number) => Row; start: number;
  at: number; crossed: number; lane: number; from: number; movedAt: number;
  jacket: boolean; stumbles: number; basket: number; picked: number; streak: number; longest: number; missed: number; // missed: how many in a row, just now
  needed: number; onClap: number; paid: number; reached: number; // reached: the last row whose mushroom in between is behind her
  hits: number[]; totals: number[]; // mushrooms by place
  mercy: number; freeUntil: number; over: boolean;
};

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const MIDDLE = (LANES - 1) / 2;

function rowMaker(seed: number) {
  const r = random(seed), made: Row[] = [];
  return (i: number) => {
    while (made.length <= i) {
      const n = made.length, last = made[n - 1], here = placeAt(n), p = PLACES[here], inside = n - STARTS[here], none = () => Array<boolean>(LANES).fill(false);
      const row: Row = { i: n, motion: 'still', dir: r() < 0.5 ? 1 : -1, open: none(), mushroom: none(), between: -1, betweenTaken: false, safe: MIDDLE, risky: MIDDLE, taken: false };
      made.push(row);
      // Every place starts in the middle, so a run can start at any of them.
      if (inside < CALM || n >= HOME_ROW - CALM) { row.open.fill(true); continue; }
      if (n >= SKY - 3 && here !== HIMMELI && n < SKY) { row.open.fill(true); row.safe = row.risky = MIDDLE; continue; } // the forest falls back before the dark
      const step = (from: number, by: number) => { const d = r() < 0.5 ? by : -by, to = from + d; return to < 0 || to >= LANES ? from - d : to; };
      row.safe = r() < 0.4 ? step(last.safe, 1) : last.safe;
      row.risky = clamp(r() < p.reach2 ? step(last.risky, 2) : r() < 0.7 ? step(last.risky, 1) : last.risky, 0, LANES - 1);
      row.open[row.safe] = row.open[row.risky] = true;
      for (let k = p.extra; k > 0; k--) if (r() < k) row.open[Math.floor(r() * LANES)] = true;
      if (r() < p.moving || (here === SPRUCE && inside < CALM + 4)) row.motion = r() < p.swing ? 'swing' : 'step';
      if (p.floating) { row.open.fill(true); row.safe = row.risky; }
      if (here === HIMMELI) { // one line down the middle, and nothing in the way
        row.open.fill(true);
        row.safe = row.risky = MIDDLE;
        const [first, second] = SKY_MUSHROOMS[n - BURST] ?? [0, 0];
        row.mushroom[MIDDLE] = !!second;
        if (first) row.between = MIDDLE;
        continue;
      }
      if (r() < 0.8) row.mushroom[row.risky] = true;
      if (inside > CALM && r() < p.between) {
        // On the way from one strip to the next: never more than one lane from where she was.
        const way = Math.sign(row.risky - last.risky);
        row.between = way ? (r() < 0.6 ? last.risky + way : last.risky) : r() < 0.5 ? last.risky : step(last.risky, 1);
      }
    }
    return made[i];
  };
}

export const newRun = (seed: number, place = 0): Run => {
  const start = STARTS[place];
  return {
    rows: rowMaker(seed), start, at: start - 1, crossed: start, lane: MIDDLE, from: MIDDLE, movedAt: -99,
    jacket: false, stumbles: 0, basket: 0, picked: 0, streak: 0, longest: 0, missed: 0, needed: 0, onClap: 0, paid: -1, reached: start - 1, hits: PLACES.map(() => 0), totals: PLACES.map(() => 0), mercy: -1, freeUntil: -1, over: false,
  };
};

/** How many lanes a strip still stands away from where it will be when it is crossed, after `left` more booms. */
export function offset(row: Row, left: number) {
  if (left <= 0 || row.motion === 'still') return 0;
  return row.motion === 'step' ? -row.dir * left : left % 2 ? row.dir : 0;
}
/** The same, gliding: it moves just before the boom and lands exactly on it. */
export function glide(row: Row, at: number) {
  const bar = Math.floor(at), t = clamp((at - bar - (1 - SLIDE)) / SLIDE, 0, 1), here = offset(row, row.i - bar);
  return here + (offset(row, row.i - bar - 1) - here) * t * t;
}
export function laneX(run: Run) {
  const t = clamp((run.at - run.movedAt) / MOVE_BARS, 0, 1);
  return run.from + (run.lane - run.from) * t * (2 - t);
}
export const times = (run: Run) => 1 + STREAKS.filter(s => run.streak >= s).length;
export const isFree = (run: Run, i: number) => i <= run.freeUntil;

export type Timing = 'perfect' | 'good' | 'off';
/** What she runs at next: a mushroom in between, reached on the boom, or the strip itself, reached on the clap. */
function ahead(run: Run) {
  const i = run.crossed, row = run.rows(i);
  if (run.reached < i && row.between >= 0) return { key: i * 2, beat: i, wants: [row.between], must: false };
  return { key: i * 2 + 1, beat: i + CLAP, wants: row.mushroom.flatMap((m, l) => (m ? [l] : [])), must: !row.open[run.lane] };
}
/** Tells how well it was timed, or null when nothing happened. Only a move that was asked for counts, and only once. */
export function side(run: Run, d: 1 | -1): Timing | null {
  const to = run.lane + d;
  if (run.over || to < 0 || to >= LANES) return null;
  const next = ahead(run), asked = next.must || next.wants.some(l => Math.sign(l - run.lane) === d);
  run.from = laneX(run);
  run.lane = to;
  run.movedAt = run.at;
  if (!asked || run.paid === next.key) return 'off';
  run.paid = next.key;
  run.needed++;
  const off = Math.abs(run.at - next.beat);
  if (off > ON_CLAP) return 'off';
  run.onClap++;
  grow(run);
  return off <= PERFECT ? 'perfect' : 'good';
}
/** One miss is forgiven, two in a row end the streak. Tells how long the streak was if it ended, else 0. */
function miss(run: Run) {
  if (++run.missed < MISSES) return 0;
  const lost = run.streak;
  run.streak = 0;
  return lost;
}
function grow(run: Run) { run.streak++; run.longest = Math.max(run.longest, run.streak); }
/** The lane somebody is leaving counts as well as the one they are going to: kind to the player. */
const lanes = (run: Run) => [run.lane, Math.round(laneX(run))];
function pick(run: Run, i: number, hit: boolean, between: boolean, out: Happening[], counted = false) { // counted: she stumbled here, and that was the miss
  const place = placeAt(i);
  if (!hit) { if (!counted) out.push({ kind: 'missed', row: i, between, count: miss(run) }); return; }
  run.missed = 0;
  run.hits[place]++;
  run.picked++;
  grow(run);
  const count = PLACES[place].worth * times(run);
  run.basket += count;
  out.push({ kind: 'mushroom', row: i, count, between });
}
/** All mushrooms of a place, also those still ahead, so the stars only ever fill up. */
export function total(run: Run, place: number) {
  if (!run.totals[place]) for (let i = STARTS[place]; i < STARTS[place] + PLACES[place].strips; i++) {
    const row = run.rows(i);
    run.totals[place] += (row.mushroom.some(Boolean) ? 1 : 0) + (row.between >= 0 ? 1 : 0);
  }
  return run.totals[place];
}
export const share = (run: Run, place: number) => run.hits[place] / total(run, place);
/** The share of the whole way. */
export const whole = (run: Run) => run.picked / PLACES.reduce((n, _, p) => n + total(run, p), 0);
/** 1 to 5 for the whole run. */
export const stars = (part: number) => Math.max(1, STARS.filter(s => part >= s).length);

function cross(run: Run, row: Row, out: Happening[]) {
  const i = row.i, good = lanes(run).filter(l => isFree(run, i) || row.open[l]);
  let stumbled = false;
  if (!good.length && run.mercy < i) {
    if (!run.jacket && placeAt(i) >= TAPIO) { // once in every run, when the forest has her in its cover
      run.jacket = true;
      run.freeUntil = run.mercy = i + FREE_STRIPS;
      out.push({ kind: 'jacket', row: i });
    } else {
      stumbled = true;
      run.stumbles++;
      run.mercy = i + 1;
      out.push({ kind: 'stumble', row: i, count: miss(run) });
    }
  }
  if (row.mushroom.some(Boolean)) { row.taken = good.some(l => row.mushroom[l]); pick(run, i, row.taken, false, out, stumbled); }
  if (i >= HOME_ROW) { run.over = true; out.push({ kind: 'home', row: i }); return; }
  if (STARTS.includes(i)) out.push({ kind: 'place', row: i });
}

/** Runs on to the given bar and tells what happened on the way. */
export function advance(run: Run, to: number) {
  const out: Happening[] = [];
  while (!run.over) {
    const i = run.crossed, row = run.rows(i);
    if (run.reached < i) {
      if (i + BETWEEN > to) break;
      run.at = Math.max(run.at, i + BETWEEN);
      if (row.between >= 0) { row.betweenTaken = lanes(run).includes(row.between); pick(run, i, row.betweenTaken, true, out); }
      run.reached = i;
    }
    if (i + CROSS > to) break;
    run.at = Math.max(run.at, i + CROSS);
    cross(run, row, out);
    run.crossed++;
    // Under the open sky the path draws her to the middle, one lane at a time.
    if (run.lane !== MIDDLE && placeAt(run.crossed) === HIMMELI) { run.from = laneX(run); run.lane += Math.sign(MIDDLE - run.lane); run.movedAt = run.at; }
  }
  if (!run.over) run.at = Math.max(run.at, to);
  return out;
}
