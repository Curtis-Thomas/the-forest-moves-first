import { BETWEEN, CLAP, LANES, barSeconds } from './balance.ts';
import { advance, newRun, side } from './run.ts';

/** A stand in for a player, to test the rules and how much practice is worth. */
export type Habits = { line: 'safe' | 'risky'; late: number; shaky: number; misread: number }; // seconds, seconds, 0 to 1
export function play(seed: number, h: Habits, luck: () => number = Math.random) {
  const run = newRun(seed);
  let seconds = 0;
  const go = (to: number) => { advance(run, to); };
  while (!run.over) {
    const i = run.crossed, row = run.rows(i), long = barSeconds(i), bell = (luck() + luck() + luck() + luck() - 2) * 1.73;
    seconds += long;
    const wrong = () => luck() < h.misread * { still: 0.3, step: 1, swing: 1.2 }[row.motion] / long;
    const walk = (goal: number, when: number) => {
      for (; run.lane !== goal && !run.over; when += 0.1 / long) { go(when); side(run, goal > run.lane ? 1 : -1); }
    };
    if (h.line === 'risky' && row.between >= 0 && !wrong()) walk(row.between, i + (h.late + bell * h.shaky) / long);
    go(i + BETWEEN);
    walk(wrong() ? Math.max(0, Math.min(LANES - 1, row[h.line] + (luck() < 0.5 ? 1 : -1))) : row[h.line], i + CLAP + (h.late + bell * h.shaky) / long);
    go(i + 0.8);
  }
  return Object.assign(run, { seconds });
}
