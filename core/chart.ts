import { BURST, LANES, CLOUD, EASY, FADES, HARD, HEAVEN, HIMMELI, HOME_ROW, IMPOSSIBLE, LAKE, PLACES, SKY, STARTS, TAPIO, placeAt, type Level } from './balance.ts';

// What the player plays, written by hand, the same in every run, so it can be learned like a piece of music.
// One line is one bar. It has four moments (boom, between, clap, between), or eight for the fast ones. 1 to 5 are the strings, - is a rest.
// It is written for five strings. Easy takes the three in the middle, and for Hard `wider` lays it over seven.
// There is only one way, and one right string at a time. Nothing has to be chosen.
const bars = (text: string) => text.trim().split('\n').map(l => l.trim());
const SCORES = [
  // The birches: one string at a time
  bars(`- - - -
    - - - -
    3 - - -
    3 - - -
    2 - - -
    4 - - -
    3 - 2 -
    3 - 4 -
    1 - 3 -
    5 - 3 -
    2 - 4 -
    3 - - -`),
  // The spruces: steps, then small runs, then left and right in turns
  bars(`3 - - -
    2 - 4 -
    3 - 1 -
    2 - - -
    4 - 2 -
    3 - 5 -
    4 3 2 -
    3 - - -
    2 - 4 -
    2 3 4 -
    5 - 3 -
    4 - - -
    1 - - -
    5 4 5 -
    1 - 2 -
    5 - 4 -
    3 - 3 -
    4 - 2 -
    3 4 5 -
    4 - - -
    2 - 4 -
    1 - 5 -
    2 - 4 -
    3 - 3 -
    2 3 4 -
    4 3 2 -
    1 2 3 4
    5 - - -`),
  // The lake: two strings at once, in waves
  bars(`24 - - -
    3 - - -
    24 - - -
    3 - 3 -
    15 - - -
    2 - 4 -
    24 - 3 -
    15 - - -
    1 2 3 -
    24 - - -
    5 4 3 -
    24 - - -
    1 2 3 4
    35 - - -
    4 3 2 1
    13 - - -
    1 - 2 -
    35 4 45 -
    2 - 1 -
    34 - 45 -
    24 - 24 -
    3 - 15 -
    24 - 24 -
    3 - - -
    12 - 23 -
    34 - 45 -
    34 - 23 -
    12 - - -
    1 2 3 4
    5 - 24 -
    5 4 3 2
    1 - 24 -
    13 - 24 -
    35 - 24 -
    13 - 35 -
    15 - - -`),
  // The old forest: it sleeps, single drops. Then it wakes, and walks in heavy chords
  bars(`- - - -
    4 - - -
    - - 2 -
    5 - - -
    - - 3 -
    4 - 2 -
    - - 1 -
    3 - - -
    - - 5 -
    2 - 4 -
    1 - 5 -
    - - - -
    135 - - -
    24 - - -
    13 - 35 -
    24 - - -
    12 - 45 -
    3 - 3 -
    12 - 45 -
    234 - - -
    1 - 2 1
    45 - 345 -
    1 2 1 -
    345 - - -
    13 - 24 -
    35 - 24 -
    13 - 24 3
    15 - - -
    1 3 5 3
    24 - 24 -
    5 3 1 3
    24 - 24 -
    12 3 45 -
    45 3 12 -
    12 3 45 3
    135 - - -`),
  // The fox: running notes, leaps where the fox leaps, and no rest before the dark
  bars(`3 - 4 -
    5 4 3 -
    2 - 3 -
    4 3 2 -
    1 2 3 4
    5 - 24 -
    5 4 3 2
    15 - - -
    24 - 3 4
    5 - 24 -
    24 - 3 2
    1 - 24 -
    1 - 2 -
    45 3 45 -
    1 - 2 1
    345 - - -
    1 2 3 -
    2 3 4 -
    3 4 5 -
    24 - 24 -
    5 4 3 -
    4 3 2 -
    3 2 1 -
    15 - 24 -
    1 3 2 4
    3 5 24 -
    5 3 4 2
    3 1 24 -
    12 - 23 -
    34 - 45 -
    12 3 45 3
    12 3 45 -
    1 2 3 4
    5 4 3 2
    13 24 35 24
    123 - 345 -`),
  // The sky: the summit. As hard as it gets, and nobody has to manage it all
  bars(`- - - -
    135 - 24 - 135 - 24 -
    1 2 3 4 5 4 3 2
    13 - 24 - 35 - 24 -
    1 3 2 4 3 5 4 2
    135 - 1 2 3 - 24 -
    5 4 3 2 1 2 3 4
    12 - 45 - 12 - 45 -
    1 2 3 4 5 - 135 -
    12 - 3 4 23 - 4 5
    12 3 23 4 34 5 45 -
    1 2 3 4 5 4 3 2
    1 3 5 3 135 - 135 -
    135 - 24 - 3 4 5 -
    1 2 3 4 5 4 3 2
    13 - 35 - 13 24 35 -
    5 3 4 2 3 1 2 4
    135 - 1 2 3 4 5 -
    24 1 35 2 24 5 13 4
    1 2 3 4 5 4 3 2
    1 3 5 3 1 3 5 3
    1 - 2 3 4 - 5 -
    2 - 3 4 5 - 4 -
    1 2 3 4 5 4 3 2
    12 3 23 4 34 5 45 -
    135 - 24 - 135 - 24 -
    1 2 3 4 5 4 3 2
    135 - 3 4 5 3 24 -
    1 3 2 4 3 5 4 2
    135 - 5 4 3 - 135 -
    5 4 3 2 1 2 3 4
    13 - 35 - 24 3 135 -
    1 2 3 4 5 - 135 -
    135 - 24 - 135 - 24 -
    1 3 5 3 1 3 5 3
    135 - 24 5 135 - 24 5
    1 2 3 4 5 4 3 2
    135 - - -
    - - - -`),
  // The cloud: slowly
  bars(`- - - -
    - - - -
    3 - - -
    - - - -
    24 - - -
    - - 3 -
    15 - - -
    - - - -
    2 - - -
    4 - - -
    24 - - -
    - - - -
    3 - - -
    - - - -`),
  // The small tune from home
  bars(`- - - -
    3 - - -
    2 - 4 -
    3 - - -
    1 - 3 -
    5 - 4 -
    3 - 2 -
    1 - - -
    24 - - -
    - - - -`),
];
export type Note = {
  t: number; bar: number; place: number; lanes: number[];
  grand: boolean; // three strings on paper: in the climax it always sounds like all of them, whatever the level
  hit: boolean[]; done: boolean; closed: boolean; // closed: it was missed
};
/** What is left of a note on this level. Hard: everything. Normal: only on the beats, and two strings at most, on the boom.
 *  Easy: only the three strings in the middle, one at a time, and after the birches every other clap is a rest. */
function simpler(all: number[], level: Level, bar: number, beat: number): number[] {
  if (level >= HARD) return all;
  if (beat % 1) return [];
  const one = all[bar % all.length];
  if (level === EASY) return beat && bar % 2 && placeAt(bar) > 0 ? [] : [Math.max(1, Math.min(3, one))];
  return !beat && all.length > 1 && placeAt(bar) >= LAKE ? [all[0], all.at(-1)!] : [one];
}
/** Impossible: eight moments in every bar, from the birches on. That is as many notes a second as the climax of Hard, and scene by scene
 *  more of them become two and three strings. No string ever comes twice in a row, so nine very good fingers could do it. Only the cloud is a rest. */
const RUNS = ['12345678', '98765432', '13243546', '97866857', '15263748', '95847362', '13579753', '51627384', '45362718', '59483726'];
const ALL = Array.from({ length: LANES }, (_, l) => l);
function impossible(): Map<number, number[][]> {
  const out = new Map<number, number[][]>(), rest = (bar: number) => bar < 2 || bar === SKY || (bar >= FADES && bar < STARTS[CLOUD + 1]) || bar >= HOME_ROW - 2;
  const line = (bar: number) => [...RUNS[(bar * 5 + (bar >> 3)) % RUNS.length]].map(c => Number(c) - 1), singles = Array.from({ length: HOME_ROW }, (_, bar) => line(bar)).flat();
  for (let i = 1; i < singles.length; i++) if (singles[i] === singles[i - 1]) singles[i] = ALL.find(l => l !== singles[i - 1] && l !== singles[i + 1])!;
  let before: number[] = [];
  for (let bar = 0; bar < HOME_ROW; bar++) {
    if (rest(bar)) { before = []; continue; }
    const place = placeAt(bar), more = (slot: number) => { // how many strings are added to the running one
      if (bar >= HEAVEN && bar < FADES) return 1;
      if (slot % 2) return 0;
      return slot < (place === HIMMELI ? 6 : place >= TAPIO ? 5 : place === LAKE ? 1 : 0) && (place === HIMMELI || slot % 4 === 0) ? 2 : 1;
    };
    out.set(bar, Array.from({ length: rest(bar + 1) ? 7 : 8 }, (_, slot) => {
      const i = bar * 8 + slot, one = singles[i], free = ALL.filter(l => l !== one && l !== singles[i + 1] && !before.includes(l)).sort((a, b) => Math.abs(Math.abs(a - one) - 3) - Math.abs(Math.abs(b - one) - 3) || ((a + i) % 2) - ((b + i) % 2)); // three strings away lies well in the hand
      return before = [one, ...free.slice(0, more(slot))].sort();
    }));
  }
  return out;
}
/** Hard has seven strings. The hand moves along them every two bars, chords open up to both sides, and the runs of the climax go all the way. */
const MOVES = [1, 1, 1, 0, 2, 1, 0, 2], LONGER: Record<string, string> = { '12345432': '12345676', '54321234': '76543212', '13243542': '13243546', '13531353': '14741474', '53423124': '75645342' };
function wider(all: number[], bar: number, line: string[], slot: number): number[] {
  const run = LONGER[line.join('')];
  if (run) return [Number(run[slot])];
  if (all.length > 1 && (all.length > 2 || all.at(-1)! - all[0] > 3)) return all.map((l, k) => l + 2 + (k === 0 ? -1 : k === all.length - 1 ? 1 : 0));
  return all.map(l => l + 1 + MOVES[(bar >> 1) % MOVES.length]);
}
export function makeChart(level: Level = HARD): Note[] {
  const out: Note[] = [], full = level === IMPOSSIBLE ? impossible() : null;
  for (let bar = 0; bar < HOME_ROW; bar++) {
    const place = placeAt(bar);
    if (full?.has(bar)) {
      full.get(bar)!.forEach((lanes, slot) => out.push({ t: bar + slot / 8, bar, place, lanes, grand: lanes.length > 2 && slot === 0, hit: lanes.map(() => false), done: false, closed: false }));
      continue;
    }
    SCORES[place][bar - STARTS[place]].split(/\s+/).forEach((what, slot, line) => {
      if (what === '-') return;
      const all = [...what].map(c => Number(c) - 1), lanes = level >= HARD ? wider(all, bar, line, slot) : simpler(all, level, bar, slot / line.length * 2).map(l => l + 2);
      if (lanes.length) out.push({ t: bar + slot / line.length, bar, place, lanes, grand: all.length > 2, hit: lanes.map(() => false), done: false, closed: false });
    });
  }
  return out;
}
export const SCORE_LENGTHS = SCORES.map(s => s.length);
export const wellFormed = () => SCORE_LENGTHS.every((n, p) => n === PLACES[p].strips) && BURST > STARTS[5];
