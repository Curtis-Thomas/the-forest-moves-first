import test from 'node:test';
import assert from 'node:assert/strict';
import { BURST, EASY, FADES, HARD, HIMMELI, IMPOSSIBLE, CLOUD, HOME_ROW, LAKE, LIFTS, PLACES, SKY, STARTS, NORMAL, TAPIO, WINDOW, barSeconds, bpm, placeAt } from '../core/balance.ts';
import { play } from '../core/bot.ts';
import { makeChart, wellFormed } from '../core/chart.ts';
import { advance, isFree, newRun, openness, pluck, share, stars, times, whole } from '../core/run.ts';
const sure = { late: 0, shaky: 0, overlook: 0 };

test('the chart: every bar is written, strings are real, and nobody needs more than three fingers', () => {
  assert.ok(wellFormed());
  for (const level of [EASY, NORMAL, HARD] as const) for (const n of makeChart(level)) {
    assert.ok(n.lanes.length >= 1 && n.lanes.length <= 3 && n.lanes.every(l => l >= 0 && l < 5) && new Set(n.lanes).size === n.lanes.length, `bar ${n.bar}`);
    if (level < HARD) assert.ok((n.t * 2) % 1 === 0 && n.lanes.length <= level + 1);
    if (level === EASY) assert.ok(n.lanes[0] >= 1 && n.lanes[0] <= 3);
  }
});
test('it is learned step by step: one string, then small runs, then two at once in the lake, three with Tapio', () => {
  const most = (p: number) => Math.max(...makeChart().filter(n => n.place === p).map(n => n.lanes.length));
  assert.deepEqual([0, 1, LAKE, TAPIO].map(most), [1, 1, 2, 3]);
  const first = makeChart()[0].t;
  assert.ok(first >= 2 && first <= 4);
});
test('played well, everything opens and it is worth five stars', () => {
  {
    const r = play(sure);
    assert.equal(r.over, true);
    for (let p = 0; p < PLACES.length; p++) assert.ok(share(r, p) > 0.999, `place ${p}`);
    assert.equal(stars(whole(r)), 5);
    assert.equal(times(r), 4);
  }
});
test('on normal nobody ever loses: without one key she comes home too, with a star, and sees every place', () => {
  const r = newRun(0, NORMAL), seen = [];
  for (let at = -1; !r.over; at += 0.05) seen.push(...advance(r, at));
  assert.equal(seen.at(-1)!.kind, 'home');
  assert.equal(stars(whole(r)), 1);
  assert.deepEqual(seen.filter(e => e.kind === 'place').map(e => e.row), STARTS);
  assert.equal(seen.filter(e => e.kind === 'jacket').length, 1);
});
test('there is only one way: never two notes at the same moment, and every note that is not played is a miss', () => {
  for (const level of [EASY, NORMAL, HARD] as const) { const c = makeChart(level); assert.equal(new Set(c.map(n => n.t)).size, c.length); }
  const r = newRun(1, NORMAL), missed = [];
  for (let at = r.at; at < STARTS[LAKE]; at += 0.05) missed.push(...advance(r, at).filter(e => e.kind === 'missed'));
  assert.equal(missed.length, r.notes.filter(n => n.place === 1).length);
});
test('a gate opens by what was played on the way to it', () => {
  { const r = play(sure); for (let g = 3; g < SKY; g += 4) assert.equal(openness(r, g - 3, g), 1, `gate ${g}`); }
  const r = newRun();
  advance(r, 999);
  assert.equal(openness(r, 4, 7), 0);
});
test('timing: on the note, near it, beside it, and never twice', () => {
  for (const [late, said] of [[0, 'perfect'], [0.1, 'good'], [-0.1, 'good'], [WINDOW[HARD] + 0.02, 'stray']] as const) {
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
  const hard = (p: number) => Math.max(...Array.from({ length: PLACES[p].strips }, (_, k) => c.filter(n => n.bar === STARTS[p] + k).reduce((s, n) => s + n.lanes.length, 0)));
  for (let p = 0; p < PLACES.length; p++) if (p !== HIMMELI) assert.ok(hard(p) < hard(HIMMELI));
  assert.ok(c.filter(n => n.place === HIMMELI).every(n => n.bar >= BURST && n.bar <= FADES));
});
test('the tempo grows to the peak without a rest', () => {
  for (let i = 1; i <= LIFTS; i++) assert.ok(bpm(i) >= bpm(i - 1) && bpm(i) - bpm(i - 1) < 1.1);
  assert.ok(bpm(STARTS[6] + 5) < 75 && bpm(HOME_ROW) === 80 && bpm(-1) === 92);
});
test('one run takes about four minutes', () => {
  let s = 0;
  for (let i = 0; i < HOME_ROW; i++) s += barSeconds(i);
  assert.ok(s > 220 && s < 245, String(s));
});
test('a run can start at any place', () => {
  for (let p = 0; p < PLACES.length; p++) { const r = newRun(p); assert.equal(advance(r, STARTS[p] + 0.01)[0].kind, 'place'); assert.equal(placeAt(r.at), p); }
});
test('easy is easy: time for every note, never more than two in a second and a half of climax', () => {
  const gap = (level: 0 | 1 | 2) => { const c = makeChart(level); return Math.min(...c.slice(1).map((n, i) => (n.t - c[i].t) * barSeconds(n.t))); };
  assert.ok(gap(EASY) > 0.45 && gap(NORMAL) > 0.45 && gap(HARD) < 0.15);
  const amount = [EASY, NORMAL, HARD].map(l => makeChart(l as 0 | 1 | 2).filter(n => n.place === HIMMELI).reduce((s, n) => s + n.lanes.length, 0));
  assert.ok(amount[0] * 4 < amount[2] && amount[1] * 2 < amount[2] && amount[0] < amount[1], String(amount));
});
test('played well, every level is worth five stars, and a slip on easy only steps down', () => {
  for (const level of [EASY, NORMAL] as const) assert.equal(stars(whole(play({ level, ...sure }))), 5);
  const r = newRun(0, EASY);
  r.streak = 70;
  for (let at = 0; at < 8; at += 0.05) advance(r, at);
  assert.ok(r.streak === 32 || r.streak === 12, String(r.streak));
  for (let k = 0; k < 20; k++) assert.equal(pluck(r, 1)?.lost, 0);
});
test('impossible begins as full as the climax of hard, only gets fuller, and could still be played', () => {
  const c = makeChart(IMPOSSIBLE), pace = (level: 2 | 3, from: number, to: number) => { let s = 0; for (let i = from; i < to; i++) s += barSeconds(i); return makeChart(level).filter(n => n.bar >= from && n.bar < to).reduce((k, n) => k + n.lanes.length, 0) / s; };
  const climax = pace(HARD, BURST, FADES), scenes = [0, 1, 2, 4, 5].map(p => pace(IMPOSSIBLE, STARTS[p] + (p ? p === HIMMELI ? 1 : 0 : 2), p === HIMMELI ? FADES : STARTS[p + 1]));
  assert.ok(scenes[0] > climax * 0.9 && scenes[0] < climax * 1.2, `${scenes[0]} and ${climax}`);
  for (let k = 1; k < scenes.length; k++) assert.ok(scenes[k] > scenes[k - 1], String(scenes));
  for (let i = 1; i < c.length; i++) { assert.ok(new Set(c[i].lanes).size === c[i].lanes.length && c[i].lanes.length <= 3); if (c[i].t - c[i - 1].t < 0.2) assert.ok(!c[i].lanes.some(l => c[i - 1].lanes.includes(l)), `the same string twice at ${c[i].t}`); }
  assert.ok(c.filter(n => n.place === CLOUD).length < 12, 'the cloud is a rest');
  assert.equal(stars(whole(play({ level: IMPOSSIBLE, ...sure }))), 5);
});
test('easy and normal can never be lost, hard and impossible can, but not by one bad moment', () => {
  const walk = (level: 0 | 1 | 2 | 3) => { const r = newRun(0, level); let kind = ''; for (let at = r.at; at < HOME_ROW + 1 && !r.over; at += 0.05) for (const e of advance(r, at)) kind = e.kind; return { r, kind }; };
  for (const level of [EASY, NORMAL] as const) { const { r, kind } = walk(level); assert.equal(kind, 'home'); assert.ok(r.jacket, 'the jacket helps here too'); }
  for (const level of [HARD, IMPOSSIBLE] as const) { const { r, kind } = walk(level); assert.equal(kind, 'closed'); assert.ok(r.at > 4 && r.at < STARTS[LAKE], String(r.at)); }
  for (const level of [HARD, IMPOSSIBLE] as const) { const r = play({ level, ...sure }); assert.ok(r.trust === 1 && r.at >= HOME_ROW); }
  const m = newRun(0, IMPOSSIBLE); // hammering on every string at once does not help
  for (let at = 0; at < STARTS[LAKE] && !m.over; at += 0.06) { advance(m, at); for (let l = 0; l < 5; l++) pluck(m, l); }
  assert.ok(m.over);
});
