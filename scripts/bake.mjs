// Adds the baked pieces of the orchestra up to one track. How to bake: see bake.md.
// node scripts/bake.mjs <folder with piece-FROM.f32 and last.f32>
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { HOME_ROW, barSeconds } from '../core/balance.ts';
const SR = 44100, dir = process.argv[2], LEAD_IN = 0.5, CLICK = 0.05, EARLY = 0.1;
const read = f => { const b = fs.readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const when = row => { let s = 0; for (let i = -1; i < row; i++) s += barSeconds(i); return s; };
function write(name, seconds, pieces) {
  const all = new Float32Array(Math.ceil((LEAD_IN + seconds) * SR) * 2);
  for (const [file, at] of pieces) {
    const d = read(`${dir}/${file}`), from = Math.round((LEAD_IN + at - EARLY) * SR) * 2;
    for (let i = 0; i < d.length && from + i < all.length; i++) all[from + i] += d[i];
  }
  let top = 0;
  for (const x of all) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < SR * 4; i++) { const k = all.length - 2 * (i + 1), v = i / (SR * 4); all[k] *= v; all[k + 1] *= v; }
  for (let i = 0; i < SR * 0.3 * 2; i++) all[i] = 0;
  for (let k = 0; k < 3; k++) all[(Math.round(CLICK * SR) + k - 1) * 2] = all[(Math.round(CLICK * SR) + k - 1) * 2 + 1] = k === 1 ? 0.95 : 0.4;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', `public/audio/${name}.mp3`], { input: Buffer.from(all.buffer), maxBuffer: 1e9 });
  console.log(name, `${(all.length / 2 / SR).toFixed(1)} s, loudest ${(20 * Math.log10(top)).toFixed(1)} dB,`, `${(fs.statSync(`public/audio/${name}.mp3`).size / 1e6).toFixed(1)} MB`, String(r.stderr));
}
const pieces = fs.readdirSync(dir).filter(f => /^piece-(-?\d+)\.f32$/.test(f)).map(f => [f, when(Number(f.match(/-(-?\d+)\./)[1]))]);
write('music', when(HOME_ROW) + 5, pieces);
write('last', 7, [['last.f32', 0]]);
