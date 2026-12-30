import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD, FOX, HIMMELI, HOME, HOME_ROW, LAKE, LIFTS, STARTS, TAPIO, placeAt } from '../core/balance.ts';
import { bar, leadNote } from '../src/score.ts';

const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const DRUMS = /^(boom|clap|frame|bdrum|crash|gong|shimmer|swell|cranes|shaker|timp)/;
const voices = (i: number) => new Set(bar(i).map(n => n.voice)).size;
test('every note is in the key, also the ones the player plays', () => {
  for (let i = -1; i < HOME_ROW; i++) {
    const up = i >= LIFTS && i < STARTS[HOME] ? 2 : 0;
    for (const n of bar(i, 4)) if (!DRUMS.test(n.voice)) assert.ok(D_MAJOR.has((n.midi - up + 120) % 12), `bar ${i}: ${n.voice} ${n.midi}`);
    if (i >= 0) for (const b of [true, false]) assert.ok(D_MAJOR.has((leadNote(i, b) - up + 120) % 12));
  }
});
test('the orchestra grows to the climax, and leaves again', () => {
  const most = (p: number) => Math.max(...Array.from({ length: 12 }, (_, k) => voices(STARTS[p] + k)));
  assert.ok(voices(2) <= 4, 'it begins small');
  assert.ok(most(LAKE) > voices(6));
  assert.ok(voices(STARTS[TAPIO] + 5) < voices(STARTS[TAPIO] - 8), 'the old forest is nearly silent');
  assert.ok(most(FOX) > most(LAKE) && most(HIMMELI) > most(FOX));
  assert.ok(voices(STARTS[CLOUD] + 10) < most(FOX) && voices(HOME_ROW - 1) <= 7);
});
test('trumpets, bells and crash cymbals wait for the open sky, and boom and clap are always there to run to', () => {
  for (let i = 0; i < HOME_ROW; i++) {
    const has = (v: string) => bar(i).some(n => n.voice === v);
    if (placeAt(i) < HIMMELI) for (const v of ['trumpet', 'bells', 'crash']) assert.equal(has(v), false, `${v} in bar ${i}`);
    if (placeAt(i) !== CLOUD) assert.ok(has('boom-1') && has('clap-1'), `bar ${i}`);
  }
});
test('no layer jumps in or out: the number of voices changes softly, but for the great moments', () => {
  for (let i = 1; i < HOME_ROW; i++) if (![STARTS[HIMMELI], STARTS[CLOUD]].some(s => Math.abs(i - s) < 3)) assert.ok(Math.abs(voices(i) - voices(i - 1)) <= 7, `bar ${i}: ${voices(i - 1)} to ${voices(i)}`);
});
