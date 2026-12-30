// Every number that shapes how the game feels. Time is counted in bars: one bar, one strip of forest.
// A bar has two beats. BOOM (0.0): the forest has moved. CLAP (0.5): you move. Then the strip is crossed.
// Later there are mushrooms between the strips as well. Those are reached by moving on the boom.
export const LANES = 5;
export const CLAP = 0.5, CROSS = 0.75, BETWEEN = 0.25; // all on the grid of the music
export const SLIDE = 0.17; // the strips glide just before the boom and land on it
export const MOVE_BARS = 0.12;
export const ON_CLAP = 0.12, PERFECT = 0.055;
export const STARS = [0.1, 0.25, 0.5, 0.7, 0.9]; // the share of all mushrooms it takes. Coming home is always worth one
export const CALM = 3; // open strips at the start of every place
export const STREAKS = [10, 24, 44]; // what it takes for x2, x3 and x4
export const MISSES = 2; // this many misses in a row end the streak. One alone only costs its own mushroom
export const FREE_STRIPS = 4; // how long the forest steps aside for the jacket

export type Place = {
  key: string; name: string; line: string; hint: string; worth: number; strips: number;
  moving: number; swing: number; between: number; reach2: number; extra: number; floating?: boolean;
};
// One run, start to end, about four minutes, built like an opera: calm, wonder, joy, awe, euphoria, the climax, peace, home.
// One evening in September: mushroom time, golden birches, and nights dark enough for northern lights again.
export const PLACES: Place[] = [
  { key: 'birch', name: 'The birch wood', line: 'Out for mushrooms, and back before supper.', hint: 'Run through the gaps', worth: 1, strips: 12, moving: 0, swing: 0, between: 0, reach2: 0, extra: 1.6 },
  { key: 'spruce', name: 'The spruce wood', line: 'Did the trees just move?', hint: 'Boom: the forest moves. Clap: you move.', worth: 2, strips: 28, moving: 0.6, swing: 0, between: 0, reach2: 0, extra: 0.9 },
  { key: 'lake', name: 'The lake', line: 'The water carries me.', hint: 'Mushrooms between the strips: move on the boom too', worth: 3, strips: 36, moving: 0.35, swing: 0, between: 0.5, reach2: 0, extra: 0.7 },
  { key: 'tapio', name: "Tapio's forest", line: 'Shh. It is listening.', hint: '', worth: 4, strips: 36, moving: 0.6, swing: 0.4, between: 0.3, reach2: 0, extra: 0.5 },
  { key: 'fox', name: 'The fox fires', line: 'Follow the fox.', hint: '', worth: 5, strips: 36, moving: 0.8, swing: 0.3, between: 0.7, reach2: 0.1, extra: 0.4 },
  { key: 'himmeli', name: 'The sky opens', line: '', hint: '', worth: 5, strips: 26, moving: 0, swing: 0, between: 1, reach2: 0, extra: 0 },
  { key: 'cloud', name: 'On a cloud', line: 'Just float.', hint: '', worth: 5, strips: 14, moving: 0, swing: 0, between: 0.5, reach2: 0, extra: 0, floating: true },
  { key: 'home', name: 'Home', line: 'The same evening. The same birches.', hint: '', worth: 1, strips: 10, moving: 0, swing: 0, between: 0, reach2: 0, extra: 2 },
];
export const [BIRCH, SPRUCE, LAKE, TAPIO, FOX, HIMMELI, CLOUD, HOME] = PLACES.keys();
export const STARTS = PLACES.map((_, p) => PLACES.slice(0, p).reduce((n, q) => n + q.strips, 0));
export const HOME_ROW = STARTS[HOME] + PLACES[HOME].strips;
export const WAKES = STARTS[TAPIO] + 12; // the bar in which the old forest wakes up
// The climax, bar by bar. SKY: everything goes black and silent, only a heartbeat. BURST: the explosion, the fox is the sky.
// HOLD: the whole world holds its breath and climbs. LIFTS: the peak, up a whole tone. FADES: it lets go, into the cloud.
export const SKY = STARTS[HIMMELI], BURST = SKY + 4, HOLD = BURST + 8, LIFTS = BURST + 12, FADES = LIFTS + 8;
export const placeAt = (row: number) => Math.max(0, STARTS.findLastIndex(s => row >= s));
/** Places flow into each other. Near a border this tells the two of them, and how far over it is, 0 to 1. */
const FLOW = (border: number) => (border === HIMMELI ? 0 : border === CLOUD ? 2 : 6); // the dark comes at once, and the peak stays whole to its end
export function blend(at: number) {
  const p = placeAt(at), into = at - STARTS[p], left = PLACES[p].strips - into, soft = (t: number) => t * t * (3 - 2 * t);
  const before = FLOW(p), after = FLOW(p + 1);
  if (p > 0 && into < before) return { from: p - 1, to: p, t: soft(0.5 + into / before / 2) };
  if (p < PLACES.length - 1 && left < after) return { from: p, to: p + 1, t: soft(0.5 - left / after / 2) };
  return { from: p, to: p, t: 0 };
}
// The tempo is the same for everybody: it grows from the first step to the open sky, rests on the cloud, and walks home.
// So every bar can be composed. [bar, beats a minute], and an even line from one to the next.
export const TEMPO = [[0, 92], [STARTS[SPRUCE], 96], [STARTS[LAKE], 102], [STARTS[TAPIO], 108], [STARTS[FOX], 118], [SKY - 3, 128], [SKY, 84], [BURST - 0.01, 84], [BURST, 126], [HOLD, 126], [LIFTS, 132], [FADES, 132], [STARTS[CLOUD] + 2, 72], [STARTS[HOME], 74], [STARTS[HOME] + 3, 80]];
export function bpm(row: number) {
  const n = TEMPO.findIndex(([r]) => r > row);
  if (n <= 0) return TEMPO.at(n)![1];
  const [r0, b0] = TEMPO[n - 1], [r1, b1] = TEMPO[n];
  return b0 + (b1 - b0) * (row - r0) / (r1 - r0);
}
export const barSeconds = (row: number) => 120 / bpm(row);
// The climax is there to be watched: no trees in the way, and in these bars the sky flares up, on a crash cymbal.
export const FLARES = [BURST, BURST + 4, LIFTS, LIFTS + 4, FADES];
// Its mushrooms stand where the tune wants them, not evenly. From the burst on: is there one in between, is there one in the strip
export const SKY_MUSHROOMS = [[0, 0], [0, 1], [1, 1], [0, 1], [0, 1], [1, 1], [0, 0], [1, 1], [0, 1], [0, 0], [0, 1], [0, 0], [1, 1], [1, 1], [0, 1], [1, 1], [1, 1], [1, 1], [0, 1], [1, 1], [0, 1], [0, 0]];
