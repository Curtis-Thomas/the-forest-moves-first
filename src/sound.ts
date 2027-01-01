import { BURST, HARD, HIMMELI, HOME, HOME_ROW, LAKE, LANES, barSeconds, placeAt, type Level } from '../core/balance.ts';
import { makeChart } from '../core/chart.ts';
import { LAST, bar as written, gifts, stringNote, type Note } from './score.ts';
import { makeKantele } from './kantele.ts';
import { hasPlayer, makeOrchestra } from './orchestra.ts';
import notes from './notes.json';

// The orchestra is one finished track, music.mp3. It is played note by note from src/score.ts by real recordings, but not live: at the climax
// that is more than a laptop can do. `bake` below makes it (see scripts/bake.md). Live on top: the player's strings and the gifts of a streak.
// The mix aims at about -20 LUFS where the sliders start: between the standard for console games (-24) and what is usual on phones (-16).
const HITS = ['bdrum.mp3','shimmer.mp3','rain.mp3'], VOICES = ['kantele','harp','glock','chime','clarinet','violin']; // what is played live
const REST = ['boom-1.wav','tap.wav','clap-1.wav','shaker.wav','frame-a.wav','frame-b.wav','frame-c.wav','bdrumf.mp3','crash.mp3','gong.mp3','swell.mp3','cranes.mp3']; // only for baking, in /orchestra
const PACK = ['pop.wav', 'whoosh.wav']; // may be missing: the licence does not allow them in the public repo
const TONES = notes as unknown as Record<string, [string, number][]>;
const RING = 1.25; // seconds
const QUIETER = 0.45, CLICK = 0.05, LEAD_IN = 0.5; // how the track is stored: a click, then the music, with room for the loudest bar
const LOUD = 2.5, SOLO = 0.66; // the player is one voice of the orchestra, close by, not a soloist in front of it
const SWELL = [0.9, 1.25, 1.35, 1.4, 1.45, 1.75, 1.2, 0.9]; // scene by scene: the player grows with the orchestra and never gets lost in it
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

const skyName = (bar: number) => Array.from({ length: LANES }, (_, l) => stringNote(bar, l)).slice(2, 7).join('.');
/** Every string and every chord of the climax that the player can meet, made once. */
async function stringBank(bank: Bank, rate: number) {
  const bars = Array.from({ length: HOME_ROW }, (_, i) => i), fiveAt = (i: number) => Array.from({ length: LANES }, (_, l) => stringNote(i, l));
  // One at a time, or the picture would stand still for a second or two.
  const jobs: [number[], [string, number[]][]][] = [...[...new Set(bars.flatMap(fiveAt))].map((m): [number[], []] => [[m], []]), ...[...new Map(bars.filter(i => i >= BURST && placeAt(i) === HIMMELI).map((i): [string, number[]] => [`sky-${skyName(i)}`, fiveAt(i).slice(2, 7)]))].map((c): [number[], [string, number[]][]] => [[], [c]])];
  for (const j of jobs) { await makeKantele(bank, rate, ...j); await new Promise(r => setTimeout(r, 12)); }
}

export function makeMixer(ctx: BaseAudioContext, bank: Bank, raw = false) {
  const gain = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  // The orchestra and the player each have their own limiter, so that a pluck never pushes the orchestra down.
  const safe = gain(ctx.destination, 1), guard = (threshold: number) => { const l = ctx.createDynamicsCompressor(); l.threshold.value = threshold; l.knee.value = 6; l.ratio.value = 12; l.attack.value = 0.004; l.release.value = 0.22; const g = gain(safe, 10 ** (threshold * (1 - 1 / 12) * 0.6 / 20)); l.connect(g); return l; }; // the browser makes a limited sound louder again, and the gain takes that back
  const limit = guard(-5), hands = guard(-12);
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
  const music = gain(raw ? ctx.destination : limit), sounds = gain(hands), veil = ctx.createBiquadFilter(), room = ctx.createConvolver();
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
  // The player's own instrument: the strings from left to right, close by, with only a trace of the hall.
  const own = [-0.3, -0.25, -0.2, -0.1, 0, 0.1, 0.2, 0.25, 0.3].map(pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(sounds); p.connect(gain(room, 0.26)); return gain(p); });
  const ringing: (GainNode | null)[] = own.map(() => null);
  let struck = -1;
  // The kantele is a wooden box, not only strings: a warm body, soft fingertips and no steel.
  const wood = new Map<AudioNode, AudioNode>();
  for (const to of [chair('kantele'), own[4]]) {
    const f = ([['lowpass', 1900, 0.4, 0], ['lowpass', 3000, 0.4, 0], ['peaking', 230, 0.8, 7], ['peaking', 460, 0.9, 5]] as [BiquadFilterType, number, number, number][]).map(([type, hz, width, db]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = width; b.gain.value = db; return b; });
    f.forEach((b, k) => b.connect(f[k + 1] ?? to));
    wood.set(to, f[0]);
  }
  const start = (name: string, t: number, v: number, rate: number, to: AudioNode, hold = 0, how: 'plain' | 'soft' | 'grow' | 'whole' = 'plain') => {
    const b = bank.get(name);
    if (!b || v <= 0) return;
    const s = ctx.createBufferSource(), g = gain(to, v), at = Math.max(0, t);
    s.buffer = b;
    s.playbackRate.value = rate;
    s.connect(g);
    s.start(at, how === 'grow' && name === 'swell' ? Math.max(0, 4.6 - hold) : 0); // so that the swell is at its height when it is cut
    if (!hold && !raw && how !== 'whole' && b.duration > RING) { // live notes ring out sooner, or they pile up and the computer cannot keep up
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
  const pillow = ctx.createBiquadFilter();
  pillow.type = 'lowpass'; pillow.frequency.value = 1300; pillow.Q.value = 0.5; pillow.connect(chair(seatOf('harp')));
  let turn = 0;
  const near = (voice: string, hz: number) => {
    const all = TONES[voice], far = (n: [string, number]) => Math.abs(Math.log(n[1] / hz)), best = Math.min(...all.map(far)), same = all.filter(n => far(n) < best + 0.03);
    return same[turn++ % same.length]; // two recordings of the same note take turns
  };
  const play = (n: Note, t: number, hold: number, to: AudioNode = chair(seatOf(n.voice))) => {
    const loose = EXACT.has(n.voice) ? 0 : (Math.random() - 0.35) * 0.012, v = EXACT.has(n.voice) ? n.v : n.v * (0.93 + Math.random() * 0.14);
    if (!TONES[n.voice]) return start(n.voice, t + loose, v, 1, to, n.grow ? hold : 0, n.grow ? 'grow' : 'plain');
    const hz = 440 * 2 ** ((n.midi - 69) / 12), [file, real] = near(n.voice, hz);
    if (n.voice === 'harp' && !raw && to === chair(seatOf('harp'))) to = pillow; // the same soft harp as in the orchestra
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
  let orchestra: ReturnType<typeof makeOrchestra> | null = null;
  const seated = (n: Note, t: number, hold: number) => { if (hasPlayer(n.voice)) (orchestra ??= makeOrchestra(ctx, bank, music))(n, t, hold); else play(n, t, hold); }; // for baking
  return {
    /** The orchestra, from the given second of the piece on. */
    orchestra(t: number, into: number) { hush(ctx.currentTime, 0.05); track = tape('music', t, into); },
    solo(notes: Note[], t: number, bar: number) { for (const n of notes) seated(n, t + n.at * bar, n.long * bar); },
    volume(m: number, s: number) { music.gain.value = m * m * (raw ? 1.5 : LOUD); sounds.gain.value = s * s * SOLO; },
    bar(i: number, t: number, bar: number, times: number, all = false) {
      if (all) for (const n of written(i, times)) seated(n, t + n.at * bar, n.long * bar);
      else for (const n of gifts(i, times)) play(n, t + n.at * bar, n.long * bar);
      if (i < 0 || raw) return;
    },
    end(t = ctx.currentTime) { if (raw) for (const n of LAST) seated(n, t + n.at, n.long); else tape('last', t + 0.1, 0); },
    rain(v: number, t = ctx.currentTime) { rain.gain.setTargetAtTime(v * 0.13, t, 0.8); },
    quiet(t = ctx.currentTime) { rain.gain.setTargetAtTime(0, t, 0.5); },
    stop() { hush(ctx.currentTime, 0.2); },
    /** The forest closes: the music sinks away, and one great drum. */
    close(t = ctx.currentTime) { hush(t, 0.45); rain.gain.setTargetAtTime(0, t, 0.5); start('bdrum', t, 0.8, 0.8, own[4]); start('bdrum', t + 1.1, 0.6, 0.7, own[4]); },
    /** The player plucks a string. Each sound was finished while loading, so this is one source and answers at once. */
    pluck(bar: number, lane: number, how: 'perfect' | 'good' | 'bad' | 'stray' | 'soft' | 'sky', times = 1, t = ctx.currentTime) {
      const row = Math.max(0, Math.min(HOME_ROW - 1, bar)), midi = stringNote(row, lane);
      // A string that is plucked again stops ringing first, as on a real one. So fast runs stay clear.
      const hand = gain(own[lane], SWELL[placeAt(row)] * (t - struck < 0.17 ? 0.5 : t - struck < 0.3 ? 0.62 : 1)); // fast runs and chords add up, so each note in them is softer
      struck = t;
      ringing[lane]?.gain.setTargetAtTime(0, t, 0.03);
      ringing[lane] = hand;
      if (how === 'sky') return start(`sky-${skyName(row)}`, t, 0.55, 1, hand, 0, 'whole');
      if (how === 'stray') return start(`stray-${midi}`, t, 0.36, 1, hand, 0, 'whole');
      start(`string-${midi}`, t, how === 'perfect' ? 0.66 : how === 'soft' ? 0.26 : how === 'bad' ? 0.34 : 0.58, 1, hand, 0, 'whole'); // soft: beside the music, but every string fits the harmony
      if (times > 1 && how !== 'soft' && how !== 'bad') start(`deep-${midi}`, t, [0, 0, 0.18, 0.3, 0.42][times] ?? 0.42, 1, hand, 0, 'whole'); // the longer the streak, the bigger the instrument
    },
    /** The streak reaches the next step: the harp runs up. */
    rise(row: number, t = ctx.currentTime) {
      [0, 12, 24].flatMap(up => [2, 3, 4].map(l => stringNote(Math.max(0, Math.min(HOME_ROW - 1, row)), l) - 12 + up)).forEach((n, j) => play({ voice: 'harp', midi: n, at: 0, long: 0, v: 0.16 + j * 0.015 }, t + j * 0.045, 0));
      start('shimmer', t, 0.2, 1.2, chair('far'));
    },
    /** The tea in the story: a slow, warm harp that opens upward. */
    glow(t = ctx.currentTime) { [0, 12].flatMap(up => [2, 3, 4, 5].map(l => stringNote(0, l) - 24 + up)).forEach((n, j) => play({ voice: 'harp', midi: n, at: 0, long: 0, v: 0.2 - j * 0.008 }, t + j * 0.17, 0)); },
    /** She comes through an open wall: one soft, broad harp chord in the harmony of this bar. Through a shut one: a dull knock in the earth. */
    gate(row: number, won: boolean, t: number) {
      if (won) [[2, -12], [4, -12], [3, 0], [4, 0], [5, 0]].forEach(([l, up], j) => play({ voice: 'harp', midi: stringNote(Math.max(0, Math.min(HOME_ROW - 1, row)), l) + up, at: 0, long: 0, v: 0.3 - j * 0.02 }, t + j * 0.022, 0));
      else start('bdrum', t, 0.3, 1.3, own[4]);
    },
    jacket(t = ctx.currentTime) { start('whoosh', t, 0.3, 0.8, own[4]); [74, 69, 66, 62].forEach((n, k) => play({ voice: 'harp', midi: n, at: 0, long: 0, v: 0.35 }, t + 0.1 + k * 0.1, 0, own[4])); },
  };
}

export async function makeSound() {
  const phone = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (phone) phone.type = 'playback'; // on an iPhone the music plays even when the ringer is off
  const ctx = new AudioContext({ latencyHint: 'interactive' }), bank = await loadBank(ctx);
  await stringBank(bank, ctx.sampleRate);
  const mix = makeMixer(ctx, bank);
  let zero = 0, first = 0, starts: number[] = [], planned = 0, delay = 0;
  const time = (n: number) => {
    while (starts.length <= n) {
      starts.push(starts.length ? starts.at(-1)! + barSeconds(first + starts.length - 1) : 0);
    }
    return starts[n];
  };
  // The audio clock moves in steps on many computers, which would make the picture stutter. So time runs on the clock of the
  // page and is only pulled gently towards the audio clock. It never runs backwards, and stands still while the sound is paused.
  let now = 0, page = performance.now(), shownAt = 0, lag = 0;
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
    /** The sound of a wall, on the next beat, so that it belongs to the music. */
    gate(won: boolean) {
      const t = ctx.currentTime - zero + 0.02;
      let n = 0;
      while (time(n + 1) <= t) n++;
      const beat = (time(n + 1) - time(n)) / 4, k = Math.ceil((t - time(n)) / beat);
      mix.gate(first + n + (k > 3 ? 1 : 0), won, zero + time(n) + k * beat);
    },
    /** What the player asked for: everything comes so many seconds later. */
    late(seconds: number) { lag = seconds; },
    start(bar: number) { first = bar; starts = []; planned = 0; now = shownAt = ctx.currentTime; page = performance.now(); zero = now + 0.12; let into = 0; for (let i = -1; i < bar; i++) into += barSeconds(i); mix.orchestra(zero, into); delay = ctx.outputLatency || ctx.baseLatency || 0; },
    /** Where in the music the player's ears are right now, in bars. */
    at() {
      delay += ((ctx.outputLatency || ctx.baseLatency || 0) - delay) * 0.01; // it is often known only after a moment, and changes with the headphones
      const t = Math.max(0, clock() - zero - delay - lag);
      let n = 0;
      while (time(n + 1) <= t) n++;
      return first + n + (t - time(n)) / (time(n + 1) - time(n));
    },
    keepUp(times: number) { for (; zero + time(planned) < ctx.currentTime + 0.2; planned++) mix.bar(first + planned, zero + time(planned), time(planned + 1) - time(planned), times); },
  };
}

/** For measuring how loud it is: some bars of the piece, faster than real time, without a speaker. */
export async function record(from: number, bars: number, music: number, sounds: number, times = 4, level: Level = HARD) {
  let long = 0;
  for (let i = from; i < from + bars; i++) long += barSeconds(i);
  const ctx = new OfflineAudioContext(2, Math.ceil((long + 0.3) * 44100), 44100), bank = await loadBank(ctx, true);
  await stringBank(bank, 44100);
  const mix = makeMixer(ctx, bank);
  mix.volume(music, sounds);
  let t = 0.1;
  const chart = makeChart(level);
  for (let i = from; i < from + bars; i++) {
    const bar = barSeconds(i);
    mix.bar(i, t, bar, times, true);
    for (const n of chart) if (n.bar === i) for (const l of n.lanes) mix.pluck(i, l, n.grand && placeAt(i) === HIMMELI ? 'sky' : 'perfect', times, t + (n.t - i) * bar);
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
export { stringBank };
