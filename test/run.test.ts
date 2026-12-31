import test from 'node:test';
import assert from 'node:assert/strict';
import { BURST, FADES, HIMMELI, HOME_ROW, LAKE, LIFTS, PLACES, SKY, STARTS, TAPIO, WINDOW, barSeconds, bpm, placeAt } from '../core/balance.ts';
import { play } from '../core/bot.ts';
import { makeChart, wellFormed } from '../core/chart.ts';
import { advance, isFree, newRun, openness, pluck, share, stars, times, whole } from '../core/run.ts';
const sure = { late: 0, shaky: 0, overlook: 0 };

test('the chart: every bar is written, strings are real, and nobody needs more than three fingers', () => {
  assert.ok(wellFormed());
  for (const gentle of [false, true]) for (const n of makeChart(gentle)) {
    assert.ok(n.lanes.length >= 1 && n.lanes.length <= 3 && n.lanes.every(l => l >= 0 && l < 5) && new Set(n.lanes).size === n.lanes.length, `bar ${n.bar}`);
    if (gentle) assert.ok((n.t * 2) % 1 === 0 && (n.rich || n.lanes.length === 1));
  }
});
test('it is learned step by step: one string, then small runs, then two at once in the lake, three with Tapio', () => {
  const most = (p: number) => Math.max(...makeChart().filter(n => n.place === p && !n.rich).map(n => n.lanes.length));
  assert.deepEqual([0, 1, LAKE, TAPIO].map(most), [1, 1, 2, 3]);
  const first = makeChart()[0].t;
  assert.ok(first >= 2 && first <= 4);
});
test('played well, both ways, everything opens and it is worth five stars', () => {
  for (const rich of [false, true]) {
    const r = play({ rich, ...sure });
    assert.equal(r.over, true);
    for (let p = 0; p < PLACES.length; p++) assert.ok(share(r, p) > 0.999, `place ${p}`);
    assert.equal(stars(whole(r)), 5);
    assert.equal(times(r), 4);
  }
  assert.ok(play({ rich: true, ...sure }).basket > play({ rich: false, ...sure }).basket, 'the rich way is richer');
});
test('nobody ever loses: without one key she comes home too, with a star, and sees every place', () => {
  const r = newRun(), seen = [];
  for (let at = -1; !r.over; at += 0.05) seen.push(...advance(r, at));
  assert.equal(seen.at(-1)!.kind, 'home');
  assert.equal(stars(whole(r)), 1);
  assert.deepEqual(seen.filter(e => e.kind === 'place').map(e => e.row), STARTS);
  assert.equal(seen.filter(e => e.kind === 'jacket').length, 1);
});
test('a fork: the first string decides, the other way closes, and only one of them can be missed', () => {
  for (const rich of [false, true]) {
    const r = newRun(), way = r.notes.filter(n => n.fork >= 0), f = way[0].fork, mine = way.find(n => n.fork === f && n.rich === rich)!;
    advance(r, mine.t);
    assert.ok(pluck(r, mine.lanes[0])!.chose);
    assert.ok(way.filter(n => n.fork === f && n.rich !== rich).every(n => n.closed) && way.filter(n => n.fork === f && n.rich === rich).every(n => !n.closed));
  }
  const r = newRun(1), missed = [];
  for (let at = r.at; at < STARTS[LAKE]; at += 0.05) missed.push(...advance(r, at).filter(e => e.kind === 'missed'));
  assert.equal(missed.length, r.notes.filter(n => n.place === 1 && !n.rich).length);
});
test('a gate opens by what was played on the way to it, whichever way was taken', () => {
  for (const rich of [false, true]) { const r = play({ rich, ...sure }); for (let g = 3; g < SKY; g += 4) assert.equal(openness(r, g - 3, g), 1, `gate ${g}`); }
  const r = newRun();
  advance(r, 999);
  assert.equal(openness(r, 4, 7), 0);
});
test('timing: on the note, near it, beside it, and never twice', () => {
  for (const [late, said] of [[0, 'perfect'], [0.1, 'good'], [-0.1, 'good'], [WINDOW + 0.02, 'stray']] as const) {
    const r = newRun(), n = r.notes[0];
    advance(r, n.t + late);
    assert.equal(pluck(r, n.lanes[0])!.timing, said);
    assert.equal(pluck(r, n.lanes[0])!.timing, 'stray');
  }
  const r = newRun();
  advance(r, r.notes[0].t);
  assert.equal(pluck(r, 0)!.timing, 'stray', 'the wrong string');
});
test('one miss is forgiven, two in a row end the streak, and so does plucking about', () => {
  const r = newRun(0);
  r.streak = 20;
  const lost: number[] = [];
  for (let at = 0; lost.length < 2; at += 0.05) for (const e of advance(r, at)) if (e.kind === 'missed') lost.push(e.lost!);
  assert.deepEqual(lost, [0, 20]);
  const s = newRun();
  s.streak = 20;
  assert.deepEqual([1, 2, 3, 4, 5].map(() => pluck(s, 0)!.lost), [0, 0, 0, 0, 20]);
});
test('the jacket: when the forest has her, every string is right for a while', () => {
  const r = newRun(TAPIO);
  for (let at = r.at; !r.jacket; at += 0.05) advance(r, at);
  const n = r.notes.find(n => !n.done && !n.closed && n.t > r.at)!;
  advance(r, n.t);
  assert.ok(isFree(r, r.at) && pluck(r, (n.lanes[0] + 1) % 5)!.timing !== 'stray');
});
test('the dark is one short bar, nothing rests before it, and the summit is the hardest of all', () => {
  const c = makeChart();
  assert.equal(BURST - SKY, 1);
  assert.ok(barSeconds(SKY) < 1);
  for (let i = SKY - 8; i < SKY; i++) assert.ok(c.filter(n => n.bar === i).length >= 2, `bar ${i}`);
  const hard = (p: number) => Math.max(...Array.from({ length: PLACES[p].strips }, (_, k) => c.filter(n => n.bar === STARTS[p] + k && !n.rich).reduce((s, n) => s + n.lanes.length, 0)));
  for (let p = 0; p < PLACES.length; p++) if (p !== HIMMELI) assert.ok(hard(p) < hard(HIMMELI));
  assert.ok(c.filter(n => n.place === HIMMELI).every(n => n.bar >= BURST && n.bar <= FADES));
});
test('the tempo grows to the peak without a rest', () => {
  for (let i = 1; i <= LIFTS; i++) assert.ok(bpm(i) >= bpm(i - 1) && bpm(i) - bpm(i - 1) < 1.1);
  assert.ok(bpm(STARTS[6] + 5) < 75 && bpm(HOME_ROW) === 80 && bpm(-1) === 92);
});
test('one run takes under four minutes', () => {
  let s = 0;
  for (let i = 0; i < HOME_ROW; i++) s += barSeconds(i);
  assert.ok(s > 205 && s < 235, String(s));
});
test('a run can start at any place', () => {
  for (let p = 0; p < PLACES.length; p++) { const r = newRun(p); assert.equal(advance(r, STARTS[p] + 0.01)[0].kind, 'place'); assert.equal(placeAt(r.at), p); }
});
