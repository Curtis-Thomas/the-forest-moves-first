import test from 'node:test';
import assert from 'node:assert/strict';
import { CALM, CLOUD, HOME, HOME_ROW, LANES, PLACES, STARTS, TAPIO, barSeconds, pace, placeAt } from '../core/balance.ts';
import { play } from '../core/bot.ts';
import { advance, glide, isFree, newRun, share, side, stars, whole } from '../core/run.ts';
const perfect = { late: 0, shaky: 0, misread: 0 };

test('both lines lead home without a stumble, in 300 forests', () => {
  for (let seed = 1; seed <= 300; seed++) for (const line of ['safe', 'risky'] as const) {
    const r = play(seed, { line, ...perfect });
    assert.equal(r.stumbles, 0, `seed ${seed}, ${line}`);
    assert.equal(r.over, true);
    if (line === 'risky') for (let p = 0; p < PLACES.length; p++) assert.equal(share(r, p), 1, `seed ${seed}: a mushroom out of reach`);
  }
});
test('strips stand still between booms, and land on the boom for the last time before they are crossed', () => {
  const run = newRun(3);
  for (let i = PLACES[0].strips; i < HOME_ROW; i++) {
    const row = run.rows(i);
    for (const at of [i, i + 0.3, i + 0.75]) assert.equal(Math.abs(glide(row, at)), 0);
    for (let b = 1; b < 5; b++) assert.equal(glide(row, i - b), glide(row, i - b + 0.8), 'moved between two booms');
    if (row.motion !== 'still') for (let b = 1; b < 5; b++) assert.equal(Math.abs(glide(row, i - b) - glide(row, i - b + 1)), 1, 'a moving strip moves one lane on every boom');
  }
});
test('nothing moves in the first place, on the cloud and near home, and every place starts open', () => {
  for (let seed = 1; seed < 50; seed++) {
    const run = newRun(seed);
    for (let i = 0; i < HOME_ROW; i++) if ([0, CLOUD, HOME].includes(placeAt(i))) { assert.equal(run.rows(i).motion, 'still'); if (placeAt(i) === CLOUD) assert.ok(run.rows(i).open.every(Boolean)); }
    for (let p = 0; p < PLACES.length; p++) for (let k = 0; k < CALM; k++) assert.ok(run.rows(STARTS[p] + k).open.every(Boolean));
  }
});
test('nobody leaves the field, and only a move on the beat counts', () => {
  const run = newRun(1);
  for (let i = 0; i < 9; i++) side(run, 1);
  assert.equal(run.lane, LANES - 1);
  assert.equal(side(run, 1), null);
  for (const [late, said] of [[0, 'perfect'], [0.1, 'good'], [0.2, 'off']] as const) {
    const r = newRun(1), i = Array.from({ length: PLACES[0].strips }, (_, k) => k).find(k => r.rows(k).mushroom.some((m, l) => m && l !== 2))!;
    advance(r, i - 0.1);
    r.lane = 2; r.from = 2;
    advance(r, i + 0.5 + late);
    assert.equal(side(r, r.rows(i).mushroom.indexOf(true) > 2 ? 1 : -1), said);
    assert.equal(side(r, 1) === 'perfect', false, 'paid twice');
  }
});
test('nobody ever loses: standing still comes home too, with a star, and the jacket works once', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const a = newRun(seed), seen = advance(a, 999), jackets = seen.filter(e => e.kind === 'jacket');
    assert.equal(seen.at(-1)!.kind, 'home');
    assert.ok(a.stumbles > 5 && stars(whole(a)) >= 1);
    assert.equal(jackets.length, 1);
    assert.ok(placeAt(jackets[0].row) >= TAPIO && isFree(a, jackets[0].row));
    assert.deepEqual(seen.filter(e => e.kind === 'place').map(e => e.row), STARTS);
  }
});
test('a miss ends the streak, and tells how long it was', () => {
  const r = newRun(2);
  r.streak = 30;
  const e = advance(r, 40).find(e => e.kind === 'missed' || e.kind === 'stumble')!;
  assert.ok(e.count! >= 30);
  assert.ok(r.streak < 30);
});
test('a long streak makes the run faster, but never on the cloud', () => {
  assert.equal(pace(0, 10), 1);
  assert.ok(pace(30, 10) > 1.05 && pace(500, 10) <= 1.2001);
  assert.equal(pace(500, STARTS[CLOUD]), 1);
});
test('one run takes about five minutes', () => {
  let s = 0;
  for (let i = 0; i < HOME_ROW; i++) s += barSeconds(i);
  assert.ok(s > 280 && s < 310, String(s));
});
test('a run can start at any place', () => {
  for (let p = 0; p < PLACES.length; p++) assert.equal(advance(newRun(9, p), STARTS[p] + 0.8)[0].kind, 'place');
});
