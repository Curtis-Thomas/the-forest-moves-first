// Adds the baked pieces of the orchestra up to one track. How to bake: see bake.md.
// node scripts/bake.mjs <folder with piece-FROM.f32 and last.f32>
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { BURST, FADES, HEAVEN, HOLD, HOME_ROW, LIFTS, RISES, STARTS, barSeconds } from '../core/balance.ts';
const SR = 44100, dir = process.argv[2], LEAD_IN = 0.5, CLICK = 0.05, EARLY = 0.1;
const read = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const when = row => { let s = 0; for (let i = -1; i < row; i++) s += barSeconds(i); return s; };
const sound = (all, args) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', ...args], { input: Buffer.from(all.buffer), maxBuffer: 1e9 });
// The conductor: one long crescendo from the first step to heaven. [bar, how loud it should be there], and an even line in between.
const GROWS = [[0, -33.5], [STARTS[1], -30], [STARTS[2], -27.8], [STARTS[3], -26.3], [STARTS[4], -24.6], [STARTS[5], -22], [BURST + 4, -21], [HOLD + 2, -20.4], [LIFTS + 4, -19], [RISES + 2, -18.6], [HEAVEN + 2, -17.3], [FADES, -16.7]], GROUP = 4;
const line = (points, x) => { const n = points.findIndex(([p]) => p > x); if (n <= 0) return points.at(n)[1]; const [a, u] = points[n - 1], [b, v] = points[n]; return u + (v - u) * (x - a) / (b - a); };
function loudness(all) { // of every four bars, as an ear hears it
  const text = sound(all, ['-af', 'ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-', '-f', 'null', '-']).stdout.toString(), found = [];
  let t = 0;
  for (const l of text.split('\n')) { const a = l.match(/pts_time:([\d.]+)/), m = l.match(/r128\.M=(-?[\d.]+)/); if (a) t = Number(a[1]) - 0.2; if (m) found.push([t, Number(m[1])]); }
  return Array.from({ length: FADES / GROUP | 0 }, (_, k) => { const from = LEAD_IN + when(k * GROUP), to = LEAD_IN + when((k + 1) * GROUP), v = found.filter(([t]) => t >= from && t < to).map(([, m]) => 10 ** (m / 10)); return [(k + 0.5) * GROUP, 10 * Math.log10(v.reduce((a, b) => a + b, 0) / v.length)]; });
}
function conduct(all) {
  for (let round = 0; round < 2; round++) {
    const turn = loudness(all).map(([bar, is]) => [bar, Math.max(-5, Math.min(7, line(GROWS, bar) - is))]);
    let bar = -1, start = LEAD_IN, gain = 1;
    for (let i = 0; i < all.length / 2; i++) {
      if (i % 64 === 0) { const t = i / SR; while (t >= start + barSeconds(bar) && bar < HOME_ROW) { start += barSeconds(bar); bar++; } const at = bar + (t - start) / barSeconds(bar), db = at < FADES ? line(turn, at) : turn.at(-1)[1] * Math.max(0, 1 - (at - FADES) / 4); gain = 10 ** (db / 20); }
      all[2 * i] *= gain; all[2 * i + 1] *= gain;
    }
    console.log('conductor, dB:', turn.map(([, d]) => d.toFixed(1)).join(' '));
  }
  console.log('loudness of every four bars:', loudness(all).map(([, m]) => m.toFixed(1)).join(' '));
}
function write(name, seconds, pieces, crescendo = false) {
  const all = new Float32Array(Math.ceil((LEAD_IN + seconds) * SR) * 2);
  for (const [file, at] of pieces) {
    const d = read(`${dir}/${file}`), from = Math.round((LEAD_IN + at - EARLY) * SR) * 2;
    for (let i = 0; i < d.length && from + i < all.length; i++) all[from + i] += d[i];
  }
  if (crescendo) conduct(all);
  let top = 0;
  for (const x of all) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < SR * 4; i++) { const k = all.length - 2 * (i + 1), v = i / (SR * 4); all[k] *= v; all[k + 1] *= v; }
  for (let i = 0; i < SR * 0.3 * 2; i++) all[i] = 0;
  for (let k = 0; k < 3; k++) all[(Math.round(CLICK * SR) + k - 1) * 2] = all[(Math.round(CLICK * SR) + k - 1) * 2 + 1] = k === 1 ? 0.95 : 0.4;
  const r = sound(all, ['-c:a', 'libmp3lame', '-b:a', '160k', `public/audio/${name}.mp3`]);
  console.log(name, `${(all.length / 2 / SR).toFixed(1)} s, loudest ${(20 * Math.log10(top)).toFixed(1)} dB,`, `${(fs.statSync(`public/audio/${name}.mp3`).size / 1e6).toFixed(1)} MB`, String(r.stderr));
}
const pieces = fs.readdirSync(dir).filter(f => /^piece-(-?\d+)\.f32$/.test(f)).map(f => [f, when(Number(f.match(/-(-?\d+)\./)[1]))]);
write('music', when(HOME_ROW) + 5, pieces, true);
write('last', 7, [['last.f32', 0]]);
