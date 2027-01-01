// The sounds of the story before the run. They are small, are fetched before everything else and have their own way to the speaker, so they never wait for the music of the run.
// Everything here hangs on the clock of the story (see opening.ts): notes and sounds at their second, and under them four quiet layers that come and go.
import { LANES } from '../core/balance.ts';
import { deepString, makeKantele } from './kantele.ts';
import { stringNote } from './score.ts';
import notes from './notes.json';

const HARP = notes.harp as [string, number][], LOUD = 1.8, CLOSE = 1; // how loud the music and the sounds of the story are, next to the birch wood of the run
const MIDDLE = stringNote(0, LANES >> 1); // the string she plucks: the middle one of the first bar
const BOWED: Record<string, [string, number]> = { // four held notes from the orchestra
  D3: [new URL('../orchestra/cello-D3.mp3', import.meta.url).href, 50], A3: [new URL('../orchestra/cello-A3.mp3', import.meta.url).href, 57],
  D4: [new URL('../orchestra/viola-D4.mp3', import.meta.url).href, 62], F4: [new URL('../orchestra/viola-F4.mp3', import.meta.url).href, 65] };
/** Noise, the same every time and quick to make. */
const grain = (x: number) => () => (x = (Math.imul(x, 1664525) + 1013904223) | 0) / 2147483648;
const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

type Layer = 'wind' | 'stove' | 'leaves' | 'earth';
type Hand = {
  harp(midi: number, v: number, late?: number): void; bow(midi: number, v: number, up: number, hold: number, down: number): void;
  hit(name: string, v: number, pan?: number, far?: number, speed?: number): void; layer(name: Layer, v: number, slow: number): void;
};
/** big: it belongs to the picture, so it is heard even when the story is hurried past it. Single notes of the tune are left out then. */
type Cue = { t: number; big?: boolean; do(h: Hand): void };

// The small tune from home (FOLK in score.ts), slowly, with a broken chord under it. Four bars fill the kitchen exactly, from the window to the hands on the cup.
const TUNE = [[69, 74, 76, 78], [76, 73, 69, 0], [71, 74, 78, 76], [74, 71, 0, 0]], UNDER = [[38, 57, 62, 57], [45, 52, 57, 52], [47, 54, 59, 54], [43, 50, 59, 50]], BEAT = 0.6;
const CUES: Cue[] = [
  // Evening before the house
  { t: 0, big: true, do: h => { h.layer('wind', 0.5, 0.25); h.hit('warbler', 0.1, 0.45, 0.9); } },
  ...[50, 57, 62, 66].map((m, k): Cue => ({ t: 0.05 + k * 0.42, do: h => h.harp(m, 0.3 - k * 0.02) })),
  { t: 1.3, big: true, do: h => { h.layer('wind', 0.1, 0.35); h.layer('stove', 1, 0.4); } },
  // The kitchen
  ...TUNE.flatMap((bar, b) => bar.flatMap((m, k): Cue[] => [{ t: 2 + (b * 4 + k) * BEAT, do: h => { if (m) h.harp(m, k ? 0.36 : 0.4); h.harp(UNDER[b][k], k ? 0.17 : 0.28); } }])),
  { t: 3.9, do: h => h.hit('warbler', 0.022, -0.5, 1, 0.94) }, // one outside the window
  ...[45, 52, 57, 61, 64].map((m, k): Cue => ({ t: 11.6 + k * 0.5, do: h => h.harp(m, 0.3) })),
  { t: 12.42, big: true, do: h => h.hit('knock', 0.34, 0.05, 0.25) },
  // The tea: the harp opens upward, the strings swell, and everything is gold
  { t: 14.2, big: true, do: h => { [38, 45, 50, 54, 57, 62, 66, 69, 74].forEach((m, k) => h.harp(m, 0.36 - k * 0.012, k * 0.16)); [50, 57, 62, 66].forEach((m, k) => h.bow(m, 0.15 - k * 0.018, 1.1, 1.5, 1.5)); } },
  { t: 15.2, big: true, do: h => h.hit('shimmer', 0.07, 0.15, 0.8) },
  ...[78, 79, 81, 78].map((m, k): Cue => ({ t: 15.75 + k * 0.42, do: h => { h.harp(m, 0.34); if (!k) h.harp(50, 0.24); } })),
  // Outside
  { t: 16.9, big: true, do: h => { h.layer('stove', 0, 0.3); h.layer('wind', 0.5, 0.5); } },
  { t: 17.45, do: h => { h.harp(74, 0.34); h.harp(50, 0.26); h.harp(57, 0.2, 0.3); } },
  // The birches come: earth, leaves, and one deep warm note
  { t: 18.5, big: true, do: h => { h.layer('earth', 1, 0.5); h.layer('leaves', 0.8, 0.5); h.bow(38, 0.34, 1, 2.1, 1.3); h.bow(45, 0.22, 1.2, 1.9, 1.3); h.bow(50, 0.15, 1.4, 1.7, 1.3); } },
  { t: 18.9, do: h => { h.harp(38, 0.36); h.harp(45, 0.26, 0.05); } },
  { t: 20.6, do: h => [50, 57, 62].forEach((m, k) => h.harp(m, 0.28, k * 0.2)) },
  { t: 21.1, big: true, do: h => { h.layer('earth', 0, 0.45); h.layer('leaves', 0.1, 0.5); } },
  // She plucks, and it listens
  { t: 23, big: true, do: h => h.hit('pluck', 0.72, 0, 0.3) },
  { t: 23.2, big: true, do: h => { h.layer('leaves', 0.75, 0.18); h.layer('earth', 0.35, 0.2); h.bow(50, 0.14, 0.9, 1, 1.8); h.bow(57, 0.12, 0.9, 1, 1.8); } },
  ...[78, 81, 86].map((m, k): Cue => ({ t: 23.8 + k * 0.17, do: h => h.harp(m, 0.3) })),
  { t: 24.4, big: true, do: h => { h.layer('leaves', 0.07, 0.5); h.layer('earth', 0, 0.4); } },
  // And then only the evening, until the first step
  { t: 25, big: true, do: h => [38, 50, 57, 62, 66, 69].forEach((m, k) => h.harp(m, 0.3 - k * 0.015, k * 0.14)) },
  { t: 26.7, big: true, do: h => h.hit('warbler', 0.06, -0.4, 1, 0.97) },
];

/** Wind, fire, leaves, earth, a knock on wood and a willow warbler, all calculated, with a breath between them so that the first page does not stand still. */
async function nature(ctx: BaseAudioContext, bank: Map<string, AudioBuffer>) {
  const rate = 24000, breathe = () => new Promise(r => setTimeout(r)); // nothing here is higher than half of this
  /** A sound that can go round and round: its end is blended into its beginning. */
  const loop = (name: string, seconds: number, make: (d: Float32Array, side: number) => void) => {
    const n = Math.floor(rate * seconds), over = Math.floor(rate * 0.5), b = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n + over), to = b.getChannelData(c);
      make(d, c);
      for (let i = 0; i < n; i++) to[i] = i < over ? d[i] * Math.sin(i / over * 1.5708) + d[n + i] * Math.cos(i / over * 1.5708) : d[i];
    }
    bank.set(name, b);
  };
  const once = (name: string, seconds: number, at: (t: number) => number) => { const b = ctx.createBuffer(1, Math.ceil(rate * seconds), rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = at(i / rate); bank.set(name, b); };
  const pass = (hz: number) => 1 - Math.exp(-6.2832 * hz / rate);
  /** Noise between two pitches, made even in loudness. */
  const air = (d: Float32Array, seed: number, low: number, high: number, much: number, breath: (t: number) => number) => {
    const r = grain(seed), a = pass(high), b = pass(low);
    let x = 0, y = 0, z = 0, sum = 0, v = 0;
    for (let i = 0; i < d.length; i++) { x += (r() - x) * a; y += (x - y) * a; z += (y - z) * b; if (i % 24 === 0) v = breath(i / rate); d[i] = (y - z) * v; sum += d[i] * d[i]; }
    const g = much / Math.sqrt(sum / d.length);
    for (let i = 0; i < d.length; i++) d[i] *= g;
  };
  loop('wind', 9, (d, c) => air(d, 31 + c, 130, 420, 0.05, t => 0.7 + 0.25 * Math.sin(t * 0.7 + c) + 0.12 * Math.sin(t * 1.9 + c * 2)));
  await breathe();
  loop('earth', 4, (d, c) => air(d, 51 + c, 50, 170, 0.12, t => 0.85 + 0.15 * Math.sin(t * 9 + c)));
  await breathe();
  loop('leaves', 5, (d, c) => { // many small dry leaves that touch each other
    const r = grain(71 + c), push = new Float32Array(d.length);
    for (let k = 0; k < 5.5 * 70; k++) { const at = Math.floor((r() + 1) / 2 * d.length), long = rate * (0.02 + 0.05 * (r() + 1)), v = 0.25 + 0.5 * Math.abs(r()) ** 2; for (let i = 0; i < long && at + i < d.length; i++) push[at + i] += v * Math.sin(i / long * 3.14) ** 2; }
    air(d, 81 + c, 900, 2600, 0.05, t => 0.15 + push[Math.min(push.length - 1, Math.floor(t * rate))]);
  });
  await breathe();
  loop('stove', 8, (d, c) => {
    air(d, 91 + c, 60, 210, 0.016, t => 0.8 + 0.2 * Math.sin(t * 5 + Math.sin(t * 2.3) * 2)); // the breath of the fire
    const r = grain(17), side = grain(23 + c); // the same sparks on both sides, each a little more to one of them
    for (let k = 0; k < 75; k++) {
      const at = Math.floor((r() + 1) / 2 * (d.length - rate * 0.1)), size = Math.abs(r()) ** 3, v = (0.03 + 0.2 * size) * (0.75 + 0.25 * side()), hz = 500 + 1300 * Math.abs(r()), fade = 0.003 + 0.011 * size;
      let soft = 0;
      for (let i = 0; i < rate * fade * 7; i++) { const t = i / rate; soft += (r() - soft) * 0.25; d[at + i] += v * Math.min(1, t / 0.0006) * Math.exp(-t / fade) * (Math.sin(6.2832 * hz * t) * 0.5 + soft); }
    }
  });
  await breathe();
  const click = grain(41);
  once('knock', 0.35, t => Math.min(1, t / 0.001) * (Math.sin(6.2832 * 236 * t) * Math.exp(-t / 0.05) * 0.6 + Math.sin(6.2832 * 540 * t) * Math.exp(-t / 0.028) * 0.35 + Math.sin(6.2832 * 1130 * t) * Math.exp(-t / 0.012) * 0.12 + click() * Math.exp(-t / 0.004) * 0.12));
  // The willow warbler is the most common bird of Finland: a soft row of whistles that sinks and slows down.
  const songs = Array.from({ length: 11 }, (_, k) => ({ at: 0.02 + k * 0.15 + k * k * 0.005, long: 0.1 + k * 0.006, hz: 3150 - k * 105 + (k % 2) * 130, v: Math.sin((k + 1.5) / 13 * 3.14) }));
  let turn = 0, before = 0;
  once('warbler', 2.7, t => {
    const s = songs.find(n => t >= n.at && t < n.at + n.long), p = s ? (t - s.at) / s.long : 0;
    turn += 6.2832 * (s ? s.hz * (1.07 - 0.13 * p) : 2500) * (t - before); before = t;
    return s ? s.v * Math.sin(p * 3.1416) ** 2 * (Math.sin(turn) + 0.05 * Math.sin(turn * 2)) * 0.6 : 0;
  });
}

async function load(ctx: BaseAudioContext) {
  const bank = new Map<string, AudioBuffer>();
  await Promise.all([nature(ctx, bank), ...[...HARP.map(([f]) => [f.replace(/\.\w+$/, ''), `audio/${f}`]), ['shimmer', 'audio/shimmer.mp3'], ...Object.entries(BOWED).map(([name, [url]]) => [name, url])].map(async ([name, url]) => {
    try { const r = await fetch(url, { priority: 'high' }); if (r.ok) bank.set(name, await ctx.decodeAudioData(await r.arrayBuffer())); } catch { console.warn(`sound missing: ${name}`); }
  })]);
  try { await makeKantele(bank, ctx.sampleRate, [MIDDLE], []); bank.set('pluck', bank.get(`string-${MIDDLE}`)!); }
  catch { const x = deepString(ctx.sampleRate, hzOf(MIDDLE)), b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); bank.set('pluck', b); }
  return bank;
}

/** One telling of the story. Every sound of it goes through `out`, so that all of it can fade at once. */
function telling(ctx: BaseAudioContext, bank: Map<string, AudioBuffer>, hall: AudioBuffer, music: number, sounds: number) {
  const gain = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const out = gain(ctx.destination), limit = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), soft = ctx.createBiquadFilter();
  limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.22;
  limit.connect(gain(out, 10 ** (-9 * (1 - 1 / 12) * 0.6 / 20))); // the browser makes a limited sound louder again, and the gain takes that back
  const tune = gain(limit, music * music * LOUD), near = gain(limit, sounds * sounds * CLOSE), wet = gain(tune, 0.5), away = gain(near, 0.5), outside = ctx.createConvolver();
  room.buffer = outside.buffer = hall;
  room.connect(wet); outside.connect(away);
  soft.type = 'lowpass'; soft.frequency.value = 2300; soft.Q.value = 0.4;
  soft.connect(tune); soft.connect(gain(room, 0.5));
  const live = new Set<AudioBufferSourceNode>(), source = (name: string, to: AudioNode, when: number, speed = 1, round = false) => {
    const b = bank.get(name);
    if (!b) return null;
    const s = ctx.createBufferSource();
    s.buffer = b; s.playbackRate.value = speed; s.loop = round;
    s.connect(to); s.start(when);
    live.add(s); s.onended = () => { live.delete(s); to.disconnect(); };
    return s;
  };
  const layers = {} as Record<Layer, GainNode>;
  for (const name of ['wind', 'stove', 'leaves', 'earth'] as const) source(name, layers[name] = gain(near, 0), ctx.currentTime, 1, true);
  const handAt = (when: number): Hand => ({
    harp(midi, v, late = 0) { const hz = hzOf(midi), [file, real] = HARP.reduce((a, c) => Math.abs(Math.log(c[1] / hz)) < Math.abs(Math.log(a[1] / hz)) ? c : a); source(file.replace(/\.\w+$/, ''), gain(soft, v), when + late, hz / real); },
    bow(midi, v, up, hold, down) {
      const [name, [, real]] = Object.entries(BOWED).reduce((a, c) => Math.abs(c[1][1] - midi) < Math.abs(a[1][1] - midi) ? c : a), g = gain(soft, 0), s = source(name, g, when, 2 ** ((midi - real) / 12));
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(v, when + up); g.gain.setValueAtTime(v, when + up + hold); g.gain.linearRampToValueAtTime(0, when + up + hold + down);
      s?.stop(when + up + hold + down + 0.05);
    },
    hit(name, v, pan = 0, far = 0, speed = 1) { const p = ctx.createStereoPanner(), g = gain(p, v); p.pan.value = pan; p.connect(near); p.connect(gain(outside, far)); source(name, g, when, speed); },
    layer(name, v, slow) { layers[name].gain.setTargetAtTime(v, when, slow); },
  });
  let next = 0;
  return {
    /** The story is at second t. What is due very soon is planned exactly, so the tune does not stumble with the pictures. */
    at(t: number, hurried: boolean, ahead = hurried ? 0 : 0.12) {
      for (; next < ORDER.length && ORDER[next].t <= t + ahead; next++) { const c = ORDER[next]; if (c.big || (!hurried && t - c.t < 0.3)) c.do(handAt(ctx.currentTime + Math.max(0, c.t - t))); }
    },
    stop(seconds: number) {
      const t = ctx.currentTime;
      out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + seconds);
      for (const s of live) s.stop(t + seconds + 0.05);
      setTimeout(() => out.disconnect(), seconds * 1000 + 300);
    },
  };
}
const ORDER = [...CUES].sort((a, b) => a.t - b.t);

/** A soft, small hall, as in makeMixer but shorter. */
function hallOf(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate), r = grain(7);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; low += (r() - low) * (0.5 - t * 0.4); d[i] = low * (1 - t) ** 3.2 * Math.min(1, i / (ctx.sampleRate * 0.02)); } }
  return b;
}

export function makeTale() {
  const ctx = new AudioContext({ latencyHint: 'interactive' }), hall = hallOf(ctx);
  let bank: Map<string, AudioBuffer> | null = null, now: ReturnType<typeof telling> | null = null, asked = 0, rest = 0, on = false, level = [0, 0];
  const loaded = load(ctx).then(b => { bank = b; }, () => { /* then the story is told without sound */ });
  document.addEventListener('visibilitychange', () => { if (now) void (document.hidden ? ctx.suspend() : ctx.resume()); });
  const stop = (seconds = 0.3) => { on = false; if (!now) return; now.stop(seconds); now = null; clearTimeout(rest); rest = window.setTimeout(() => { if (!now) void ctx.suspend(); }, seconds * 1000 + 400); };
  return {
    ctx, loaded, stop,
    /** In the click itself: a browser lets a page sound only then. */
    wake() { clearTimeout(rest); void ctx.resume(); },
    play(music: number, sounds: number) { stop(0.1); clearTimeout(rest); void ctx.resume(); level = [music, sounds]; on = true; asked = performance.now(); },
    /** The story waits before the house until it can be heard, but never long. */
    waits: () => (!bank || ctx.state !== 'running') && performance.now() - asked < 4000,
    at(t: number, hurried: boolean) { if (!on || !bank || ctx.state !== 'running') return; (now ??= telling(ctx, bank, hall, ...level as [number, number])).at(t, hurried); },
  };
}

/** For measuring how loud it is: the whole story, faster than real time, without a speaker. */
export async function recordTale(music: number, sounds: number, seconds = 30) {
  const ctx = new OfflineAudioContext(2, seconds * 44100, 44100);
  telling(ctx, await load(ctx), hallOf(ctx), music, sounds).at(0, false, seconds);
  const all = await ctx.startRendering();
  return [all.getChannelData(0), all.getChannelData(1)];
}
