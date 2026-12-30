// Makes the choir and the deep bass out of nothing but sums of sine waves.
import fs from 'node:fs'; import { spawn } from 'node:child_process';
const SR = 32000, OUT = 'public/audio/';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const FORM = { ah: [[720, 110, 1], [1130, 130, 0.62], [2750, 220, 0.2], [3400, 300, 0.12]], oo: [[350, 90, 1], [790, 110, 0.3], [2500, 260, 0.03], [3300, 300, 0.015]] };
const env = (f, form, k) => form.reduce((s, [c, w, g]) => s + g / Math.sqrt(1 + ((f - c * k) / w) ** 2), 0);
const write = (name, d, rate = '72k') => new Promise((ok, no) => {
  let most = 0; for (const x of d) most = Math.max(most, Math.abs(x));
  const f = Float32Array.from(d, x => x / most * 0.7);
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, OUT + name + '.mp3'], { stdio: ['pipe', 'inherit', 'inherit'] });
  p.on('close', c => (c ? no(c) : ok())); p.stdin.end(Buffer.from(f.buffer));
});
const jobs = [];
for (const [vowel, form] of Object.entries(FORM)) for (const [name, midi] of [['D3', 50], ['A3', 57], ['D4', 62], ['Fs4', 66], ['A4', 69], ['D5', 74], ['A5', 81]]) {
  const n = Math.floor(SR * 4.6), d = new Float64Array(n), f0 = 440 * 2 ** ((midi - 69) / 12);
  for (let s = 0; s < 12; s++) {
    const cents = (rnd() - 0.5) * 26, rate = 4.7 + rnd() * 1.3, deep = 14 + rnd() * 16, late = rnd() * 0.13, k = (midi > 63 ? 1.13 : 0.96) * (0.94 + rnd() * 0.12), slow = rnd() * 6, ph0 = rnd() * 6.28, loud = 0.8 + rnd() * 0.4;
    const H = []; for (let h = 1; h * f0 < 5200; h++) H.push([h, env(h * f0, form, k) / h ** 0.85, rnd() * 6.28]);
    let phase = 0;
    for (let i = Math.floor(late * SR); i < n; i++) {
      const t = i / SR - late, vib = Math.min(1, t / 0.7) * deep * Math.sin(6.2832 * rate * t + ph0) + 5 * Math.sin(t * 0.9 + slow);
      phase += 6.2832 * f0 * 2 ** ((cents + vib) / 1200) / SR;
      const a = loud * (1 - Math.exp(-t * 9)) * (1 + 0.07 * Math.sin(t * 2.3 + slow)); let x = 0;
      for (const [h, g, q] of H) x += g * Math.sin(h * phase + q);
      d[i] += a * x;
    }
  }
  let y = 0, z = 0; for (let i = 0; i < n; i++) { y += ((rnd() * 2 - 1) - y) * 0.35; z += (y - z) * 0.05; d[i] += (y - z) * (vowel === 'ah' ? 0.1 : 0.07); d[i] *= Math.min(1, (n - i) / (SR * 0.3)); }
  jobs.push(write(`choir-${vowel}-${name}`, d));
}
for (const [name, hz] of [['D1', 36.708], ['A1', 55]]) {
  const n = SR * 4, d = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR, w = 6.2832 * hz * t, bright = 0.55 + 0.45 * Math.exp(-t * 1.6); d[i] = Math.tanh(1.15 * (Math.sin(w) + 0.62 * Math.sin(2 * w + 0.4) + bright * (0.4 * Math.sin(3 * w + 1.1) + 0.2 * Math.sin(4 * w + 0.3) + 0.08 * Math.sin(5 * w)) + 0.12 * Math.sin(2.006 * w))) * (1 - Math.exp(-t * 70)) * Math.min(1, (n - i) / (SR * 0.2)); }
  jobs.push(write(`deep-${name}`, d, '64k'));
}
await Promise.all(jobs); console.log('files:', jobs.length);
