import test from 'node:test';
import assert from 'node:assert/strict';
import { add, bestOf, isOpen, newSave, readSave } from '../core/save.ts';

test('the list keeps the best five in order', () => {
  const s = newSave(), one = (mushrooms: number) => add(s, { mushrooms, share: 0.5, streak: 3, level: 1 });
  assert.equal(one(10), 0);
  assert.equal(one(30), 0);
  assert.equal(one(20), 1);
  one(40); one(50);
  assert.equal(one(5), -1);
  assert.deepEqual(s.best.map(b => b.mushrooms), [50, 40, 30, 20, 10]);
  assert.deepEqual(readSave(JSON.stringify(s)), s);
});
test('a broken save does not break the game', () => {
  for (const bad of [null, '', '{', 'null', '[]', '{"best":[3,null,{"mushrooms":"x"}],"music":9}', '{"mushrooms":50,"things":{"coat":2}}']) assert.deepEqual(readSave(bad).best, []);
});
test('impossible stays shut until somebody came home on hard', () => {
  const s = newSave();
  assert.deepEqual([0, 1, 2, 3].map(l => isOpen(s, l as 0 | 1 | 2 | 3)), [true, true, true, false]);
  assert.equal(readSave(JSON.stringify({ ...s, level: 3 })).level, 2);
  s.hard = true;
  assert.ok(isOpen(s, 3) && isOpen(readSave(JSON.stringify(s)), 3));
});
test('every level has a list of its own', () => {
  const s = newSave(), put = (mushrooms: number, level: 0 | 1) => add(s, { mushrooms, share: 0.5, streak: 3, level });
  put(900, 0);
  assert.equal(put(100, 1), 0);
  assert.deepEqual(bestOf(s, 1).map(b => b.mushrooms), [100]);
  assert.equal(readSave(JSON.stringify(s)).best.length, 2);
});
