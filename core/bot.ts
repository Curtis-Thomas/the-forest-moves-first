import { HARD, barSeconds, type Level } from './balance.ts';
import { advance, newRun, pluck } from './run.ts';

/** A stand in for a player, to test the rules and how much practice is worth. late, shaky in seconds, overlook 0 to 1. */
export type Habits = { rich: boolean; level?: Level; late: number; shaky: number; overlook: number };
export function play(h: Habits, luck: () => number = Math.random) {
  const run = newRun(0, h.level ?? HARD), plan: { t: number; lane: number; rich: boolean; fork: number }[] = [];
  let last = -9;
  for (const n of run.notes) {
    if (n.fork >= 0 && n.rich !== h.rich) continue;
    const long = barSeconds(n.t), hurry = Math.min(1, 0.45 / ((n.t - last) * long)); // close notes are harder, and so is every string more
    last = n.t;
    for (const lane of n.lanes) if (luck() > h.overlook * hurry * (0.7 + n.lanes.length * 0.3)) plan.push({ t: n.t + (h.late + (luck() + luck() + luck() + luck() - 2) * 1.73 * h.shaky) / long, lane, rich: n.rich, fork: n.fork });
  }
  for (const p of plan.sort((a, b) => a.t - b.t)) { advance(run, p.t); pluck(run, p.lane); }
  advance(run, 999);
  return run;
}
