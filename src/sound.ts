import { BETWEEN, BURST, CLOUD, CROSS, HIMMELI, HOME, LAKE, PLACES, SKY_MUSHROOMS, TAPIO, barSeconds, placeAt } from '../core/balance.ts';
import { LAST, bar as written, gifts, leadChord, leadNote, type Note } from './score.ts';
import notes from './notes.json';

// The orchestra is one finished track, music.mp3. It is played note by note from src/score.ts by real recordings, but not live: at the climax
// that is more than a laptop can do. `bake` below makes it (see scripts/bake.md). Live on top: the mushrooms, the streak and the footsteps.
// The mix aims at about -20 LUFS where the sliders start: between the standard for console games (-24) and what is usual on phones (-16).
const HITS = ['bdrum.mp3','shimmer.mp3','rain.mp3'], VOICES = ['kantele','harp','glock','chime','clarinet','violin']; // what is played live
const REST = ['boom-1.wav','tap.wav','clap-1.wav','shaker.wav','frame-a.wav','frame-b.wav','frame-c.wav','bdrumf.mp3','crash.mp3','gong.mp3','swell.mp3','cranes.mp3']; // only for baking, in /orchestra
const PACK = ['pop.wav', 'whoosh.wav']; // may be missing: the licence does not allow them in the public repo
const TONES = notes as unknown as Record<string, [string, number][]>;
const RING = 1.25; // seconds
const QUIETER = 0.45, CLICK = 0.05, LEAD_IN = 0.5; // how the track is stored: a click, then the music, with room for the loudest bar
export type Bank = Map<string, AudioBuffer>;

export async function loadBank(ctx: BaseAudioContext, all = false): Promise<Bank> {
  const bank: Bank = new Map(), tones = (live: boolean) => Object.entries(TONES).filter(([v]) => VOICES.includes(v) === live).flatMap(([, n]) => n.map(([f]) => f));
  const files = [...HITS, ...tones(true), ...(all ? [] : ['music.mp3', 'last.mp3'])], rest = all ? [...REST, ...tones(false)] : [];
  await Promise.all([...files.map(f => ['audio', f]), ...rest.map(f => ['orchestra', f]), ...PACK.map(f => ['pack', f])].map(async ([dir, f]) => {
    try {
      const r = await fetch(`${dir}/${f}`);
      if (r.ok) bank.set(f.replace(/\.\w+$/, ''), await ctx.decodeAudioData(await r.arrayBuffer()));
    } catch { if (dir !== 'pack') console.warn(`sound missing: ${f}`); }
  }));
  // Footsteps are made here, out of filtered noise.
  const make = (name: string, seconds: number, f: (t: number, noise: () => number) => number) => {
    const b = ctx.createBuffer(1, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0), noise = () => Math.random() * 2 - 1;
    for (let i = 0; i < d.length; i++) d[i] = f(i / ctx.sampleRate, noise);
    bank.set(name, b);
  };
  let a = 0, b = 0;
  const soft = (x: number, much: number) => (a += (x - a) * much), hiss = (x: number, much: number) => { b += (x - b) * much; return x - b; };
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
  flute: [-0.14, 0.7], clarinet: [0.12, 0.65], horn: [-0.28, 0.9], trumpet: [0.2, 0.75], trombone: [0.36, 0.7], tuba: [0.42, 0.6], harp: [-0.52, 0.55], glock: [0.42, 0.7], bells: [0.3, 0.9], chime: [0, 1], choir: [0, 0.95], deep: [0, 0.04],
  timp: [0.08, 0.6], timproll: [0.08, 0.6], drums: [0, 0.18], frame: [0.18, 0.35], far: [0, 0.6],
};
const seatOf = (voice: string) => SEAT[voice] ? voice : voice.startsWith('frame') ? 'frame' : voice.startsWith('choir') ? 'choir' : ['boom-1', 'clap-1', 'tap'].includes(voice) ? 'drums' : 'far';
const EXACT = new Set(['boom-1', 'clap-1', 'bdrum', 'bdrumf', 'crash', 'timp', 'kantele']); // the player listens to these, so they never drift

export function makeMixer(ctx: BaseAudioContext, bank: Bank, raw = false) {
  const gain = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const limit = ctx.createDynamicsCompressor();
  Object.assign(limit.threshold, { value: -6 }); limit.ratio.value = 10; limit.attack.value = 0.004; limit.release.value = 0.22;
  if (!raw) limit.connect(ctx.destination);
  let dice = 7;
  const chance = () => (dice = (dice * 16807) % 2147483647) / 2147483647; // the same hall every time
  // A wide, soft hall, as if the hills answered. First a few near walls, then the long tail, darker as it fades.
  const long = raw ? 3.4 : 1.3, echo = ctx.createBuffer(2, Math.floor(ctx.sampleRate * long), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = echo.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < d.length; i++) { const t = i / d.length; soft += ((chance() * 2 - 1) - soft) * (0.6 - t * 0.48); d[i] = soft * (1 - t) ** 3.4 * Math.min(1, i / (ctx.sampleRate * 0.03)); }
    for (const [ms, v] of [[13, 0.5], [21, 0.4], [34, 0.32], [47, 0.24]]) d[Math.floor((ms + c * 3.7) * ctx.sampleRate / 1000)] += v;
  }
  const music = gain(raw ? ctx.destination : limit), sounds = gain(limit), veil = ctx.createBiquadFilter(), room = ctx.createConvolver();
  veil.type = 'lowpass'; veil.frequency.value = 20000; veil.Q.value = 0.4;
  veil.connect(music);
  room.buffer = echo;
  room.connect(gain(veil, 0.5));
  const chairs = new Map<string, GainNode>();
  const chair = (name: string) => {
    const there = chairs.get(name);
    if (there) return there;
    const [pan, far] = SEAT[name], p = ctx.createStereoPanner(), g = gain(p);
    p.pan.value = pan;
    p.connect(name === 'drums' ? music : veil);
    p.connect(gain(room, far));
    chairs.set(name, g);
    return g;
  };
  // The player's own instrument: three places from left to right, so a mushroom sounds where it stood.
  const own = [-0.45, 0, 0.45].map(pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(sounds); p.connect(gain(room, 0.45)); const mild = ctx.createBiquadFilter(); mild.type = 'lowpass'; mild.frequency.value = 3200; mild.Q.value = 0.4; mild.connect(p); return gain(mild); }); // nothing sharp
  // The kantele is a wooden box, not only strings: a warm body, soft fingertips and no steel.
  const wood = new Map<AudioNode, AudioNode>();
  for (const to of [chair('kantele'), ...own]) {
    const f = ([['lowpass', 1900, 0.4, 0], ['lowpass', 3000, 0.4, 0], ['peaking', 230, 0.8, 7], ['peaking', 460, 0.9, 5]] as [BiquadFilterType, number, number, number][]).map(([type, hz, width, db]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = width; b.gain.value = db; return b; });
    f.forEach((b, k) => b.connect(f[k + 1] ?? to));
    wood.set(to, f[0]);
  }
  const start = (name: string, t: number, v: number, rate: number, to: AudioNode, hold = 0, how: 'plain' | 'soft' | 'grow' = 'plain') => {
    const b = bank.get(name);
    if (!b || v <= 0) return;
    const s = ctx.createBufferSource(), g = gain(to, v), at = Math.max(0, t);
    s.buffer = b;
    s.playbackRate.value = rate;
    s.connect(g);
    s.start(at, how === 'grow' && name === 'swell' ? Math.max(0, 4.6 - hold) : 0); // so that the swell is at its height when it is cut
    if (!hold && !raw && to !== veil && b.duration > RING) { // live notes ring out sooner, or they pile up and the computer cannot keep up
      const end = at + (name === 'shimmer' ? 2.2 : RING);
      g.gain.setTargetAtTime(0, end - 0.45, 0.13);
      s.stop(end + 0.15);
    }
    if (how === 'soft') { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.012); }
    if (hold && how === 'grow') { // from nothing to full, and cut
      g.gain.setValueAtTime(v * 0.03, at);
      g.gain.exponentialRampToValueAtTime(v, at + hold);
      g.gain.linearRampToValueAtTime(0.0001, at + hold + 0.05);
      s.stop(at + hold + 0.08);
    } else if (hold) { // a bowed or blown note: it grows, stays and goes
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
  const play = (n: Note, t: number, hold: number, to: AudioNode = chair(seatOf(n.voice))) => {
    const loose = EXACT.has(n.voice) ? 0 : (Math.random() - 0.35) * 0.012, v = EXACT.has(n.voice) ? n.v : n.v * (0.93 + Math.random() * 0.14);
    if (!TONES[n.voice]) return start(n.voice, t + loose, v, 1, to, n.grow ? hold : 0, n.grow ? 'grow' : 'plain');
    const hz = 440 * 2 ** ((n.midi - 69) / 12), [file, real] = near(n.voice, hz);
    if (n.voice === 'kantele') return start(file.replace(/\.\w+$/, ''), t + loose, v, hz / real, wood.get(to) ?? to, 0, 'soft');
    start(file.replace(/\.\w+$/, ''), t + loose, v, hz / real, to, hold, n.grow ? 'grow' : 'plain');
  };
  const bed = (name: string) => { const g = gain(sounds, 0), b = bank.get(name); if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); } return g; };
  const rain = bed('rain');
  let track: { s: AudioBufferSourceNode; g: GainNode } | null = null;
  /** The finished track starts with a click, so the start is found exactly, whatever the decoder adds. */
  const tape = (name: string, t: number, into: number) => {
    const b = bank.get(name);
    if (!b) return null;
    const d = b.getChannelData(0);
    let top = 0;
    for (let i = 0; i < b.sampleRate * 0.3; i++) if (Math.abs(d[i]) > Math.abs(d[top])) top = i;
    const s = ctx.createBufferSource(), g = gain(veil, 1 / QUIETER);
    s.buffer = b;
    s.connect(g);
    s.start(t, top / b.sampleRate + LEAD_IN - CLICK + into);
    return { s, g };
  };
  const hush = (t: number, how: number) => { track?.g.gain.setTargetAtTime(0, t, how); track?.s.stop(t + how * 6); track = null; };
  return {
    /** The orchestra, from the given second of the piece on. */
    orchestra(t: number, into: number) { hush(ctx.currentTime, 0.05); track = tape('music', t, into); },
    volume(m: number, s: number) { music.gain.value = m * m * 1.5; sounds.gain.value = s * s * 1.1; },
    bar(i: number, t: number, bar: number, times: number, all = false) {
      for (const n of all ? written(i, times) : gifts(i, times)) play(n, t + n.at * bar, n.long * bar);
      if (i < 0 || raw) return;
      const place = placeAt(i), step = place === LAKE ? 'drop' : place === 0 || place === HOME ? 'leaf' : 'moss';
      if (place < HIMMELI || place === HOME) for (let k = 0; k < 4; k++) start(`${step}-${Math.floor(Math.random() * 3)}`, t + (k / 4 + 0.125) * bar, 0.07 + Math.random() * 0.02, 0.92 + Math.random() * 0.16, own[1]);
    },
    end(t = ctx.currentTime) { if (raw) for (const n of LAST) play(n, t + n.at, n.long); else tape('last', t + 0.1, 0); },
    rain(v: number, t = ctx.currentTime) { rain.gain.setTargetAtTime(v * 0.13, t, 0.8); },
    quiet(t = ctx.currentTime) { rain.gain.setTargetAtTime(0, t, 0.5); },
    stop() { hush(ctx.currentTime, 0.2); },
    /** A mushroom: the next note of the tune, with a soft body under it, and more sparkle the longer the streak. */
    pick(row: number, between: boolean, lane = 2, times = 1, t = ctx.currentTime) {
      const place = placeAt(row), midi = leadNote(row, between), to = own[lane < 2 ? 0 : lane > 2 ? 2 : 1], n = (voice: string, up: number, v: number, late = 0, hold = 0) => play({ voice, midi: midi + up, at: 0, long: hold, v }, t + late, hold, to);
      if (place === HIMMELI) { // a whole chord, strummed upwards by kantele and harp
        const chord = leadChord(row, between);
        [chord[0] - 12, ...chord].forEach((m, j) => play({ voice: j % 2 ? 'kantele' : 'harp', midi: m, at: 0, long: 0, v: 0.32 }, t + j * 0.035, 0, to));
        n('glock', 12, 0.05, 0.17);
        start('bdrum', t, 0.1, 1.9, to);
        return;
      }
      // Round and warm: harp and wood first, and a soft breath that carries the note on
      n('harp', 0, 0.3);
      n('harp', -12, 0.3);
      n('kantele', 0, 0.3);
      n('clarinet', -12, 0.13, 0, 0.3);
      start('pop', t, 0.05, 1, to);
      start('bdrum', t, 0.1, 1.9, to);
      if (place === CLOUD) n('chime', 0, 0.26);
      if (times > 1 || place >= TAPIO) n('glock', 12, 0.02 + times * 0.008, 0.012);
      if (times > 3 && place < CLOUD) n('harp', 12, 0.12, 0.05);
    },
    /** The streak reaches the next step: the harp runs up. */
    rise(row: number, t = ctx.currentTime) {
      const base = leadNote(row, false) - 24;
      [0, 5, 7, 12, 17, 19, 24].forEach((n, j) => play({ voice: 'harp', midi: base + n, at: 0, long: 0, v: 0.16 + j * 0.015 }, t + j * 0.045, 0));
      start('shimmer', t, 0.2, 1.2, chair('far'));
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
  const ctx = new AudioContext({ latencyHint: 'balanced' }), mix = makeMixer(ctx, await loadBank(ctx));
  let zero = 0, first = 0, starts: number[] = [], planned = 0, delay = 0;
  const time = (n: number) => {
    while (starts.length <= n) {
      starts.push(starts.length ? starts.at(-1)! + barSeconds(first + starts.length - 1) : 0);
    }
    return starts[n];
  };
  // The audio clock moves in steps on many computers, which would make the picture stutter. So time runs on the clock of the
  // page and is only pulled gently towards the audio clock. It never runs backwards, and stands still while the sound is paused.
  let now = 0, page = performance.now(), shownAt = 0;
  const clock = () => {
    const t = performance.now(), real = ctx.currentTime, dt = (t - page) / 1000;
    page = t;
    if (ctx.state !== 'running') return now;
    const next = now + dt, off = real - next;
    now = Math.abs(off) > 0.06 ? Math.max(real, shownAt) : Math.max(now, next + off * Math.min(1, dt * 1.5));
    shownAt = now;
    return now;
  };
  return {
    ctx, mix,
    start(bar: number) { first = bar; starts = []; planned = 0; now = shownAt = ctx.currentTime; page = performance.now(); zero = now + 0.12; let into = 0; for (let i = -1; i < bar; i++) into += barSeconds(i); mix.orchestra(zero, into); delay = ctx.outputLatency || ctx.baseLatency || 0; },
    /** Where in the music the player's ears are right now, in bars. */
    at() {
      const t = Math.max(0, clock() - zero - delay);
      let n = 0;
      while (time(n + 1) <= t) n++;
      return first + n + (t - time(n)) / (time(n + 1) - time(n));
    },
    keepUp(times: number) { for (; zero + time(planned) < ctx.currentTime + 0.2; planned++) mix.bar(first + planned, zero + time(planned), time(planned + 1) - time(planned), times); },
  };
}

/** For measuring how loud it is: some bars of the piece, faster than real time, without a speaker. */
export async function record(from: number, bars: number, music: number, sounds: number, times = 4) {
  let long = 0;
  for (let i = from; i < from + bars; i++) long += barSeconds(i);
  const ctx = new OfflineAudioContext(2, Math.ceil((long + 0.3) * 44100), 44100), mix = makeMixer(ctx, await loadBank(ctx, true));
  mix.volume(music, sounds);
  let t = 0.1;
  for (let i = from; i < from + bars; i++) {
    const bar = barSeconds(i), place = placeAt(i);
    mix.bar(i, t, bar, times, true);
    if (place === HIMMELI) (SKY_MUSHROOMS[i - BURST] ?? []).forEach((m, second) => { if (m) mix.pick(i, !second, 2, times, t + bar * (second ? CROSS : BETWEEN)); });
    else if (i % 5 !== 4) { mix.pick(i, false, i % 5, times, t + bar * CROSS); if (PLACES[place].between && i % 2) mix.pick(i, true, 2, times, t + bar * BETWEEN); }
    t += bar;
  }
  const all = await ctx.startRendering();
  return [all.getChannelData(0), all.getChannelData(1)];
}

/** Development only: some bars of the orchestra with everything that still rings after them, or the last chord, to be added up to one track. */
export async function bake(from: number, bars: number) {
  let long = 0;
  for (let i = from; i < from + bars; i++) long += barSeconds(i);
  const ctx = new OfflineAudioContext(2, Math.ceil((long + 9) * 44100), 44100), mix = makeMixer(ctx, await loadBank(ctx, true), true);
  mix.volume(Math.sqrt(QUIETER / 1.5), 0);
  let t = 0.1; // notes may begin a little early
  if (!bars) mix.end(t);
  for (let i = from; i < from + bars; i++) { mix.bar(i, t, barSeconds(i), 1, true); t += barSeconds(i); }
  const all = await ctx.startRendering();
  return [all.getChannelData(0), all.getChannelData(1)];
}
