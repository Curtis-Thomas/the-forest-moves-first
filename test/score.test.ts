import test from 'node:test';
import assert from 'node:assert/strict';
import { BURST, CLOUD, FADES, FLARES, FOX, HIMMELI, HOLD, HOME, HOME_ROW, LAKE, LIFTS, SKY, STARTS, TAPIO, placeAt } from '../core/balance.ts';
import { bar, leadChord, leadNote } from '../src/score.ts';

const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const DRUMS = /^(boom|clap|frame|bdrum|crash|gong|shimmer|swell|cranes|shaker|timp)/;
const voices = (i: number) => new Set(bar(i).map(n => n.voice)).size;
const black = (i: number) => i >= SKY && i < BURST;
test('every note is in the key, also the ones the player plays', () => {
  for (let i = -1; i < HOME_ROW; i++) {
    const up = i >= LIFTS && i < STARTS[HOME] ? 2 : 0, fits = (m: number) => D_MAJOR.has((m - up + 120) % 12);
    for (const n of bar(i, 4)) if (!DRUMS.test(n.voice)) assert.ok(fits(n.midi), `bar ${i}: ${n.voice} ${n.midi}`);
    if (i >= 0) for (const b of [true, false]) assert.ok(fits(leadNote(i, b)) && leadChord(i, b).length === 3 && leadChord(i, b).every(fits));
  }
});
test('the orchestra grows, and leaves again', () => {
  const most = (p: number) => Math.max(...Array.from({ length: 12 }, (_, k) => voices(STARTS[p] + k)));
  assert.ok(voices(1) <= 5, 'it begins small');
  assert.ok(most(LAKE) > voices(1));
  assert.ok(voices(STARTS[TAPIO] + 5) < voices(STARTS[TAPIO] - 8), 'the old forest is nearly silent');
  assert.ok(most(FOX) > most(LAKE) && voices(BURST) > most(FOX) && voices(LIFTS) > most(FOX));
  assert.ok(voices(STARTS[CLOUD] + 9) < most(FOX) && voices(HOME_ROW - 1) <= 9);
});
test('black: only a heartbeat, then something that grows, then a gap of silence', () => {
  assert.equal(bar(SKY).length, 0);
  for (let i = SKY; i < BURST; i++) for (const n of bar(i, 4)) {
    assert.ok(/^(bdrumf?|harp|chime|choir-oo|trem|timproll|swell)$/.test(n.voice), n.voice);
    if (i === BURST - 1) assert.ok(n.at + n.long <= 0.9, 'something sounds in the gap');
  }
});
test('the held breath is tender, the peak is the fullest of all', () => {
  for (const i of [HOLD, HOLD + 1]) assert.ok(!bar(i, 4).some(n => /^(boom|clap|bdrum|timp|trumpet|crash|spic)/.test(n.voice)));
  const much = (i: number) => bar(i, 4).reduce((n, x) => n + x.v, 0);
  assert.ok(much(HOLD) < much(BURST) * 0.6);
  for (let i = 0; i < HOME_ROW; i++) if (i < LIFTS || i >= FADES) assert.ok(much(i) < much(LIFTS), `bar ${i}`);
});
test('trumpets, bells, crash cymbals and the full choir wait for the burst, and boom and clap are there to run to', () => {
  for (let i = 0; i < HOME_ROW; i++) {
    const has = (v: string) => bar(i).some(n => n.voice === v);
    if (i < BURST) for (const v of ['trumpet', 'bells', 'crash', 'choir-ah']) assert.equal(has(v), false, `${v} in bar ${i}`);
    if (placeAt(i) !== CLOUD && !black(i) && i !== HOLD && i !== HOLD + 1) assert.ok(has('boom-1') && has('clap-1'), `bar ${i}`);
  }
});
test('no layer jumps in or out, but for the great moments', () => {
  for (let i = 1; i < HOME_ROW; i++) if ((i < SKY || i > STARTS[CLOUD] + 2)) assert.ok(Math.abs(voices(i) - voices(i - 1)) <= 7, `bar ${i}: ${voices(i - 1)} to ${voices(i)}`);
});
test('the bass moves more and more: held, twice a bar, then a pulse', () => {
  const deep = (i: number) => bar(i).filter(n => n.voice === 'deep').length;
  assert.deepEqual([deep(20), deep(STARTS[LAKE] + 10), deep(STARTS[FOX] + 10), deep(LIFTS)], [1, 2, 8, 8]);
});
test('every flare of the sky falls on a crash cymbal', () => {
  for (const i of FLARES) assert.ok(placeAt(i) === HIMMELI && bar(i).some(n => n.voice === 'crash'), `bar ${i}`);
});
