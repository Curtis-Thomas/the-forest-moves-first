// The player's own kantele. Every string is finished while the page loads, so that a pluck answers at once.
// It should feel as if your own fingers make it: skin leaving a string, a small knock of the wooden box, then warm strings close to you.
import notes from './notes.json';

const HARP = notes.harp as [string, number][];
type Filter = [BiquadFilterType, number, number, number];
type Part = { from: 'harp' | 'string' | 'skin' | { knock: number }; midi?: number; at?: number; v: number; end: number };
const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** The loudest moment of a sound. The same few recordings are asked for again and again, and the picture waits for the answer. */
const peaks = new WeakMap<AudioBuffer, number>();
const peak = (b: AudioBuffer) => {
  let top = peaks.get(b);
  if (top === undefined) { top = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > top) top = x; } peaks.set(b, top ||= 1); }
  return top;
};
export const dice = (x: number) => () => (x = (x * 16807) % 2147483647) / 2147483647 * 2 - 1; // the same every time

/** A deep plucked string, calculated: a short burst goes round and round, and loses its top on the way. */
export function deepString(rate: number, hz: number, { ring = 5, bright = 0.7, soft = 0.5, pick = 0.18 } = {}, n = Math.floor(rate * 3)) {
  const d = new Float32Array(n), period = rate / hz, stay = 0.001 ** (1 / (hz * ring)), edge = (1 - bright) / 2, burst = new Float32Array(Math.ceil(period)), r = dice(11), gap = Math.floor(period * pick), most = 1 - 2 * edge;
  let low = 0;
  for (let i = 0; i < burst.length; i++) burst[i] = low += (r() - low) * soft;
  const mean = burst.reduce((a, v) => a + v, 0) / burst.length, hit = (i: number) => i >= 0 && i < burst.length ? burst[i] - mean : 0;
  for (let i = 0; i < n; i++) {
    const back = i - period, k = Math.floor(back), f = back - k, g = 1 - f;
    d[i] = (i < burst.length + gap ? hit(i) - hit(i - gap) : 0) + (back > 1 ? stay * (edge * (d[k - 1] * g + d[k] * f) + most * (d[k] * g + d[k + 1] * f) + edge * (d[k + 1] * g + d[k + 2] * f)) : 0);
  }
  return d;
}

/** close: the string under your finger. deep: what grows under it with the streak. stray: a hand on the strings. sky: all five at once, from the depth up. */
const deep = new Map<string, AudioBuffer>();
export async function makeKantele(bank: Map<string, AudioBuffer>, rate: number, midis: number[], chords: [string, number[]][]) {
  const hiss = new AudioBuffer({ length: rate * 0.2, sampleRate: rate }), d = hiss.getChannelData(0), r = dice(5);
  for (let i = 0; i < d.length; i++) d[i] = r();
  const stringOf = (ctx: BaseAudioContext, midi: number) => {
    let b = deep.get(`${rate} ${midi}`);
    if (!b) { const x = deepString(rate, hzOf(midi)); b = ctx.createBuffer(1, x.length, rate); b.copyToChannel(x, 0); deep.set(`${rate} ${midi}`, b); }
    return b;
  };
  const make = async (name: string, seconds: number, loud: number, parts: Part[], eq: Filter[]) => {
    const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate), out = ctx.createGain(), chain = (list: Filter[], to: AudioNode) => list.reduceRight<AudioNode>((next, [type, hz, q, db]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; b.gain.value = db; b.connect(next); return b; }, to);
    out.connect(ctx.destination);
    out.gain.setValueAtTime(1, seconds - 0.25);
    out.gain.linearRampToValueAtTime(0, seconds - 0.01);
    const box = chain(eq, out);
    for (const { from, midi = 0, at = 0, v, end } of parts) {
      const g = ctx.createGain();
      let s: AudioScheduledSourceNode, level = 0.4;
      if (typeof from === 'object') { const o = s = ctx.createOscillator(); o.frequency.setValueAtTime(from.knock * 1.25, at); o.frequency.exponentialRampToValueAtTime(from.knock, at + 0.03); }
      else {
        const b = s = ctx.createBufferSource(), hz = hzOf(midi), [file, real] = HARP.reduce((a, c) => Math.abs(Math.log(c[1] / hz)) < Math.abs(Math.log(a[1] / hz)) ? c : a), sound = from === 'skin' ? hiss : from === 'string' ? stringOf(ctx, midi) : bank.get(file.replace(/\.\w+$/, ''));
        if (!sound) continue;
        b.buffer = sound;
        if (from === 'harp') b.playbackRate.value = hz / real;
        level = 0.5 / peak(sound);
      }
      s.connect(g).connect(from === 'skin' ? chain([['bandpass', 1500, 0.8, 0]], box) : box);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(level * v, at + 0.002);
      g.gain.setTargetAtTime(0, at + end * 0.3, end * 0.22);
      s.start(at);
    }
    const done = await ctx.startRendering(), x = done.getChannelData(0), n = Math.min(x.length, rate / 2);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += x[i] * x[i];
    const g = 10 ** (loud / 20) / Math.sqrt(sum / n);
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g * 1.1) / 1.1;
    bank.set(name, done);
  };
  const body: Filter[] = [['peaking', 210, 0.7, 2], ['peaking', 3400, 0.8, -2]], finger: Part[] = [{ from: 'skin', v: 0.3, end: 0.03 }, { from: { knock: 175 }, v: 0.25, end: 0.09 }];
  // One after the other, so that the picture can move in between.
  for (const one of [
    ...midis.flatMap(m => { const high = (m - 64) * 0.1 + Math.max(0, m - 85) * 0.35; return [ // high strings a little softer
      () => make(`string-${m}`, 2.4, -15.5 - high, [...finger, { from: 'harp', midi: m, v: 0.6, end: 2.6 }, { from: 'harp', midi: m - 12, v: 0.8, end: 2.6 }, { from: 'string', midi: m - 12, v: 0.5, end: 2.6 }, { from: 'harp', midi: m - 24, v: 0.2, end: 2 }], body),
      () => make(`deep-${m}`, 1.8, -17 - high, [{ from: { knock: 98 }, v: 0.35, end: 0.16 }, { from: 'harp', midi: m - 12, at: 0.004, v: 0.6, end: 1.6 }, { from: 'string', midi: m - 12, v: 0.5, end: 1.6 }, { from: 'harp', midi: m - 24, v: 0.6, end: 1.3 }], [['peaking', 190, 0.7, 2], ['lowpass', 2600, 0.5, 0]]),
      () => make(`stray-${m}`, 0.32, -21 - high, [...finger, { from: 'harp', midi: m, v: 0.5, end: 0.2 }, { from: 'harp', midi: m - 12, v: 0.4, end: 0.2 }], [['lowpass', 1100, 0.5, 0]]),
    ]; }),
    ...chords.map(([name, five]) => () => make(name, 2.8, -14, [ // a big strum, from the depth up
      { from: 'skin', v: 0.35, end: 0.05 }, { from: { knock: 82 }, v: 0.6, end: 0.25 }, { from: 'harp', midi: five[0] - 24, v: 0.7, end: 2.6 }, { from: 'string', midi: five[0] - 12, v: 0.5, end: 2.6 }, { from: 'harp', midi: five[2] - 12, at: 0.012, v: 0.5, end: 2.6 },
      ...five.map((midi, k): Part => ({ from: 'harp', midi, at: 0.02 + k * 0.028, v: 0.5, end: 2.6 }))], [['peaking', 200, 0.7, 2], ['peaking', 3400, 0.8, -3]])),
  ]) await one();
}
