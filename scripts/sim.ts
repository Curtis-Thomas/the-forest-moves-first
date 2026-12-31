// How well do players of different skill do? The habits are guesses, not measurements.
import { PLACES } from '../core/balance.ts';
import { play, type Habits } from '../core/bot.ts';
import { share, stars, whole } from '../core/run.ts';
const players: [string, Habits][] = [
  ['easy, first', { rich: false, level: 0, late: 0.03, shaky: 0.08, overlook: 0.3 }],
  ['normal, first', { rich: false, level: 1, late: 0.03, shaky: 0.08, overlook: 0.35 }],
  ['hard, first', { rich: false, late: 0.03, shaky: 0.08, overlook: 0.4 }],
  ['hard, tenth', { rich: true, late: 0.02, shaky: 0.05, overlook: 0.15 }],
  ['hard, 50th', { rich: true, late: 0.01, shaky: 0.03, overlook: 0.04 }],
];
for (const [name, h] of players) {
  const runs = Array.from({ length: 200 }, () => play(h)), mid = (f: (r: typeof runs[0]) => number) => runs.map(f).sort((a, b) => a - b)[100];
  console.log(name.padEnd(14), `${mid(r => r.basket)} mushrooms,`.padEnd(16), `streak ${mid(r => r.longest)}, ${mid(r => stars(whole(r)))} stars,`.padEnd(24), 'by place', PLACES.map((_, p) => Math.round(mid(r => share(r, p)) * 100) + '%').join(' '));
}
