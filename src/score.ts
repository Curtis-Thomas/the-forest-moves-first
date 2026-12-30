import { CLAP, CLOUD, FOX, HIMMELI, HOME, HOME_ROW, LAKE, LIFTS, PLACES, SPRUCE, STARTS, TAPIO, WAKES, placeAt } from '../core/balance.ts';

// The piece as it stands on paper: which instrument plays what in which bar. No sound here.
// It is built the way an orchestra builds: strings first, then woodwinds, then brass, then percussion,
// and trumpets, bells and crash cymbals are kept back until the sky opens.
export type Note = { voice: string; midi: number; at: number; long: number; v: number }; // at and long in bars. long 0: let it ring
type Chord = { bass: number; notes: number[] };
const D: Chord = { bass: 38, notes: [62, 66, 69] }, A: Chord = { bass: 45, notes: [61, 64, 69] }, Bm: Chord = { bass: 47, notes: [62, 66, 71] }, G: Chord = { bass: 43, notes: [62, 67, 71] }, Em: Chord = { bass: 40, notes: [64, 67, 71] };
// One slow circle through every place. In the spruces and in Tapio's forest it leans to the dark side.
const BRIGHT = [D, A, Bm, G], CHORDS = [BRIGHT, [Bm, G, D, A], BRIGHT, [Bm, G, Em, A], BRIGHT, BRIGHT, [G, D, G, A], BRIGHT];
// What the player plays, two notes a bar: the mushroom in between, then the one in the strip.
// D E F sharp G A, the five notes of the old five string kantele.
const BRIGHT_LEAD = [[78, 81], [78, 76], [76, 78], [78, 79], [79, 81], [79, 81], [79, 78], [76, 74]];
const LEAD = [BRIGHT_LEAD, [[78, 74], [74, 79], [78, 81], [81, 76], [74, 78], [79, 74], [81, 78], [78, 76]], BRIGHT_LEAD, [[74, 78], [79, 74], [76, 79], [81, 76], [78, 74], [74, 79], [79, 76], [76, 81]], BRIGHT_LEAD, BRIGHT_LEAD,
  [[79, 83], [81, 78], [79, 86], [81, 85], [83, 79], [78, 81], [83, 79], [76, 81]], BRIGHT_LEAD];
const key = (row: number) => (row >= LIFTS && row < STARTS[HOME] ? 2 : 0); // up a whole tone at the climax, and back down at home
export const leadNote = (row: number, between: boolean) => { const p = placeAt(row); return LEAD[p][(row - STARTS[p]) % 8][between ? 0 : 1] + key(row); };

// Eight bars each. 0 is a rest.
const FOLK = [[69, 74, 76, 78], [76, 73, 69, 0], [71, 74, 78, 76], [74, 71, 0, 0], [78, 79, 81, 78], [76, 78, 76, 73], [74, 78, 74, 71], [71, 74, 74, 0]]; // a small tune from home. It comes back at the door
const THEME = [[78], [76], [74, 78], [79], [81], [81, 76], [78, 83], [79, 76]]; // the great tune
const UNDER = [[62, 64], [61], [59, 62], [59, 55], [57, 62], [64, 61], [66, 62], [67, 64]]; // and the one that answers it from below
const SPRUCES = [[66, 71], [71, 67], [69, 66], [64], [62, 66], [67, 71], [74, 69], [73]];
const WATER = [[81], [76, 81], [78, 74], [79, 83], [86], [85, 81], [83, 78], [79, 83]];
const OLD = [[66, 71], [74], [71, 67], [69], [66, 71], [79, 74], [76, 71], [73, 76]];
const SWEEP = [0, 1, 2, 3, 4, 3, 2, 1];

type Bar = {
  i: number; k: number; left: number; m: number; chord: Chord; up: number; ladder: number[]; v: number;
  add: (voice: string, midi: number, at: number, long: number, v: number) => void;
  chordOn: (voice: string, shift: number, v: number, notes?: number[]) => void;
  tune: (voice: string, notes: number[][], shift: number, v: number) => void;
  sweep: (voice: string, every: number, shift: number, v: number) => void;
};
// from, full, until, gone: the bars in which a layer comes in, is all there, starts to leave and has left.
type Span = [number, number, number, number];
const at = (place: number, bar: number) => STARTS[place] + bar;
const WAKE = WAKES, SKY = STARTS[HIMMELI], END = STARTS[CLOUD], DOOR = STARTS[HOME];
export const LAYERS: { name: string; spans: Span[]; play: (b: Bar) => void }[] = [
  { name: 'kantele', spans: [[-4, -4, at(SPRUCE, -4), at(SPRUCE, 10)], [at(LAKE, 20), at(LAKE, 28), at(TAPIO, -4), at(TAPIO, 2)], [at(HOME, -4), DOOR, HOME_ROW, HOME_ROW]], play: b => b.sweep('kantele', 2, 12, 0.2) },
  { name: 'fiddle, the tune from home', spans: [[at(0, 4), at(0, 10), at(SPRUCE, -4), at(SPRUCE, 6)], [DOOR, at(HOME, 2), HOME_ROW, HOME_ROW]], play: b => b.tune('fiddle', FOLK, 0, 0.3) },
  { name: 'shepherd pipe', spans: [[at(0, 12), at(0, 18), at(SPRUCE, -2), at(SPRUCE, 4)]], play: b => b.tune('recorder', THEME.map(n => n.slice(0, 1)), 0, 0.16) },
  { name: 'cellos', spans: [[at(0, 10), at(0, 26), at(TAPIO, -2), at(TAPIO, 3)], [WAKE - 3, WAKE + 4, at(CLOUD, 10), at(HOME, 4)]], play: b => b.chordOn('cello', -12, 0.2) },
  { name: 'double bass', spans: [[at(0, 16), at(SPRUCE, 6), END - 1, END + 6], [at(HOME, -2), at(HOME, 4), HOME_ROW, HOME_ROW]], play: b => { b.add('bass', b.chord.bass + b.up, -0.02, 0.95, 0.42); b.add('cello', b.chord.bass + b.up, -0.02, 0.9, 0.18); } },
  { name: 'harp', spans: [[at(SPRUCE, -6), at(SPRUCE, 6), at(TAPIO, -2), at(TAPIO, 3)], [WAKE - 1, WAKE + 2, at(CLOUD, 12), at(HOME, 3)]], play: b => { b.sweep('harp', b.i > at(LAKE, 12) && b.i < END ? 1 : 2, 0, 0.17); b.add('harp', b.chord.bass + b.up, 0, 0, 0.2); } },
  { name: 'clarinet', spans: [[at(SPRUCE, 5), at(SPRUCE, 10), at(LAKE, -3), at(LAKE, 4)]], play: b => b.tune('clarinet', SPRUCES, 0, 0.24) },
  { name: 'cellos, short', spans: [[at(SPRUCE, 14), at(SPRUCE, 26), at(TAPIO, -4), at(TAPIO, 0)], [WAKE + 4, WAKE + 14, END - 2, END + 1]], play: b => [0, 12, 7, 12, 0, 12, 7, 12].forEach((n, j) => b.add('spicc', b.chord.bass + 12 + n + b.up, j / 8, 0, j % 4 ? 0.12 : 0.19)) },
  { name: 'violas', spans: [[at(SPRUCE, 18), at(LAKE, 4), at(TAPIO, -3), at(TAPIO, 3)], [WAKE - 1, WAKE + 5, at(CLOUD, 10), at(HOME, 2)]], play: b => b.chordOn('viola', 0, 0.17) },
  { name: 'violins', spans: [[at(LAKE, -4), at(LAKE, 10), at(TAPIO, -4), at(TAPIO, 2)], [WAKE - 2, WAKE + 6, at(CLOUD, 10), at(HOME, 2)]], play: b => b.chordOn('violin', b.i >= END ? 12 : 0, 0.15) },
  { name: 'flute over the water', spans: [[at(LAKE, 2), at(LAKE, 8), at(TAPIO, -4), at(TAPIO, 2)]], play: b => b.tune('flute', WATER, 0, 0.21) },
  { name: 'horn, humming the great tune', spans: [[at(LAKE, 14), at(LAKE, 22), at(TAPIO, -3), at(TAPIO, 1)]], play: b => b.tune('horn', THEME, -24, 0.24) },
  { name: 'trembling violins', spans: [[at(TAPIO, -3), at(TAPIO, 3), WAKE, WAKE + 6], [SKY - 5, SKY - 1, SKY, SKY + 1]], play: b => b.chordOn('trem', b.i > WAKE + 8 ? 12 : 0, b.i > WAKE + 8 ? 0.22 : 0.11, b.chord.notes.slice(0, 2)) },
  { name: 'drops in the dark', spans: [[at(TAPIO, 0), at(TAPIO, 2), WAKE, WAKE + 3]], play: b => { b.add('kantele', [86, 81, 78, 81][b.k % 4], 0.375, 0, 0.13); if (b.k % 2) b.add('glock', [90, 85][(b.k >> 1) % 2], 0.875, 0, 0.05); } },
  { name: 'old song', spans: [[WAKE, WAKE + 3, at(FOX, -3), at(FOX, 1)]], play: b => { b.tune('horn', OLD, -12, 0.24); b.tune('clarinet', OLD, 0, 0.17); b.tune('violin', OLD, 0, 0.17); } },
  { name: 'violins, short', spans: [[at(TAPIO, 24), at(FOX, 6), END - 2, END + 1]], play: b => SWEEP.forEach((n, j) => b.add('spicv', b.ladder[n] + b.up, j / 8, 0, j % 4 ? 0.1 : 0.16)) },
  { name: 'great tune', spans: [[at(FOX, -1), at(FOX, 4), END - 1, END + 3]], play: b => { b.tune('violinf', THEME, 0, 0.3); b.tune('violin', THEME, 0, 0.16); } },
  { name: 'answer from below', spans: [[at(FOX, 8), at(FOX, 12), END - 1, END + 3]], play: b => { b.tune('horn', UNDER, 0, 0.24); b.tune('cello', UNDER, 0, 0.2); } },
  { name: 'flutes on top', spans: [[at(FOX, 16), at(FOX, 22), END - 1, END + 2]], play: b => { b.tune('flute', THEME, 12, 0.15); if (b.i >= SKY) b.tune('violinf', THEME, 12, 0.14); } },
  { name: 'low brass', spans: [[at(FOX, 4), at(FOX, 18), END - 1, END + 2]], play: b => { b.add('tuba', b.chord.bass + b.up, 0, 0.8, 0.2); b.chordOn('trombone', -12, 0.13); } },
  // Kept back for this moment
  { name: 'trumpets', spans: [[SKY, SKY, END - 1, END]], play: b => { b.tune('trumpet', THEME, 0, b.i >= LIFTS ? 0.2 : 0.14); if (b.i >= LIFTS) b.tune('trumpet', UNDER, 12, 0.09); } },
  { name: 'bells', spans: [[SKY, SKY, END, END + 2]], play: b => { if (b.k % 2 === 0) b.add('bells', b.chord.notes[0] + b.up, 0, 0, 0.2); if (b.i >= LIFTS) b.add('bells', b.chord.notes[2] + b.up, 0.5, 0, 0.12); } },
  { name: 'glockenspiel', spans: [[SKY + 8, LIFTS, END, END + 4]], play: b => b.sweep('glock', b.i >= LIFTS ? 1 : 2, 24, 0.05) },
  { name: 'chimes on the cloud', spans: [[END - 2, END + 2, at(CLOUD, 12), at(HOME, 1)]], play: b => { b.add('chime', b.ladder[[4, 2, 3, 1][b.k % 4]] + 12 + b.up, 0.25, 0, 0.17); b.add('chime', b.ladder[[2, 4, 1, 3][b.k % 4]] + 12 + b.up, 0.625, 0, 0.1); } },
  { name: 'last echo of the great tune', spans: [[END, END + 2, at(CLOUD, 12), at(HOME, 1)]], play: b => b.add('flute', [83, 81, 86, 85, 79, 78, 83, 81][b.k % 8] + b.up, 0, 0.9, 0.12) },
  // Drums
  { name: 'boom and clap', spans: [[-9, -9, END - 1, END + 1], [at(HOME, -1), at(HOME, 1), HOME_ROW, HOME_ROW]], play: b => { const big = b.i >= WAKE && b.i < END; b.add('boom-1', 0, 0, 0, big ? 0.5 : 0.36); b.add('clap-1', 0, CLAP, 0, big ? 0.17 : 0.11); } },
  { name: 'frame drum', spans: [[at(SPRUCE, 2), at(SPRUCE, 12), at(TAPIO, -4), at(TAPIO, 0)], [WAKE + 6, WAKE + 14, END - 1, END + 1]], play: b => { b.add('frame-c', 0, 0.25, 0, 0.07); b.add(b.k % 2 ? 'frame-a' : 'frame-b', 0, 0.375, 0, 0.1); b.add('frame-c', 0, 0.75, 0, 0.09); b.add('frame-c', 0, 0.875, 0, 0.06); } },
  { name: 'timpani', spans: [[WAKE, WAKE + 1, END - 1, END + 1]], play: b => { const root = b.chord.bass + b.up + (b.chord.bass < 40 ? 12 : 0); b.add('timp', root, 0, 0, 0.3); if (b.i >= STARTS[FOX]) { b.add('timp', root, 0.75, 0, 0.14); b.add('timp', root, 0.875, 0, 0.19); } } },
  { name: 'great drum', spans: [[at(FOX, 0), at(FOX, 12), END, END + 1]], play: b => { b.add('bdrum', 0, 0, 0, 0.32); if (b.i >= SKY) b.add('bdrum', 0, 0.5, 0, 0.16); } },
  { name: 'shaker', spans: [[at(LAKE, 10), at(LAKE, 24), at(TAPIO, -4), at(TAPIO, 0)], [at(FOX, 2), at(FOX, 14), END - 1, END + 1]], play: b => { for (let j = 1; j < 8; j += 2) b.add('shaker', 0, j / 8, 0, 0.06); } },
];
export function level(spans: Span[], i: number) {
  let most = 0;
  for (const [from, full, until, gone] of spans) if (i >= from && i < gone) most = Math.max(most, Math.min(1, full > from ? (i - from + 1) / (full - from + 1) : 1, gone > until ? (gone - i) / (gone - until + 1) : 1));
  return most;
}
// Single moments, by bar.
const MOMENTS: [number, string, number, number, number, number][] = [ // bar, voice, note, at, long, how loud
  [at(LAKE, 0), 'cranes', 0, 0, 0, 0.32], [at(LAKE, -2), 'swell', 0, 0, 0, 0.12], [at(TAPIO, 0), 'gong', 0, 0, 0, 0.22],
  [WAKE - 3, 'timproll', 47, 0, 2.9, 0.16], [WAKE - 3, 'swell', 0, 0.4, 0, 0.3], [WAKE, 'shimmer', 0, 0, 0, 0.3], [WAKE, 'bdrumf', 0, 0, 0, 0.4],
  [at(FOX, -2), 'timproll', 45, 0, 1.9, 0.18], [at(FOX, -3), 'swell', 0, 0.5, 0, 0.26], [at(FOX, 0), 'shimmer', 0, 0, 0, 0.4], [at(FOX, 16), 'shimmer', 0, 0, 0, 0.3],
  [SKY - 4, 'timproll', 47, 0, 3.9, 0.3], [SKY - 3, 'swell', 0, 0, 0, 0.45], [SKY, 'crash', 0, 0, 0, 0.5], [SKY, 'gong', 0, 0, 0, 0.4], [SKY, 'bdrumf', 0, 0, 0, 0.7],
  [SKY + 8, 'crash', 0, 0, 0, 0.3], [SKY + 16, 'crash', 0, 0, 0, 0.3], [LIFTS - 2, 'timproll', 47, 0, 1.9, 0.34], [LIFTS - 3, 'swell', 0, 0, 0, 0.4],
  [LIFTS, 'crash', 0, 0, 0, 0.6], [LIFTS, 'bdrumf', 0, 0, 0, 0.7], [LIFTS + 8, 'crash', 0, 0, 0, 0.4], [LIFTS + 16, 'crash', 0, 0, 0, 0.4], [END, 'crash', 0, 0, 0, 0.35], [END, 'gong', 0, 0, 0, 0.4], [END, 'bdrumf', 0, 0, 0, 0.4],
];
/** All notes of one bar. The longer the player's streak, the more the orchestra gives. */
export function bar(i: number, times = 1): Note[] {
  if (i >= HOME_ROW) return [];
  const out: Note[] = [], place = placeAt(i), k = i - STARTS[place], up = key(i), chord = CHORDS[place][((k % 4) + 4) % 4], m = ((k % 8) + 8) % 8;
  const ladder = [...chord.notes, chord.notes[0] + 12, chord.notes[1] + 12], grand = place === HIMMELI ? (i >= LIFTS ? 1.3 : 1.18) : 1, breath = 0.88 + 0.12 * Math.sin((m / 8) * Math.PI); // every phrase swells and rests
  for (const layer of LAYERS) {
    const v = level(layer.spans, i);
    if (v <= 0.02) continue;
    const add = (voice: string, midi: number, when: number, long: number, loud: number) => { out.push({ voice, midi, at: when, long, v: loud * v * (long ? breath : 1) * grand }); };
    layer.play({
      i, k: Math.max(0, k), left: PLACES[place].strips - k, m, chord, up, ladder, v, add,
      chordOn: (voice, shift, loud, notes = chord.notes) => { for (const n of notes) add(voice, n + shift + up, -0.03, 0.95, loud); },
      tune: (voice, all, shift, loud) => { const now = all[m]; now.forEach((n, j) => { if (n) add(voice, n + shift + up, j / now.length - 0.02, 0.98 / now.length, loud); }); },
      sweep: (voice, every, shift, loud) => SWEEP.forEach((n, j) => { if (j % every === 0) add(voice, ladder[n] + shift + up, j / 8, 0, j % 2 ? loud * 0.65 : loud); }),
    });
  }
  for (const [when, voice, midi, a, long, v] of MOMENTS) if (when === i) out.push({ voice, midi, at: a, long, v });
  if (i >= 0 && place < CLOUD) {
    if (times > 1) for (const j of [3, 7]) out.push({ voice: 'harp', midi: ladder[j === 3 ? 4 : 3] + 12 + up, at: j / 8, long: 0, v: 0.1 });
    if (times > 2) out.push({ voice: 'violin', midi: chord.notes[2] + 12 + up, at: -0.03, long: 0.95, v: 0.1 });
    if (times > 3) for (const j of [1, 5]) out.push({ voice: 'glock', midi: ladder[j === 1 ? 2 : 4] + 24 + up, at: j / 8, long: 0, v: 0.04 });
  }
  return out;
}
/** The last chord, when the door opens. at and long in seconds. */
export const LAST: Note[] = [...[50, 57, 62, 66, 69, 74].map((n, j) => ({ voice: 'harp', midi: n, at: j * 0.09, long: 0, v: 0.26 })), ...[74, 78, 81, 86].map((n, j) => ({ voice: 'kantele', midi: n, at: 0.55 + j * 0.13, long: 0, v: 0.3 })),
  { voice: 'cello', midi: 50, at: 0, long: 2.6, v: 0.24 }, { voice: 'bass', midi: 38, at: 0, long: 2.6, v: 0.3 }, { voice: 'viola', midi: 62, at: 0, long: 2.6, v: 0.14 }, { voice: 'violin', midi: 66, at: 0, long: 2.6, v: 0.12 }, { voice: 'fiddle', midi: 74, at: 0.6, long: 2, v: 0.2 }];
