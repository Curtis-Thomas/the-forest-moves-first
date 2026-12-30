import { BETWEEN, CLOUD, CROSS, LAKE, PLACES, TAPIO, HOME, barSeconds, blend, pace, placeAt } from '../core/balance.ts';
import { LAST, bar as written, leadNote, type Note } from './score.ts';
import notes from './notes.json';

// Real recordings of an orchestra, played live note by note, so the music can follow the player.
// The mix aims at about -20 LUFS where the sliders start: between the standard for console games (-24) and what is usual on phones (-16).
const HITS = ['boom-1.wav', 'tap.wav', 'clap-1.wav', 'shaker.wav', 'frame-a.wav', 'frame-b.wav', 'frame-c.wav', 'bdrum.mp3', 'bdrumf.mp3', 'crash.mp3', 'gong.mp3', 'shimmer.mp3', 'rain.mp3', 'swell.mp3', 'cranes.mp3', 'water.mp3'];
const PACK = ['pop.wav', 'whoosh.wav']; // may be missing: the licence does not allow them in the public repo
const TONES = notes as unknown as Record<string, [string, number][]>;
export type Bank = Map<string, AudioBuffer>;

export async function loadBank(ctx: BaseAudioContext): Promise<Bank> {
  const bank: Bank = new Map(), files = [...HITS, ...Object.values(TONES).flat().map(([f]) => f)];
  await Promise.all([...files.map(f => ['audio', f]), ...PACK.map(f => ['pack', f])].map(async ([dir, f]) => {
    try {
      const r = await fetch(`${dir}/${f}`);
      if (r.ok) bank.set(f.replace(/\.\w+$/, ''), await ctx.decodeAudioData(await r.arrayBuffer()));
    } catch { if (dir === 'audio') console.warn(`sound missing: ${f}`); }
  }));
  // Air and footsteps are made here, out of filtered noise.
  const make = (name: string, seconds: number, f: (t: number, noise: () => number) => number) => {
    const b = ctx.createBuffer(1, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0), noise = () => Math.random() * 2 - 1;
    for (let i = 0; i < d.length; i++) d[i] = f(i / ctx.sampleRate, noise);
    bank.set(name, b);
  };
  let a = 0, b = 0;
  const soft = (x: number, much: number) => (a += (x - a) * much), hiss = (x: number, much: number) => { b += (x - b) * much; return x - b; };
  make('air', 12, (t, n) => soft(n(), 0.05) * (1.6 + 0.8 * Math.sin((t / 12) * Math.PI * 2) + 0.5 * Math.sin((t / 12) * Math.PI * 6)) * Math.min(1, t * 2, (12 - t) * 2));
  for (const k of [0, 1, 2]) {
    make(`leaf-${k}`, 0.13, (t, n) => hiss(n(), 0.35) * Math.exp(-t * 34) * (0.45 + 0.55 * Math.abs(Math.sin(t * (190 + k * 47)))) * 0.5);
    make(`moss-${k}`, 0.14, (t, n) => soft(n(), 0.07 + k * 0.01) * Math.exp(-t * 30) * 2.4);
    make(`drop-${k}`, 0.22, (t, n) => (Math.sin(6.283 * (430 + k * 90 + t * 1500) * t) * Math.exp(-t * 26) * 0.32 + hiss(n(), 0.5) * Math.exp(-t * 40) * 0.12) * Math.min(1, t * 400));
  }
  return bank;
}

// Where everybody sits: left to right, and how far back in the hall.
const SEAT: Record<string, [number, number]> = {
  kantele: [-0.08, 0.5], fiddle: [0.22, 0.5], recorder: [-0.35, 0.8], violin: [-0.42, 0.55], violinf: [-0.32, 0.5], trem: [-0.35, 0.8], spicv: [-0.45, 0.35], viola: [0.12, 0.55], cello: [0.36, 0.45], spicc: [0.34, 0.35], bass: [0.5, 0.3],
  flute: [-0.14, 0.7], clarinet: [0.12, 0.65], horn: [-0.28, 0.9], trumpet: [0.2, 0.75], trombone: [0.36, 0.7], tuba: [0.42, 0.6], harp: [-0.52, 0.55], glock: [0.42, 0.7], bells: [0.3, 0.9], chime: [0, 1],
  timp: [0.08, 0.6], timproll: [0.08, 0.6], drums: [0, 0.18], frame: [0.18, 0.35], far: [0, 0.6],
};
const seatOf = (voice: string) => SEAT[voice] ? voice : voice.startsWith('frame') ? 'frame' : ['boom-1', 'clap-1', 'tap'].includes(voice) ? 'drums' : 'far';
const EXACT = new Set(['boom-1', 'clap-1', 'bdrum', 'bdrumf', 'crash', 'timp', 'kantele']); // the player listens to these, so they never drift

export function makeMixer(ctx: BaseAudioContext, bank: Bank) {
  const gain = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const limit = ctx.createDynamicsCompressor();
  Object.assign(limit.threshold, { value: -6 }); limit.ratio.value = 10; limit.attack.value = 0.004; limit.release.value = 0.22;
  limit.connect(ctx.destination);
  // A wide, soft hall, as if the hills answered. First a few near walls, then the long tail, darker as it fades.
  const long = 3.4, echo = ctx.createBuffer(2, Math.floor(ctx.sampleRate * long), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = echo.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < d.length; i++) { const t = i / d.length; soft += ((Math.random() * 2 - 1) - soft) * (0.6 - t * 0.48); d[i] = soft * (1 - t) ** 3.4 * Math.min(1, i / (ctx.sampleRate * 0.03)); }
    for (const [ms, v] of [[13, 0.5], [21, 0.4], [34, 0.32], [47, 0.24]]) d[Math.floor((ms + c * 3.7) * ctx.sampleRate / 1000)] += v;
  }
  const music = gain(limit), sounds = gain(limit), veil = ctx.createBiquadFilter(), room = ctx.createConvolver();
  veil.type = 'lowpass'; veil.frequency.value = 20000; veil.Q.value = 0.4;
  veil.connect(music);
  room.buffer = echo;
  room.connect(gain(veil, 0.5));
  const chairs = new Map<string, GainNode>();
  for (const [name, [pan, far]] of Object.entries(SEAT)) {
    const p = ctx.createStereoPanner(), g = gain(p);
    p.pan.value = pan;
    p.connect(name === 'drums' ? music : veil);
    p.connect(gain(room, far));
    chairs.set(name, g);
  }
  // The player's own instrument: three places from left to right, so a mushroom sounds where it stood.
  const own = [-0.45, 0, 0.45].map(pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(sounds); p.connect(gain(room, 0.45)); return gain(p); });
  const start = (name: string, t: number, v: number, rate: number, to: AudioNode, hold = 0) => {
    const b = bank.get(name);
    if (!b || v <= 0) return;
    const s = ctx.createBufferSource(), g = gain(to, v), at = Math.max(0, t);
    s.buffer = b;
    s.playbackRate.value = rate;
    s.connect(g);
    s.start(at);
    if (hold) { // a bowed or blown note: it grows, stays and goes
      const up = Math.min(0.28, hold * 0.3), down = Math.min(0.9, 0.18 + hold * 0.45);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(v * 0.85, at + up);
      g.gain.linearRampToValueAtTime(v, at + hold * 0.7);
      g.gain.setValueAtTime(v, at + hold);
      g.gain.linearRampToValueAtTime(0.0001, at + hold + down);
      s.stop(at + hold + down + 0.05);
    }
  };
  let turn = 0;
  const near = (voice: string, hz: number) => {
    const all = TONES[voice], far = (n: [string, number]) => Math.abs(Math.log(n[1] / hz)), best = Math.min(...all.map(far)), same = all.filter(n => far(n) < best + 0.03);
    return same[turn++ % same.length]; // two recordings of the same note take turns
  };
  const play = (n: Note, t: number, hold: number, to: AudioNode = chairs.get(seatOf(n.voice))!) => {
    const loose = EXACT.has(n.voice) ? 0 : (Math.random() - 0.35) * 0.012, v = EXACT.has(n.voice) ? n.v : n.v * (0.93 + Math.random() * 0.14);
    if (!TONES[n.voice]) return start(n.voice, t + loose, v, 1, to);
    const hz = 440 * 2 ** ((n.midi - 69) / 12), [file, real] = near(n.voice, hz);
    start(file.replace(/\.\w+$/, ''), t + loose, v, hz / real, to, hold);
  };
  const bed = (name: string) => { const g = gain(sounds, 0), b = bank.get(name); if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); } return g; };
  const rain = bed('rain'), air = bed('air'), water = bed('water');
  const over = (row: number, all: number[]) => { const b = blend(row); return all[b.from] + (all[b.to] - all[b.from]) * b.t; };
  const AIR = PLACES.map((_, p) => [0.07, 0.08, 0.05, 0.11, 0.06, 0.02, 0.09, 0.07][p]), WATER = PLACES.map((_, p) => (p === LAKE ? 0.14 : 0));
  return {
    volume(m: number, s: number) { music.gain.value = m * m * 1.5; sounds.gain.value = s * s * 1.1; },
    bar(i: number, t: number, bar: number, times: number) {
      for (const n of written(i, times)) play(n, t + n.at * bar, n.long * bar);
      if (i < 0) return;
      air.gain.setTargetAtTime(over(i, AIR), t, bar);
      water.gain.setTargetAtTime(over(i, WATER), t, bar);
      const place = placeAt(i), step = place === LAKE ? 'drop' : place === 0 || place === HOME ? 'leaf' : 'moss';
      if (place !== CLOUD) for (let k = 0; k < 4; k++) start(`${step}-${Math.floor(Math.random() * 3)}`, t + (k / 4 + 0.125) * bar, 0.1 + Math.random() * 0.03, 0.92 + Math.random() * 0.16, own[1]);
    },
    end(t = ctx.currentTime) { for (const n of LAST) play(n, t + 0.1 + n.at, n.long); },
    rain(v: number, t = ctx.currentTime) { rain.gain.setTargetAtTime(v * 0.26, t, 0.8); },
    quiet(t = ctx.currentTime) { for (const g of [rain, air, water]) g.gain.setTargetAtTime(0, t, 0.5); },
    /** A mushroom: the next note of the tune, with a soft body under it, and more sparkle the longer the streak. */
    pick(row: number, between: boolean, lane = 2, times = 1, t = ctx.currentTime) {
      const place = placeAt(row), midi = leadNote(row, between), to = own[lane < 2 ? 0 : lane > 2 ? 2 : 1], n = (voice: string, up: number, v: number, late = 0) => play({ voice, midi: midi + up, at: 0, long: 0, v }, t + late, 0, to);
      n('kantele', 0, place === CLOUD ? 0.42 : 0.55);
      n('harp', -12, 0.24);
      start('pop', t, 0.1, 1, to);
      start('bdrum', t, 0.1, 1.9, to);
      if (place === CLOUD) n('chime', 0, 0.26);
      if (times > 1 || place >= TAPIO) n('glock', 12, 0.045 + times * 0.012, 0.012);
      if (times > 3 && place < CLOUD) n('kantele', 12, 0.16, 0.05);
    },
    /** The streak reaches the next step: the harp runs up. */
    rise(row: number, t = ctx.currentTime) {
      const base = leadNote(row, false) - 24;
      [0, 5, 7, 12, 17, 19, 24].forEach((n, j) => play({ voice: 'harp', midi: base + n, at: 0, long: 0, v: 0.16 + j * 0.015 }, t + j * 0.045, 0));
      start('shimmer', t, 0.2, 1.2, chairs.get('far')!);
    },
    /** The streak is gone: for a moment the orchestra plays behind a curtain. Then it opens again. */
    lost(t = ctx.currentTime) {
      veil.frequency.cancelScheduledValues(t);
      veil.frequency.setTargetAtTime(650, t, 0.05);
      veil.frequency.setTargetAtTime(20000, t + 0.55, 0.6);
    },
    stumble(t = ctx.currentTime) { start('bdrum', t, 0.4, 1.3, own[1]); start('leaf-0', t, 0.5, 0.6, own[1]); },
    jacket(t = ctx.currentTime) { start('whoosh', t, 0.3, 0.8, own[1]); [86, 81, 78, 74].forEach((n, k) => play({ voice: 'kantele', midi: n, at: 0, long: 0, v: 0.35 }, t + 0.1 + k * 0.1, 0, own[1])); },
  };
}

export async function makeSound() {
  const ctx = new AudioContext(), mix = makeMixer(ctx, await loadBank(ctx));
  let zero = 0, first = 0, starts: number[] = [], planned = 0, delay = 0, speed = 1, wanted = 1;
  // How long each bar takes is settled just before it is played. The pace changes a little from bar to bar, never at once.
  const time = (n: number) => {
    while (starts.length <= n) {
      if (starts.length) { const row = first + starts.length - 1, goal = pace(wanted, row); speed += Math.max(-0.06, Math.min(0.025, goal - speed)); starts.push(starts.at(-1)! + barSeconds(row, speed)); } else starts.push(0);
    }
    return starts[n];
  };
  return {
    ctx, mix,
    start(bar: number) { first = bar; starts = []; planned = 0; speed = 1; wanted = 0; zero = ctx.currentTime + 0.12; delay = ctx.outputLatency || ctx.baseLatency || 0; },
    speed: () => speed,
    /** Where in the music the player's ears are right now, in bars. */
    at() {
      const t = Math.max(0, ctx.currentTime - zero - delay);
      let n = 0;
      while (time(n + 1) <= t) n++;
      return first + n + (t - time(n)) / (time(n + 1) - time(n));
    },
    keepUp(times: number, streak: number) { wanted = streak; for (; zero + time(planned) < ctx.currentTime + 0.2; planned++) mix.bar(first + planned, zero + time(planned), time(planned + 1) - time(planned), times); },
  };
}

/** For measuring how loud it is: some bars of the piece, faster than real time, without a speaker. */
export async function record(from: number, bars: number, music: number, sounds: number, times = 4) {
  let long = 0;
  for (let i = from; i < from + bars; i++) long += barSeconds(i);
  const ctx = new OfflineAudioContext(2, Math.ceil((long + 0.3) * 44100), 44100), mix = makeMixer(ctx, await loadBank(ctx));
  mix.volume(music, sounds);
  let t = 0.1;
  for (let i = from; i < from + bars; i++) {
    const bar = barSeconds(i), place = placeAt(i);
    mix.bar(i, t, bar, times);
    if (i % 5 !== 4) { mix.pick(i, false, i % 5, times, t + bar * CROSS); if (PLACES[place].between && i % 2) mix.pick(i, true, 2, times, t + bar * BETWEEN); }
    t += bar;
  }
  const all = await ctx.startRendering();
  return [all.getChannelData(0), all.getChannelData(1)];
}
