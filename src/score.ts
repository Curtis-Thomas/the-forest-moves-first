import { BURST, CLAP, CLOUD, FADES, FLARES, FOX, HEAVEN, HOLD, HOME, HOME_ROW, LAKE, LIFTS, PLACES, RISES, SKY, SPRUCE, STARTS, TAPIO, WAKES, placeAt } from '../core/balance.ts';

// The piece as it stands on paper: which instrument plays what in which bar. No sound here.
// It is built the way an orchestra builds: strings first, then woodwinds, then brass, then percussion,
// and trumpets, bells, crash cymbals and the full choir are kept back until the sky bursts open. Under it all the bass
// grows from held notes to a pulse. From the fox to the peak nothing rests: the black bar is the steepest rise of all.
// The strings of the player are the soloist, so harp and kantele of the orchestra keep out of their way.
export type Note = { voice: string; midi: number; at: number; long: number; v: number; grow?: boolean }; // at and long in bars. long 0: let it ring. grow: from nothing to full, then cut
type Chord = { bass: number; notes: number[] };
const D: Chord = { bass: 38, notes: [62, 66, 69] }, A: Chord = { bass: 45, notes: [61, 64, 69] }, Bm: Chord = { bass: 47, notes: [62, 66, 71] }, G: Chord = { bass: 43, notes: [62, 67, 71] }, Em: Chord = { bass: 40, notes: [64, 67, 71] };
// One slow circle through every place. In the spruces and in Tapio's forest it leans to the dark side.
const BRIGHT = [D, A, Bm, G], CHORDS = [BRIGHT, [Bm, G, D, A], BRIGHT, [Bm, G, Em, A], BRIGHT, BRIGHT, [G, D, G, A], BRIGHT];
const key = (row: number) => (row < LIFTS || row >= STARTS[HOME] ? 0 : row < HEAVEN ? 2 : 4); // up a whole tone at the peak, once more for heaven, and back down at home
const climbs = (i: number) => (i >= HOLD && i < LIFTS) || (i >= RISES && i < HEAVEN), climbed = (i: number) => i - (i >= RISES ? RISES : HOLD);
const CLIMBING = [G, A, Bm, A]; // the way up to the peak
export function chordAt(i: number): Chord {
  if (i === SKY) return A;
  if (climbs(i)) return CLIMBING[climbed(i)];
  if (i >= BURST && i < STARTS[CLOUD]) return BRIGHT[(i - BURST) % 4];
  const p = placeAt(i);
  return CHORDS[p][(((i - STARTS[p]) % 4) + 4) % 4];
}
// The five strings of the player, from left to right. A real small kantele is tuned once, to D E F sharp G A.
// Here the strings follow the harmony, so whatever is played together sounds well.
const STRINGS = new Map<Chord, number[]>([[D, [66, 69, 74, 78, 81]], [A, [64, 69, 73, 76, 81]], [Bm, [66, 71, 74, 78, 83]], [G, [67, 71, 74, 79, 83]], [Em, [67, 71, 76, 79, 83]]]);
// Hard and Impossible have up to two more on each side, from the same chord: 0 and 1 below, 7 and 8 above.
const NINE = new Map([...STRINGS].map(([chord, five]) => {
  const fits = new Set(chord.notes.map(n => n % 12)), next = (from: number, step: number) => { do from += step; while (!fits.has(from % 12)); return from; };
  const low = next(five[0], -1), high = next(five[4], 1);
  return [chord, [next(low, -1), low, ...five, high, next(high, 1)]] as const;
}));
export const stringNote = (bar: number, lane: number) => NINE.get(chordAt(bar))![lane] + key(bar);

// Eight bars each. 0 is a rest.
const FOLK = [[69, 74, 76, 78], [76, 73, 69, 0], [71, 74, 78, 76], [74, 71, 0, 0], [78, 79, 81, 78], [76, 78, 76, 73], [74, 78, 74, 71], [71, 74, 74, 0]]; // a small tune from home. It comes back at the door
const THEME = [[78], [76], [74, 78], [79], [81], [81, 76], [78, 83], [79, 76]]; // the great tune
const UNDER = [[62, 64], [61], [59, 62], [59, 55], [57, 62], [64, 61], [66, 62], [67, 64]]; // and the one that answers it from below
const SPRUCES = [[66, 71], [71, 67], [69, 66], [64], [62, 66], [67, 71], [74, 69], [73]];
const WATER = [[81], [76, 81], [78, 74], [79, 83], [86], [85, 81], [83, 78], [79, 83]];
const OLD = [[66, 71], [74], [71, 67], [69], [66, 71], [79, 74], [76, 71], [73, 76]];
const PEAK = [[81, 86], [85, 81], [83, 86], [86, 83], [90], [88, 85], [86, 90], [91, 86]]; // the great tune, broken open: it climbs to the last bar
const HEAVENLY = [[86, 90], [88, 85], [86, 90], [91, 86], [93], [93, 88], [90, 86], [86, 91]]; // and higher still, in long lines, like light
const CLIMB = [[79, 83], [81, 85], [83, 86], [85, 88]]; // the steps up to the peak
const SOAR = [[66, 74], [73, 76], [74, 71], [71, 74], [69, 78], [76, 73], [74, 78], [74, 79]]; // the French horns rise through the middle of the climax with a song of their own
const DRUM = /^(boom|clap)/;
const SWEEP = [0, 1, 2, 3, 4, 3, 2, 1];

type Bar = {
  i: number; k: number; left: number; m: number; chord: Chord; up: number; ladder: number[]; v: number; tuneNow: number[][];
  add: (voice: string, midi: number, at: number, long: number, v: number) => void;
  chordOn: (voice: string, shift: number, v: number, notes?: number[]) => void;
  tune: (voice: string, notes: number[][], shift: number, v: number) => void;
  sweep: (voice: string, every: number, shift: number, v: number) => void;
};
// from, full, until, gone: the bars in which a layer comes in, is all there, starts to leave and has left.
type Span = [number, number, number, number];
const at = (place: number, bar: number) => STARTS[place] + bar;
const WAKE = WAKES, END = STARTS[CLOUD], DOOR = STARTS[HOME], holy = (i: number) => i >= HEAVEN && i < FADES, big = (i: number) => (i >= LIFTS && i < RISES) || holy(i);
/** rests: what is silent in the black bar, or there and in the climb as well, so that it can come back at the peak. */
export const LAYERS: { name: string; rests?: 'dark' | 'climb'; spans: Span[]; play: (b: Bar) => void }[] = [
  { name: 'harp and kantele, from home', spans: [[-4, -4, at(SPRUCE, -2), at(SPRUCE, 6)], [at(HOME, -4), DOOR, HOME_ROW, HOME_ROW]], play: b => { b.sweep('harp', 2, -12, 0.17); b.add('harp', b.chord.bass + b.up, 0, 0, 0.2); b.add('kantele', b.ladder[b.k % 3] + b.up, 0.5, 0, 0.08); } },
  { name: 'fiddle, the tune from home', spans: [[0, 2, at(SPRUCE, 0), at(SPRUCE, 5)], [DOOR, at(HOME, 1), HOME_ROW, HOME_ROW]], play: b => b.tune('fiddle', FOLK, 0, 0.27) },
  { name: 'shepherd pipe', spans: [[7, 9, at(SPRUCE, 4), at(SPRUCE, 9)]], play: b => b.tune('recorder', THEME.map(n => n.slice(0, 1)), 0, 0.14) },
  { name: 'cellos', spans: [[3, 11, at(CLOUD, 8), at(HOME, 4)]], play: b => b.chordOn('cello', -12, 0.2) },
  { name: 'double bass', spans: [[6, at(SPRUCE, 4), END, at(CLOUD, 5)], [at(HOME, -2), at(HOME, 2), HOME_ROW, HOME_ROW]], play: b => {
    const two = b.i >= STARTS[LAKE] && b.i < END;
    for (const t of two ? [0, 0.5] : [0]) b.add('bass', b.chord.bass + b.up, t - 0.02, two ? 0.47 : 0.95, 0.42);
    b.add('cello', b.chord.bass + b.up, -0.02, 0.9, 0.18);
  } },
  // Held in the birches, twice a bar over the lake, and from the waking of the old forest on it pulses
  { name: 'deep', spans: [[4, 10, END, at(CLOUD, 7)], [at(HOME, 0), at(HOME, 3), HOME_ROW, HOME_ROW]], play: b => {
    const low = b.chord.bass - 12 + b.up, p = placeAt(b.i), calm = b.i >= END;
    const loud = calm ? 0.13 : big(b.i) ? 0.5 : b.i >= BURST ? 0.42 : [0.13, 0.2, 0.27, 0.27, 0.33 + 0.05 * Math.min(1, (b.i - STARTS[FOX]) / 24)][p] ?? 0.4;
    if (calm || b.i < STARTS[LAKE] || (p === TAPIO && b.i < WAKE)) b.add('deep', low, -0.01, 0.95, loud);
    else if (p === LAKE) for (const t of [0, 0.5]) b.add('deep', low, t - 0.005, 0.44, loud);
    else for (let j = 0; j < 8; j++) b.add('deep', low + (j === 7 ? 12 : 0), j / 8, 0.105, loud * (j % 4 === 0 ? 1 : j % 2 ? 0.6 : 0.78));
  } },
  { name: 'harp', spans: [[at(SPRUCE, -3), at(SPRUCE, 5), at(TAPIO, -2), at(TAPIO, 3)], [WAKE - 1, WAKE + 2, at(CLOUD, 10), at(HOME, 1)]], play: b => { b.sweep('harp', b.i > at(LAKE, 12) && b.i < END ? 1 : 2, -12, 0.15); b.add('harp', b.chord.bass + b.up, 0, 0, 0.2); } },
  { name: 'clarinet', spans: [[at(SPRUCE, 4), at(SPRUCE, 9), at(LAKE, -3), at(LAKE, 4)]], play: b => b.tune('clarinet', SPRUCES, 0, 0.24) },
  { name: 'cellos, short', spans: [[at(SPRUCE, 10), at(SPRUCE, 22), at(TAPIO, -4), at(TAPIO, 0)], [WAKE + 4, WAKE + 14, FADES, END]], play: b => [0, 12, 7, 12, 0, 12, 7, 12].forEach((n, j) => b.add('spicc', b.chord.bass + 12 + n + b.up, j / 8, 0, j % 4 ? 0.12 : 0.19)) },
  { name: 'violas', spans: [[at(SPRUCE, 15), at(LAKE, 4), at(CLOUD, 8), at(HOME, 1)]], play: b => b.chordOn('viola', 0, 0.17) },
  { name: 'violins', spans: [[at(LAKE, -4), at(LAKE, 8), at(TAPIO, -4), at(TAPIO, 2)], [WAKE - 2, WAKE + 6, at(CLOUD, 8), at(HOME, 1)]], play: b => b.chordOn('violin', b.i >= END || climbs(b.i) ? 12 : 0, 0.15) },
  { name: 'flute over the water', spans: [[at(LAKE, 2), at(LAKE, 8), at(TAPIO, -4), at(TAPIO, 2)]], play: b => b.tune('flute', WATER, 0, 0.21) },
  { name: 'horn, humming the great tune', spans: [[at(LAKE, 14), at(LAKE, 22), at(TAPIO, -3), at(TAPIO, 1)]], play: b => b.tune('horn', THEME, -24, 0.24) },
  { name: 'trembling violins', spans: [[at(TAPIO, -3), at(TAPIO, 3), WAKE, WAKE + 6], [SKY - 8, SKY - 1, BURST, BURST], [HOLD, HOLD + 2, LIFTS, LIFTS], [RISES, RISES + 2, HEAVEN, HEAVEN]], play: b => b.chordOn('trem', b.i > WAKE + 8 ? 12 : 0, b.i > WAKE + 8 ? 0.2 : 0.11, b.chord.notes.slice(0, 2)) },
  { name: 'drops in the dark', spans: [[at(TAPIO, 0), at(TAPIO, 2), WAKE, WAKE + 3]], play: b => { b.add('chime', [86, 83, 88, 85][b.k % 4], 0.375, 0, 0.06); if (b.k % 2) b.add('glock', [90, 85][(b.k >> 1) % 2], 0.875, 0, 0.05); } },
  { name: 'old song', spans: [[WAKE, WAKE + 3, at(FOX, -3), at(FOX, 1)]], play: b => { b.tune('horn', OLD, -12, 0.24); b.tune('clarinet', OLD, 0, 0.17); b.tune('violin', OLD, 0, 0.17); } },
  { name: 'violins, short', spans: [[at(TAPIO, 24), at(FOX, 6), FADES, END]], play: b => SWEEP.forEach((n, j) => b.add('spicv', b.ladder[n] + b.up, j / 8, 0, j % 4 ? 0.1 : 0.16)) },
  { name: 'great tune', rests: 'dark', spans: [[at(FOX, -1), at(FOX, 4), FADES, at(CLOUD, 2)]], play: b => { b.tune('violinf', b.tuneNow, 0, climbs(b.i) ? 0.25 : 0.3); b.tune('violin', b.tuneNow, big(b.i) || climbs(b.i) ? -12 : 0, 0.18); } },
  { name: 'answer from below', rests: 'climb', spans: [[at(FOX, 8), at(FOX, 12), FADES, at(CLOUD, 2)]], play: b => { b.tune('horn', UNDER, 0, 0.24); b.tune('cello', UNDER, 0, 0.2); } },
  { name: 'flutes on top', rests: 'climb', spans: [[at(FOX, 16), at(FOX, 22), FADES, at(CLOUD, 1)]], play: b => { b.tune('flute', b.tuneNow, big(b.i) ? 0 : 12, 0.15); if (b.i >= BURST && !big(b.i)) b.tune('violinf', THEME, 12, 0.14); } },
  { name: 'low brass', rests: 'dark', spans: [[at(FOX, 4), at(FOX, 18), FADES, at(CLOUD, 1)]], play: b => { b.add('tuba', b.chord.bass + b.up, 0, 0.8, 0.2); b.chordOn('trombone', -12, 0.14); } },
  // Kept back for this moment
  { name: 'choir', spans: [[BURST, BURST, FADES, at(CLOUD, 9)]], play: b => {
    const voice = b.i >= END ? 'choir-oo' : 'choir-ah', v = b.i >= END ? 0.13 : climbs(b.i) ? 0.1 + 0.02 * climbed(b.i) : holy(b.i) ? 0.24 : big(b.i) ? 0.2 : 0.16;
    b.chordOn(voice, 0, v);
    if (b.i < END) b.chordOn(voice, -12, v * 0.8, b.chord.notes.slice(0, 2));
    if (big(b.i) || climbs(b.i)) b.tune(voice, b.tuneNow, -12, holy(b.i) ? 0.27 : big(b.i) ? 0.2 : 0.13);
  } },
  { name: 'trumpets', rests: 'climb', spans: [[BURST, BURST, FADES, END]], play: b => { b.tune('trumpet', b.tuneNow, big(b.i) ? -12 : 0, big(b.i) ? 0.24 : 0.17); if (big(b.i)) { if (!holy(b.i)) b.tune('trumpet', b.tuneNow, 0, 0.08); b.tune('horn', b.tuneNow, -24, 0.24); } } },
  { name: 'French horns, soaring', rests: 'dark', spans: [[BURST, BURST, FADES, at(CLOUD, 1)]], play: b => climbs(b.i) ? b.tune('soar', CLIMB, -12, 0.15 + 0.03 * climbed(b.i)) : b.tune('soar', SOAR, 0, holy(b.i) ? 0.36 : big(b.i) ? 0.3 : 0.26) },
  // High and soft, far above everything: voices and violins like light
  { name: 'heaven', rests: 'climb', spans: [[BURST, BURST, FADES, at(CLOUD, 6)]], play: b => { b.chordOn('heaven', 12, holy(b.i) ? 0.34 : big(b.i) ? 0.26 : 0.2); if (holy(b.i)) b.tune('heaven', HEAVENLY, -12, 0.3); } },
  { name: 'bells', rests: 'climb', spans: [[BURST, BURST, END, END + 2]], play: b => { if (b.k % 2 === 0 || big(b.i)) b.add('bells', b.chord.notes[0] + b.up, 0, 0, 0.2); if (big(b.i)) b.add('bells', b.chord.notes[2] + b.up, 0.5, 0, 0.13); } },
  { name: 'glockenspiel', rests: 'climb', spans: [[BURST, BURST + 4, END, END + 4]], play: b => b.sweep('glock', big(b.i) ? 1 : 2, 24, 0.045) },
  { name: 'chimes on the cloud', spans: [[END - 2, END + 2, at(CLOUD, 10), at(HOME, 1)]], play: b => { b.add('chime', b.ladder[[4, 2, 3, 1][b.k % 4]] + 12 + b.up, 0.25, 0, 0.17); b.add('chime', b.ladder[[2, 4, 1, 3][b.k % 4]] + 12 + b.up, 0.625, 0, 0.1); } },
  { name: 'last echo of the great tune', spans: [[END, END + 2, at(CLOUD, 10), at(HOME, 1)]], play: b => b.add('flute', [83, 81, 86, 85, 79, 78, 83, 81][b.k % 8] + b.up, 0, 0.9, 0.12) },
  // Drums
  { name: 'boom and clap', spans: [[-9, -9, END - 1, END + 1], [at(HOME, -1), at(HOME, 1), HOME_ROW, HOME_ROW]], play: b => { const strong = b.i >= WAKE && b.i < END; b.add('boom-1', 0, 0, 0, strong ? 0.5 : 0.36); b.add('clap-1', 0, CLAP, 0, strong ? 0.17 : 0.11); } },
  { name: 'frame drum', spans: [[at(SPRUCE, 0), at(SPRUCE, 10), at(TAPIO, -4), at(TAPIO, 0)], [WAKE + 6, WAKE + 14, END - 1, END + 1]], play: b => { b.add('frame-c', 0, 0.25, 0, 0.07); b.add(b.k % 2 ? 'frame-a' : 'frame-b', 0, 0.375, 0, 0.1); b.add('frame-c', 0, 0.75, 0, 0.09); b.add('frame-c', 0, 0.875, 0, 0.06); } },
  { name: 'timpani', spans: [[WAKE, WAKE + 1, FADES, END]], play: b => { const root = b.chord.bass + b.up + (b.chord.bass < 40 ? 12 : 0); b.add('timp', root, 0, 0, 0.3); if (b.i >= STARTS[FOX]) { b.add('timp', root, 0.75, 0, 0.14); b.add('timp', root, 0.875, 0, 0.19); } } },
  { name: 'great drum', spans: [[at(FOX, 0), at(FOX, 12), FADES, END]], play: b => { b.add('bdrum', 0, 0, 0, big(b.i) ? 0.42 : 0.32); if (b.i >= BURST) b.add('bdrum', 0, 0.5, 0, 0.18); } },
  { name: 'shaker', spans: [[at(LAKE, 10), at(LAKE, 24), at(TAPIO, -4), at(TAPIO, 0)], [at(FOX, 2), at(FOX, 14), FADES, END]], play: b => { for (let j = 1; j < 8; j += 2) b.add('shaker', 0, j / 8, 0, 0.06); } },
  // Every scene has its own high point, shortly before the next one begins
  { name: 'high points', spans: [[7, 9, 10, at(SPRUCE, 1)], [at(SPRUCE, 18), at(SPRUCE, 24), at(LAKE, -1), at(LAKE, 1)], [at(LAKE, 25), at(LAKE, 31), at(TAPIO, -2), at(TAPIO, 0)], [at(TAPIO, 24), at(TAPIO, 32), at(FOX, -1), at(FOX, 1)]], play: b => {
    const p = placeAt(b.i), song = [FOLK, SPRUCES, WATER, OLD][p] ?? THEME, low = p === LAKE ? -12 : 0;
    b.tune('violinf', song, low, 0.17);
    b.tune('cello', song, low - 12, 0.13);
    if (p) b.tune('horn', song, low - 12, 0.12);
    b.add('bdrum', 0, 0, 0, p ? 0.2 : 0.1);
  } },
  // The black bar, and the climb to the peak
  { name: 'low voices before the dark', spans: [[SKY - 6, SKY - 1, BURST, BURST]], play: b => { b.chordOn('choir-oo', -12, 0.13); b.chordOn('choir-oo', 0, 0.09, b.chord.notes.slice(0, 2)); } },
  { name: 'rising runs', spans: [[SKY - 4, SKY - 1, BURST, BURST], [HOLD, HOLD + 2, LIFTS, LIFTS], [RISES, RISES + 2, HEAVEN, HEAVEN]], play: b => { const up = b.i === LIFTS - 1 || b.i === HEAVEN - 1 || b.i === SKY; SWEEP.forEach((_, j) => { const n = b.ladder[j % 5] + (j > 4 ? 12 : 0) + (up ? 12 : 0) + b.up; b.add('spicv', n, j / 8, 0, 0.12 + j * 0.012); b.add('harp', n, j / 8 + 0.0625, 0, 0.12 + j * 0.01); }); for (let j = 0; j < (up ? 8 : 4); j++) b.add('bdrum', 0, j / (up ? 8 : 4), 0, 0.12 + j * 0.02); } },
];
/** The black bar on top of the pulse: everything rolls, grows and runs straight into the burst. */
function dark(): Note[] {
  const out: Note[] = [], grow = (voice: string, midi: number, v: number, at = 0) => out.push({ voice, midi, at, long: 0.99 - at, v, grow: true });
  for (const n of [57, 61, 64, 69]) grow('choir-ah', n, 0.24);
  for (const n of [81, 85, 88]) grow('trem', n, 0.24);
  for (const n of [45, 57, 61]) grow('trombone', n, 0.3);
  grow('timproll', 45, 0.75);
  grow('swell', 0, 0.8);
  return out;
}
export function level(spans: Span[], i: number) {
  let most = 0;
  for (const [from, full, until, gone] of spans) if (i >= from && i < gone) most = Math.max(most, Math.min(1, full > from ? (i - from + 1) / (full - from + 1) : 1, gone > until ? (gone - i) / (gone - until + 1) : 1));
  return most;
}
// Single moments, by bar.
const MOMENTS: [number, string, number, number, number, number, boolean?][] = [ // bar, voice, note, at, long, how loud, growing
  [at(LAKE, 0), 'cranes', 0, 0, 0, 0.32], [at(SPRUCE, -1), 'swell', 0, 0, 0.97, 0.2, true], [at(LAKE, -2), 'swell', 0, 0, 1.97, 0.3, true], [at(TAPIO, -4), 'swell', 0, 0, 1.97, 0.34, true], [at(TAPIO, -2), 'shimmer', 0, 0, 0, 0.3], [at(TAPIO, 0), 'gong', 0, 0, 0, 0.22],
  [WAKE - 3, 'timproll', 47, 0, 2.9, 0.16], [WAKE - 3, 'swell', 0, 0.4, 0, 0.3], [WAKE, 'shimmer', 0, 0, 0, 0.3], [WAKE, 'bdrumf', 0, 0, 0, 0.4],
  [at(FOX, -2), 'timproll', 45, 0, 1.9, 0.18], [at(FOX, -3), 'swell', 0, 0.5, 0, 0.26], [at(FOX, 0), 'shimmer', 0, 0, 0, 0.4], [at(FOX, 16), 'shimmer', 0, 0, 0, 0.3],
  [BURST, 'gong', 0, 0, 0, 0.45], [BURST, 'bdrumf', 0, 0, 0, 0.9], [BURST, 'shimmer', 0, 0, 0, 0.4],
  [SKY - 4, 'timproll', 45, 0, 3.97, 0.45, true], [SKY - 2, 'swell', 0, 0, 1.97, 0.45, true],
  [HOLD + 2, 'timproll', 45, 0, 1.97, 0.5, true], [HOLD + 2, 'swell', 0, 0, 1.97, 0.55, true],
  [RISES + 1, 'timproll', 47, 0, 2.97, 0.55, true], [RISES + 2, 'swell', 0, 0, 1.97, 0.65, true], [HEAVEN, 'gong', 0, 0, 0, 0.55], [HEAVEN, 'bdrumf', 0, 0, 0, 1], [HEAVEN, 'shimmer', 0, 0, 0, 0.45], [HEAVEN + 4, 'bdrumf', 0, 0, 0, 0.65], [HEAVEN + 8, 'bdrumf', 0, 0, 0, 0.8], [HEAVEN + 8, 'gong', 0, 0, 0, 0.4],
  [LIFTS, 'gong', 0, 0, 0, 0.5], [LIFTS, 'bdrumf', 0, 0, 0, 0.9], [LIFTS + 4, 'bdrumf', 0, 0, 0, 0.6], [FADES, 'gong', 0, 0, 0, 0.4], [FADES, 'bdrumf', 0, 0, 0, 0.5],
  ...FLARES.map((i): [number, string, number, number, number, number] => [i, 'crash', 0, 0, 0, i === HEAVEN ? 0.75 : i === LIFTS ? 0.7 : i === BURST ? 0.65 : 0.42]),
];
/** One long crescendo from the first step to heaven. No scene begins softer than the one before it ended. */
function shape(i: number) {
  if (i >= FADES) return 1;
  if (i >= HEAVEN) return i < HEAVEN + 8 ? 1.34 : 1.38;
  if (i >= RISES) return 1.04 + (i - RISES) * 0.045; // it starts softer than the peak before it, so that it has somewhere to go
  if (i >= LIFTS) return 1.24;
  if (i >= HOLD) return 1.1 + (i - HOLD) * 0.02;
  if (i >= SKY) return i >= BURST ? 1.16 : 1;
  if (i >= STARTS[FOX]) return 1 + 0.1 * ((i - STARTS[FOX]) / (SKY - STARTS[FOX])) ** 1.3;
  if (i < 0) return 0.9;
  return 0.9 + 0.1 * i / STARTS[FOX];
}
/** All notes of one bar. The longer the player's streak, the more the orchestra gives. */
export function bar(i: number, times = 1): Note[] {
  if (i >= HOME_ROW) return [];
  const out: Note[] = [], place = placeAt(i), k = i - STARTS[place], up = key(i), chord = chordAt(i), m = i >= BURST && i < END ? i >= HEAVEN + 8 ? (i - HEAVEN) % 4 + 4 : (i - (i >= HEAVEN ? HEAVEN : i >= LIFTS ? LIFTS : BURST)) % 8 : ((k % 8) + 8) % 8;
  const ladder = [...chord.notes, chord.notes[0] + 12, chord.notes[1] + 12], climb = climbs(i), tuneNow = holy(i) ? HEAVENLY : big(i) ? PEAK : climb ? CLIMB : THEME, grand = shape(i), breath = 0.88 + 0.12 * Math.sin((m / 8) * Math.PI); // every phrase swells and rests
  for (const layer of LAYERS) {
    const v = level(layer.spans, i);
    if (v <= 0.02 || (layer.rests && (i === SKY || (climb && layer.rests === 'climb')))) continue;
    const add = (voice: string, midi: number, when: number, long: number, loud: number) => { out.push({ voice, midi, at: when, long, v: loud * v * (long ? breath : 1) * (DRUM.test(voice) ? Math.max(1, grand) : grand) }); };
    layer.play({
      i, k: Math.max(0, k), left: PLACES[place].strips - k, m, chord, up, ladder, v, add, tuneNow,
      chordOn: (voice, shift, loud, notes = chord.notes) => { for (const n of notes) add(voice, n + shift + up, -0.03, 0.95, loud); },
      tune: (voice, all, shift, loud) => { const now = all[m]; now.forEach((n, j) => { if (n) add(voice, n + shift + up, j / now.length - 0.02, 0.98 / now.length, loud); }); },
      sweep: (voice, every, shift, loud) => SWEEP.forEach((n, j) => { if (j % every === 0) add(voice, ladder[n] + shift + up, j / 8, 0, j % 2 ? loud * 0.65 : loud); }),
    });
  }
  for (const [when, voice, midi, a, long, v, grow] of MOMENTS) if (when === i) out.push({ voice, midi, at: a, long, v, grow });
  if (i === SKY) out.push(...dark());
  return [...out, ...gifts(i, times)];
}
/** What the orchestra gives on top for a long streak. This is played live. It comes together with boom and clap, never between them: it carries the player, and does not play against them. */
export function gifts(i: number, times: number): Note[] {
  const out: Note[] = [], place = placeAt(i);
  if (i < 0 || place >= CLOUD || i === SKY) return out;
  const up = key(i), chord = chordAt(i), ladder = [...chord.notes, chord.notes[0] + 12, chord.notes[1] + 12];
  if (times > 1) for (const [at, n] of [[0, 0], [0, 2], [CLAP, 1]]) out.push({ voice: 'harp', midi: ladder[n] + up, at, long: 0, v: 0.05 });
  if (times > 2) out.push({ voice: 'violin', midi: chord.notes[2] + 12 + up, at: -0.03, long: 0.95, v: 0.06 });
  if (times > 3) out.push({ voice: 'glock', midi: ladder[2] + 24 + up, at: 0, long: 0, v: 0.012 });
  return out;
}
/** The last chord, when the door opens. at and long in seconds. */
export const LAST: Note[] = [...[50, 57, 62, 66, 69, 74].map((n, j) => ({ voice: 'harp', midi: n, at: j * 0.09, long: 0, v: 0.26 })), ...[74, 78, 81, 86].map((n, j) => ({ voice: 'kantele', midi: n, at: 0.55 + j * 0.13, long: 0, v: 0.3 })),
  { voice: 'cello', midi: 50, at: 0, long: 2.6, v: 0.24 }, { voice: 'bass', midi: 38, at: 0, long: 2.6, v: 0.3 }, { voice: 'viola', midi: 62, at: 0, long: 2.6, v: 0.14 }, { voice: 'violin', midi: 66, at: 0, long: 2.6, v: 0.12 }, { voice: 'fiddle', midi: 74, at: 0.6, long: 2, v: 0.2 }];
