// How well do players of different skill do? The habits are guesses, not measurements.
import { PLACES } from '../core/balance.ts';
import { play, type Habits } from '../core/bot.ts';
import { share, stars, whole } from '../core/run.ts';
const players: [string, Habits][] = [
  ['first run', { line: 'safe', late: 0.12, shaky: 0.14, misread: 0.24 }],
  ['first, brave', { line: 'risky', late: 0.12, shaky: 0.14, misread: 0.24 }],
  ['tenth run', { line: 'risky', late: 0.07, shaky: 0.09, misread: 0.12 }],
  ['fiftieth run', { line: 'risky', late: 0.02, shaky: 0.05, misread: 0.03 }],
];
for (const [name, h] of players) {
  const runs = Array.from({ length: 400 }, (_, s) => play(s + 1, h)), mid = (f: (r: typeof runs[0]) => number) => runs.map(f).sort((a, b) => a - b)[200];
  console.log(name.padEnd(13), `${mid(r => r.basket)} mushrooms,`.padEnd(16), `${mid(r => r.stumbles)} stumbles, streak ${mid(r => r.longest)}, ${mid(r => stars(whole(r)))} stars,`.padEnd(38), 'by place', PLACES.map((_, p) => Math.round(mid(r => share(r, p)) * 100) + '%').join(' '));
}
