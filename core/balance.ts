// Every number that shapes how the game feels. Time is counted in bars: one bar, one strip of forest.
// A bar has two beats. BOOM (0.0): the forest has moved. CLAP (0.5): you move. Then the strip is crossed.
// Later there are mushrooms between the strips as well. Those are reached by moving on the boom.
export const LANES = 5;
export const CLAP = 0.5, CROSS = 0.75, BETWEEN = 0.25; // all on the grid of the music
export const SLIDE = 0.17; // the strips glide just before the boom and land on it
export const MOVE_BARS = 0.12;
export const ON_CLAP = 0.12, PERFECT = 0.055;
export const STARS = [0.1, 0.2, 0.4, 0.65, 0.9]; // the share of all mushrooms it takes. Coming home is always worth one
export const CALM = 3; // open strips at the start of every place
export const STREAKS = [10, 24, 44]; // what it takes for x2, x3 and x4
export const FREE_STRIPS = 4; // how long the forest steps aside for the jacket

export type Place = {
  key: string; name: string; line: string; hint: string; worth: number; bpm: number; strips: number;
  moving: number; swing: number; between: number; reach2: number; extra: number; floating?: boolean;
};
// One run, start to end, about five minutes, built like an opera: calm, wonder, joy, awe, euphoria, the climax, peace, home.
// One evening in September: mushroom time, golden birches, and nights dark enough for northern lights again.
export const PLACES: Place[] = [
  { key: 'birch', name: 'The birch wood', line: 'Out for mushrooms, and back before supper.', hint: 'Run through the gaps', worth: 1, bpm: 88, strips: 28, moving: 0, swing: 0, between: 0, reach2: 0, extra: 1.6 },
  { key: 'spruce', name: 'The spruce wood', line: 'Did the trees just move?', hint: 'Boom: the forest moves. Clap: you move.', worth: 2, bpm: 92, strips: 32, moving: 0.6, swing: 0, between: 0, reach2: 0, extra: 0.9 },
  { key: 'lake', name: 'The lake', line: 'The water carries me.', hint: 'Mushrooms between the strips: move on the boom too', worth: 3, bpm: 96, strips: 36, moving: 0.35, swing: 0, between: 0.5, reach2: 0, extra: 0.7 },
  { key: 'tapio', name: "Tapio's forest", line: 'Shh. It is listening.', hint: '', worth: 4, bpm: 100, strips: 36, moving: 0.6, swing: 0.4, between: 0.3, reach2: 0, extra: 0.5 },
  { key: 'fox', name: 'The fox fires', line: 'Follow the fox.', hint: '', worth: 5, bpm: 108, strips: 36, moving: 0.8, swing: 0.3, between: 0.7, reach2: 0.1, extra: 0.4 },
  { key: 'himmeli', name: 'The sky opens', line: '', hint: '', worth: 6, bpm: 116, strips: 40, moving: 0.9, swing: 0.4, between: 0.85, reach2: 0.2, extra: 0.3 },
  { key: 'cloud', name: 'On a cloud', line: 'Just float.', hint: '', worth: 5, bpm: 72, strips: 16, moving: 0, swing: 0, between: 0.5, reach2: 0, extra: 0, floating: true },
  { key: 'home', name: 'Home', line: 'The same evening. The same birches.', hint: '', worth: 1, bpm: 80, strips: 12, moving: 0, swing: 0, between: 0, reach2: 0, extra: 2 },
];
export const [BIRCH, SPRUCE, LAKE, TAPIO, FOX, HIMMELI, CLOUD, HOME] = PLACES.keys();
export const STARTS = PLACES.map((_, p) => PLACES.slice(0, p).reduce((n, q) => n + q.strips, 0));
export const HOME_ROW = STARTS[HOME] + PLACES[HOME].strips;
export const WAKES = STARTS[TAPIO] + 12; // the bar in which the old forest wakes up
export const LIFTS = STARTS[HIMMELI] + 20; // the music goes up a whole tone here
export const placeAt = (row: number) => Math.max(0, STARTS.findLastIndex(s => row >= s));
/** Places flow into each other. Near a border this tells the two of them, and how far over it is, 0 to 1. */
const FLOW = 6;
export function blend(at: number) {
  const p = placeAt(at), into = at - STARTS[p], left = PLACES[p].strips - into, soft = (t: number) => t * t * (3 - 2 * t);
  if (p > 0 && into < FLOW) return { from: p - 1, to: p, t: soft(0.5 + into / FLOW / 2) };
  if (p < PLACES.length - 1 && left < FLOW) return { from: p, to: p + 1, t: soft(0.5 - left / FLOW / 2) };
  return { from: p, to: p, t: 0 };
}
// The more mushrooms in a row, the faster she runs, and the music with her. One miss, and it is a calm run again.
export const FASTER = 0.2, FULL_SPEED = 60; // how much faster at most, and the streak it takes
export const pace = (streak: number, row: number) => placeAt(row) >= CLOUD ? 1 : 1 + FASTER * Math.min(1, streak / FULL_SPEED);
export const barSeconds = (row: number, speed = 1) => { const b = blend(row); return 120 / ((PLACES[b.from].bpm + (PLACES[b.to].bpm - PLACES[b.from].bpm) * b.t) * speed); };
