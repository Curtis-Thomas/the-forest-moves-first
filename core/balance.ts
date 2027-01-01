// Every number that shapes how the game feels. Time is counted in bars, and one bar is one strip of forest.
// A bar has two beats, BOOM (0.0) and CLAP (0.5). Every lane of the path is a string of the kantele, and the better you play, the more
// strings it has: 3, 5, 7 and 9. They are counted from 0 to 8 around the middle one, which is the space bar on every level.
export const LANES = 9, MIDDLE = 4, REACH = [1, 2, 3, 4]; // how many strings there are on each side of the middle one, by level
export const CLAP = 0.5;
export const EASY = 0, NORMAL = 1, HARD = 2, IMPOSSIBLE = 3; // the ways to play. Easy: one string at a time. Impossible begins as full as the climax of Hard
export type Level = 0 | 1 | 2 | 3;
// How close is close enough, in seconds before or after the moment, by level. Hard has the same numbers as the usual judgement of StepMania and
// other dance games (45, 90 and 135 milliseconds). Later than the last one is a miss.
export type Mark = 'perfect' | 'good' | 'bad';
export const JUDGE: Record<Mark, number>[] = [{ perfect: 0.06, good: 0.12, bad: 0.18 }, { perfect: 0.05, good: 0.1, bad: 0.16 }, { perfect: 0.045, good: 0.09, bad: 0.135 }, { perfect: 0.04, good: 0.075, bad: 0.1 }];
export const PARTS: Record<Mark, number> = { perfect: 1, good: 0.8, bad: 0.4 }, PICKS: Record<Mark, number> = { perfect: 3, good: 2, bad: 1 }; // what it is worth for the stars, and in mushrooms
export const PHRASE = 4, HEDGE = 0.92; // every fourth bar ends at a gate of trees. What is played on the way there opens it
export const WON = 0.5, CARRY = 12; // a gate that is at least half open is won, and what stood behind it is hers: so many mushrooms, times what the place and the streak are worth
export const COMES = 6; // the gate grows out of the ground this many bars before
export const STARS = [0.1, 0.28, 0.5, 0.7, 0.88]; // the share of all notes it takes. Coming home is always worth one
export const STREAKS = [12, 32, 64]; // notes in a row for x2, x3 and x4
export const MISSES = [4, 3, 2, 2]; // this many misses in a row cost the streak, by level. One alone only costs its own note
export const STRAYS = 5; // so many strings plucked beside the music, one after the other, cost it too, but only on Hard
// The trees come in from both sides when the forest loses its trust. On Easy and Normal it always leaves a way (least), on Hard and Impossible
// it can close for good. It begins full of trust. Every string that is played adds a little, every one
// that is missed takes a little, and so does plucking about. Hard needs a bit more than half of the strings in the long run, Impossible about six of ten.
export const TRUST = [{ hit: 0.08, miss: 0.05, stray: 0, least: 0.3 }, { hit: 0.06, miss: 0.045, stray: 0, least: 0.25 }, { hit: 0.033, miss: 0.033, stray: 0.02, least: 0 }, { hit: 0.0125, miss: 0.0185, stray: 0.009, least: 0 }], RESCUE = 0.4; // what the jacket gives back
export const LOST = 4, FREE_BARS = 8; // after so many misses in a row the jacket is turned, and for so many bars every string is right

export type Place = { key: string; name: string; line: string; hint: string; worth: number; strips: number };
// One run, start to end, about four minutes, built like an opera: calm, wonder, joy, awe, euphoria, the climax, peace, home.
// One evening in September: mushroom time, golden birches, and nights dark enough for northern lights again.
export const PLACES: Place[] = [
  { key: 'birch', name: 'The birch wood', line: 'You play, and the trees listen.', hint: 'Play the string when the mushroom is in the ring', worth: 1, strips: 12 },
  { key: 'spruce', name: 'The spruce wood', line: 'The forest moves first.', hint: 'It closes the way. Your strings open it.', worth: 2, strips: 28 },
  { key: 'lake', name: 'The lake', line: 'The whole lake holds its breath.', hint: 'Two mushrooms side by side: two strings at once', worth: 3, strips: 36 },
  { key: 'tapio', name: "Tapio's forest", line: 'Shh. It is listening.', hint: '', worth: 4, strips: 36 },
  { key: 'fox', name: 'The fox fires', line: 'Follow the fox.', hint: '', worth: 5, strips: 36 },
  { key: 'himmeli', name: 'The sky opens', line: '', hint: '', worth: 5, strips: 39 },
  { key: 'cloud', name: 'On a cloud', line: 'Just float.', hint: '', worth: 5, strips: 14 },
  { key: 'home', name: 'Home', line: 'The same evening. The same birches.', hint: '', worth: 1, strips: 10 },
];
export const [BIRCH, SPRUCE, LAKE, TAPIO, FOX, HIMMELI, CLOUD, HOME] = PLACES.keys();
export const STARTS = PLACES.map((_, p) => PLACES.slice(0, p).reduce((n, q) => n + q.strips, 0));
export const HOME_ROW = STARTS[HOME] + PLACES[HOME].strips;
export const WAKES = STARTS[TAPIO] + 12; // the bar in which the old forest wakes up
// The climax, bar by bar. SKY: one single black bar, and the music grows right through it. BURST: the sun and the moon break free.
// HOLD: everything climbs, without a rest. LIFTS: the peak, up a whole tone, the sky is born. RISES: it climbs once more.
// HEAVEN: the highest of all, up another whole tone, and the birds fly their path. FADES: it lets go, into the cloud.
export const SKY = STARTS[HIMMELI], BURST = SKY + 1, HOLD = BURST + 8, LIFTS = HOLD + 4, RISES = LIFTS + 8, HEAVEN = RISES + 4, FADES = HEAVEN + 12;
export const placeAt = (row: number) => Math.max(0, STARTS.findLastIndex(s => row >= s));
/** Is there a gate at the end of this bar? Every fourth bar until the sky opens, and one last one before the door of the house. */
export const isGate = (row: number) => { const p = placeAt(row); return p <= FOX ? (row - STARTS[p]) % PHRASE === PHRASE - 1 : row === HOME_ROW - 4; };
/** Places flow into each other. Near a border this tells the two of them, and how far over it is, 0 to 1. */
const FLOW = (border: number) => (border === HIMMELI ? 0 : border === CLOUD ? 2 : 6); // the dark comes at once, and the peak stays whole to its end
export function blend(at: number) {
  const p = placeAt(at), into = at - STARTS[p], left = PLACES[p].strips - into, soft = (t: number) => t * t * (3 - 2 * t);
  const before = FLOW(p), after = FLOW(p + 1);
  if (p > 0 && into < before) return { from: p - 1, to: p, t: soft(0.5 + into / before / 2) };
  if (p < PLACES.length - 1 && left < after) return { from: p, to: p + 1, t: soft(0.5 - left / after / 2) };
  return { from: p, to: p, t: 0 };
}
// The tempo is the same for everybody: it grows from the first step to the peak without a rest, floats on the cloud, and walks home.
// So every bar can be composed. [bar, beats a minute], and an even line from one to the next.
export const TEMPO = [[0, 92], [STARTS[SPRUCE], 96], [STARTS[LAKE], 102], [STARTS[TAPIO], 108], [STARTS[FOX], 118], [SKY, 128], [HOLD, 128], [LIFTS, 132], [FADES, 132], [STARTS[CLOUD] + 2, 72], [STARTS[HOME], 74], [STARTS[HOME] + 3, 80]];
export function bpm(row: number) {
  const n = TEMPO.findIndex(([r]) => r > row);
  if (n <= 0) return TEMPO.at(n)![1];
  const [r0, b0] = TEMPO[n - 1], [r1, b1] = TEMPO[n];
  return b0 + (b1 - b0) * (row - r0) / (r1 - r0);
}
export const barSeconds = (row: number) => 120 / bpm(row);
// The climax is there to be watched: no trees in the way, and in these bars the sky flares up, on a crash cymbal.
export const FLARES = [BURST, BURST + 4, LIFTS, LIFTS + 4, HEAVEN, HEAVEN + 4, HEAVEN + 8, FADES];
