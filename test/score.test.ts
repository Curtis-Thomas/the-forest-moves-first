import test from 'node:test';
import assert from 'node:assert/strict';
import { BURST, CLOUD, FADES, FLARES, FOX, HEAVEN, HIMMELI, HOLD, HOME, HOME_ROW, LAKE, LIFTS, RISES, SKY, SPRUCE, STARTS, TAPIO, placeAt } from '../core/balance.ts';
import { bar, chordAt, gifts, stringNote } from '../src/score.ts';

const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const DRUMS = /^(boom|clap|frame|bdrum|crash|gong|shimmer|swell|cranes|shaker|timp)/;
const voices = (i: number) => new Set(bar(i).map(n => n.voice)).size;
const much = (i: number) => bar(i).reduce((n, x) => n + x.v * (x.grow ? 0.45 : 1), 0); // what grows from nothing is only loud at its end
const mean = (from: number, to: number) => { let s = 0; for (let i = from; i < to; i++) s += much(i); return s / (to - from); };
test('every note is in the key', () => {
  for (let i = -1; i < HOME_ROW; i++) {
    const up = i < LIFTS || i >= STARTS[HOME] ? 0 : i < HEAVEN ? 2 : 4;
    for (const n of bar(i, 4)) if (!DRUMS.test(n.voice)) assert.ok(D_MAJOR.has((n.midi - up + 120) % 12), `bar ${i}: ${n.voice} ${n.midi}`);
  }
});
test('the nine strings rise from left to right and always fit the harmony, whatever is played together', () => {
  for (let i = 0; i < HOME_ROW; i++) {
    const up = i < LIFTS || i >= STARTS[HOME] ? 0 : i < HEAVEN ? 2 : 4, fits = new Set(chordAt(i).notes.map(n => (n + up) % 12)), five = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(l => stringNote(i, l));
    for (const [l, n] of five.entries()) { assert.ok(fits.has(n % 12), `bar ${i}, string ${l}`); if (l) assert.ok(n > five[l - 1]); }
    assert.ok(five[2] >= 64 && five[6] <= 87 && five[0] >= 55 && five[8] <= 95);
  }
});
test('the orchestra grows, and leaves again', () => {
  const most = (p: number) => Math.max(...Array.from({ length: 12 }, (_, k) => voices(STARTS[p] + k)));
  assert.ok(voices(1) <= 5, 'it begins small');
  assert.ok(most(LAKE) > voices(1));
  assert.ok(voices(STARTS[TAPIO] + 5) < voices(STARTS[TAPIO] - 8), 'the old forest is nearly silent');
  assert.ok(most(FOX) > most(LAKE) && voices(LIFTS) > most(FOX));
  assert.ok(voices(STARTS[CLOUD] + 9) < most(FOX) && voices(HOME_ROW - 1) <= 9);
});
test('birches, spruces and lake: each has a beginning, and a height near its end', () => {
  for (const p of [0, SPRUCE, LAKE]) { const a = STARTS[p], z = STARTS[p + 1]; assert.ok(mean(z - 5, z - 1) > mean(a + 1, a + 5) * 1.25, `place ${p}`); }
});
test('no rest from the fox to the peak: it grows into the dark, through it, and up', () => {
  const f = STARTS[FOX];
  assert.ok(mean(f, f + 9) < mean(f + 9, f + 18) && mean(f + 9, f + 18) < mean(f + 18, f + 27) && mean(f + 18, f + 27) < mean(f + 27, SKY));
  for (let i = f; i < FADES; i++) {
    const n = bar(i);
    assert.ok(n.some(x => x.voice === 'boom-1') && n.filter(x => x.voice === 'deep').length === 8, `the pulse stops in bar ${i}`);
    assert.ok(much(i) > mean(f, f + 9) * 0.75, `bar ${i} is a hole`);
  }
  const black = bar(SKY).filter(n => n.grow);
  assert.ok(black.length > 8 && black.every(n => n.at + n.long > 0.98), 'a gap before the burst');
  for (let i = HOLD + 1; i < LIFTS; i++) assert.ok(much(i) > much(i - 1), `the climb sinks in bar ${i}`);
  for (let i = RISES + 1; i < HEAVEN; i++) assert.ok(much(i) > much(i - 1), `the second climb sinks in bar ${i}`);
  for (let i = 0; i < HOME_ROW; i++) if (i < LIFTS || i >= FADES) assert.ok(much(i) < much(LIFTS), `bar ${i} is louder than the peak`);
  assert.ok(much(RISES) < much(RISES - 1) && mean(HEAVEN, HEAVEN + 8) > mean(LIFTS, RISES) * 1.08 && mean(HEAVEN + 8, FADES) > mean(LIFTS, RISES) * 1.08, 'heaven is the highest of all');
});
test('trumpets, bells and crash cymbals wait for the burst, and boom and clap are there to play to', () => {
  for (let i = 0; i < HOME_ROW; i++) {
    const has = (v: string) => bar(i).some(n => n.voice === v);
    if (i < BURST) for (const v of ['trumpet', 'bells', 'crash']) assert.equal(has(v), false, `${v} in bar ${i}`);
    if (i < SKY) assert.equal(has('choir-ah'), false);
    if (placeAt(i) !== CLOUD) assert.ok(has('boom-1') && has('clap-1'), `bar ${i}`);
  }
});
test('no layer jumps in or out, but for the great moments', () => {
  for (let i = 1; i < HOME_ROW; i++) if (i < SKY || i > STARTS[CLOUD] + 2) assert.ok(Math.abs(voices(i) - voices(i - 1)) <= 7, `bar ${i}: ${voices(i - 1)} to ${voices(i)}`);
});
test('the bass moves more and more: held, twice a bar, then a pulse', () => {
  const deep = (i: number) => bar(i).filter(n => n.voice === 'deep').length;
  assert.deepEqual([deep(20), deep(STARTS[LAKE] + 10), deep(STARTS[FOX] + 10), deep(LIFTS)], [1, 2, 8, 8]);
});
test('every flare of the sky falls on a crash cymbal', () => {
  for (const i of FLARES) assert.ok(placeAt(i) === HIMMELI && bar(i).some(n => n.voice === 'crash'), `bar ${i}`);
});
test('what a streak adds always falls on boom or clap', () => {
  for (let i = 0; i < HOME_ROW; i++) for (const n of gifts(i, 4)) assert.ok(n.long || n.at === 0 || n.at === 0.5, `bar ${i}: ${n.voice} at ${n.at}`);
});
