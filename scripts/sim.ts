// How well do players of different skill do? The habits are guesses, not measurements.
import { PLACES, placeAt } from '../core/balance.ts';
import { play, type Habits } from '../core/bot.ts';
import { share, stars, whole } from '../core/run.ts';
const players: [string, Habits][] = [
  ['easy, first', { level: 0, late: 0.03, shaky: 0.08, overlook: 0.3 }],
  ['normal, first', { level: 1, late: 0.03, shaky: 0.08, overlook: 0.35 }],
  ['impossible, 1st', { level: 3, late: 0.03, shaky: 0.08, overlook: 0.4 }],
  ['impossible, 50th', { level: 3, late: 0.01, shaky: 0.03, overlook: 0.04 }],
  ['hard, first', { late: 0.03, shaky: 0.08, overlook: 0.4 }],
  ['hard, good', { late: 0.02, shaky: 0.06, overlook: 0.25 }],
  ['impossible, good', { level: 3, late: 0.02, shaky: 0.05, overlook: 0.15 }],
  ['hard, tenth', { late: 0.02, shaky: 0.05, overlook: 0.15 }],
  ['hard, 50th', { late: 0.01, shaky: 0.03, overlook: 0.04 }],
];
for (const [name, h] of players) {
  const runs = Array.from({ length: 200 }, () => play(h)), mid = (f: (r: typeof runs[0]) => number) => runs.map(f).sort((a, b) => a - b)[100];
  const lost = runs.filter(r => r.trust <= 0), ends = PLACES.map((p, k) => [p.key, lost.filter(r => placeAt(r.at) === k).length / 2] as const).filter(e => e[1]);
  console.log(name.padEnd(17), `home ${100 - lost.length / 2}%`.padEnd(10), `${mid(r => r.basket)} mushrooms,`.padEnd(16), `streak ${mid(r => r.longest)}, ${mid(r => stars(whole(r)))} stars,`.padEnd(24), 'by place', PLACES.map((_, p) => Math.round(mid(r => share(r, p)) * 100) + '%').join(' '), ends.length ? 'lost in: ' + ends.map(e => `${e[0]} ${e[1]}%`).join(', ') : '');
}
