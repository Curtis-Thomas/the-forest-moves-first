import { BETWEEN, BIRCH, CLAP, CLOUD, CROSS, FOX, HIMMELI, HOME, HOME_ROW, LAKE, LIFTS, PLACES, SPRUCE, STARTS, TAPIO, WAKES, barSeconds, placeAt } from '../core/balance.ts';

// Real recordings, played on the beat: a plucked psaltery stands in for the kantele, with harp, strings and horn around it.
// The mix aims at about -21 LUFS where the sliders start: between the standard for console games (-24) and what is usual on phones (-16).
const HITS = ['boom-1', 'deep', 'tap', 'clap-1', 'shaker', 'rain', 'swell', 'cranes'];
const PACK = ['pop', 'chime', 'whoosh']; // may be missing: the licence does not allow them in the public repo
// Measured pitch in hertz. The names of the files alone were not to be trusted.
const TONES: Record<string, [string, number][]> = {
  kantele: [['C5', 523.3], ['D5', 587.6], ['E5', 660], ['Fs5', 738], ['Gs5', 831], ['As5', 930.5], ['C6', 1047.5], ['D6', 1164.2]],
  harp: [['D4', 293.6], ['Fs4', 371.5], ['As4', 466.6], ['D5', 586.9], ['Fs5', 739.5]],
  cello: [['E2', 82.2], ['G2', 97.9], ['B2', 123.5], ['D3', 147.1]],
  violin: [['B3', 247.1], ['D4', 294.2], ['Fs4', 369.5], ['A4', 440.3], ['C5', 524.3], ['E5', 661.6]],
  horn: [['D3', 146.8], ['F3', 174.3], ['A3', 219]],
};
export type Bank = Map<string, AudioBuffer>;

export async function loadBank(ctx: BaseAudioContext): Promise<Bank> {
  const bank: Bank = new Map(), names = [...HITS, ...Object.entries(TONES).flatMap(([k, all]) => all.map(([n]) => `${k}-${n}`))];
  await Promise.all([...names.map(n => ['audio', n]), ...PACK.map(n => ['pack', n])].map(async ([dir, n]) => {
    try {
      const r = await fetch(`${dir}/${n}.wav`);
      if (r.ok) bank.set(n, await ctx.decodeAudioData(await r.arrayBuffer()));
    } catch { if (dir === 'audio') console.warn(`sound missing: ${n}`); }
  }));
  return bank;
}

type Chord = { bass: number; notes: number[] };
const D: Chord = { bass: 38, notes: [62, 66, 69] }, A: Chord = { bass: 45, notes: [61, 64, 69] }, Bm: Chord = { bass: 47, notes: [62, 66, 71] }, G: Chord = { bass: 43, notes: [62, 67, 71] }, Em: Chord = { bass: 40, notes: [64, 67, 71] };
// One slow circle through every place. In the spruces and in Tapio's forest it leans to the dark side.
const BRIGHT = [D, A, Bm, G], CHORDS = [BRIGHT, [Bm, G, D, A], BRIGHT, [Bm, G, Em, A], BRIGHT, BRIGHT, [G, D, G, A], BRIGHT];
// What the player plays, two notes a bar: the mushroom in between, then the one in the strip.
// D E F sharp G A, the five notes of the old five string kantele.
const BRIGHT_LEAD = [[78, 81], [78, 76], [76, 78], [78, 79], [79, 81], [79, 81], [79, 78], [76, 74]];
const LEAD = [BRIGHT_LEAD, [[78, 74], [74, 79], [78, 81], [81, 76], [74, 78], [79, 74], [81, 78], [78, 76]], BRIGHT_LEAD, [[74, 78], [79, 74], [76, 79], [81, 76], [78, 74], [74, 79], [79, 76], [76, 81]], BRIGHT_LEAD, BRIGHT_LEAD,
  [[79, 83], [81, 78], [79, 86], [81, 85], [83, 79], [78, 81], [83, 79], [76, 81]], BRIGHT_LEAD];
// The great tune. The lake hums the start of it, the fox brings it, and under the open sky everybody plays it.
const THEME = [[78], [76], [74, 78], [79], [81], [81, 76], [78, 83], [79, 76]];
const SWEEP = [0, 1, 2, 3, 4, 3, 2, 1];
const key = (row: number) => (row >= LIFTS && row < STARTS[HOME] ? 2 : 0); // up a whole tone at the climax, and back down at home
type Slow = { up: number; hold: number; down: number };

export function makeMixer(ctx: BaseAudioContext, bank: Bank) {
  const gain = (to: AudioNode, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -8;
  limit.ratio.value = 12;
  limit.attack.value = 0.003;
  limit.release.value = 0.2;
  limit.connect(ctx.destination);
  // A wide, soft room, as if the hills answered.
  const room = ctx.createConvolver(), long = 3, echo = ctx.createBuffer(2, ctx.sampleRate * long, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = echo.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < d.length; i++) { const t = i / d.length; soft += ((Math.random() * 2 - 1) - soft) * (0.55 - t * 0.4); d[i] = soft * (1 - t) ** 3.2; }
  }
  room.buffer = echo;
  const music = gain(limit), band = gain(music), sounds = gain(limit), rainBus = gain(sounds, 0), wet = gain(music, 0.55);
  room.connect(wet);
  const sends = new Map<number, GainNode>(); // one way into the room for each distance, shared by all notes
  const send = (far: number) => { if (!sends.has(far)) sends.set(far, gain(room, far)); return sends.get(far)!; };
  const play = (name: string, t: number, v: number, rate: number, to: AudioNode, far = 0, slow?: { up: number; hold: number; down: number }) => {
    const b = bank.get(name);
    if (!b) return false;
    const s = ctx.createBufferSource(), g = gain(to, slow ? 0 : v);
    s.buffer = b;
    s.playbackRate.value = rate;
    s.connect(g);
    if (far) g.connect(send(far));
    const at = Math.max(0, t);
    s.start(at);
    if (slow) {
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(v, at + slow.up);
      g.gain.setValueAtTime(v, at + slow.up + slow.hold);
      g.gain.linearRampToValueAtTime(0.0001, at + slow.up + slow.hold + slow.down);
      s.stop(at + slow.up + slow.hold + slow.down + 0.05);
    }
    return true;
  };
  const tone = (kind: string, midi: number, t: number, v: number, to: AudioNode, far = 0.3, slow?: { up: number; hold: number; down: number }) => {
    const hz = 440 * 2 ** ((midi - 69) / 12), all = TONES[kind];
    const [n, own] = all.reduce((a, b) => (Math.abs(Math.log(b[1] / hz)) < Math.abs(Math.log(a[1] / hz)) ? b : a));
    play(`${kind}-${n}`, t, v, hz / own, to, far, slow);
  };
  const rain = bank.get('rain');
  if (rain) { const s = ctx.createBufferSource(); s.buffer = rain; s.loop = true; s.connect(rainBus); s.start(); }
  return {
    volume(m: number, s: number) { music.gain.value = m * m * 1.35; sounds.gain.value = s * s * 1.05; },
    bar(i: number, t: number, bar: number, times: number) {
      if (i >= HOME_ROW) return;
      const place = placeAt(i), k = i - STARTS[place], left = PLACES[place].strips - k, up = key(i), chord = CHORDS[place][((k % 4) + 4) % 4], step = bar / 8;
      const slow: Slow = { up: Math.min(0.3, bar * 0.25), hold: bar * 0.75, down: Math.min(0.8, bar * 0.6) };
      const ladder = [...chord.notes, chord.notes[0] + 12, chord.notes[1] + 12];
      const pad = (kind: string, shift: number, v: number, notes = chord.notes) => { for (const n of notes) tone(kind, n + shift + up, t - 0.05, v, band, 0.45, slow); };
      const bass = (v: number) => tone('cello', chord.bass + up, t - 0.05, v, band, 0.25, slow);
      const sweep = (kind: string, v: number, every = 2, shift = 0) => SWEEP.forEach((n, j) => { if (j % every === 0) tone(kind, ladder[n] + shift + up, t + j * step, j % 2 ? v * 0.6 : v, band, 0.45); });
      const theme = (kind: string, shift: number, v: number, from = 0, to = 8) => { const m = k % 8, all = THEME[m], long = bar / all.length; if (m >= from && m < to) all.forEach((n, j) => tone(kind, n + shift + up, t + j * long - 0.04, v, band, 0.5, { up: 0.12, hold: long * 0.85, down: 0.35 })); };
      const pulse = (v: number) => SWEEP.forEach((n, j) => tone('violin', ladder[n] + up, t + j * step, j % 4 ? v * 0.7 : v, band, 0.3, { up: 0.015, hold: 0.05, down: 0.13 }));
      const beat = (boom: number, clap: number, deep = 0) => { play('boom-1', t, boom, 1, music, 0.12); play('clap-1', t + bar * CLAP, clap, 1, music, 0.22); if (deep) play('deep', t, deep, 1, music, 0.3); };
      const shake = (v: number, every = 4) => { for (let j = 2; j < 8; j += every) play('shaker', t + j * step, v, 1, band, 0.1); };
      const rise = (v: number) => play('swell', t - bar * 0.2, v, 1, band, 0.35);

      if (place === BIRCH) { // one kantele, and somebody far away joins in
        beat(0.32, 0.1);
        sweep('kantele', 0.13, 2, 12);
        if (k >= 8) bass(0.13);
        if (k >= 16) sweep('harp', 0.11);
        if (k >= 20) pad('cello', -12, 0.05);
      } else if (place === SPRUCE) {
        beat(0.4, 0.13);
        bass(0.19);
        sweep('harp', 0.15);
        if (k >= 8) pad('cello', -12, 0.075);
        if (k >= 16) shake(0.05);
        if (k >= 24) pad('violin', 0, 0.045);
        if (left === 2) rise(0.1);
      } else if (place === LAKE) {
        if (k === 0) play('cranes', t, 0.32, 1, sounds, 0.4);
        beat(0.42, 0.13, 0.12);
        bass(0.2);
        pad('cello', -12, 0.075);
        sweep('harp', 0.16, k >= 16 ? 1 : 2);
        if (k >= 8) pad('violin', 0, 0.065);
        if (k >= 16) theme('horn', -24, 0.13, 0, 5);
        if (k >= 24) shake(0.05);
      } else if (place === TAPIO) {
        if (i < WAKES) { // nearly silent: a drum, a deep string, single drops
          beat(0.36, 0.09);
          tone('cello', 38, t - 0.05, 0.12, band, 0.4, slow);
          tone('kantele', [86, 81, 78, 81][k % 4], t + 3 * step, 0.08, band, 1);
          if (i === WAKES - 2) rise(0.24);
        } else {
          beat(0.42, 0.13, 0.32);
          bass(0.2);
          pad('cello', -12, 0.08);
          pad('violin', 0, 0.08);
          sweep('harp', 0.15, 1);
          if (k >= 20) pad('horn', -12, 0.06, chord.notes.slice(1));
          if (k >= 28) pulse(0.05);
          if (left === 2) rise(0.2);
        }
      } else if (place === FOX) {
        beat(0.45, 0.15, 0.36);
        play('deep', t + bar * CLAP, 0.16, 1.2, music, 0.3);
        bass(0.21);
        pad('cello', -12, 0.075);
        pad('violin', 0, 0.06);
        sweep('harp', 0.14, 1);
        theme('violin', 0, 0.13);
        shake(0.06, 2);
        if (k >= 16) { pulse(0.055); theme('horn', -12, 0.11); }
        if (left <= 4) for (let j = 4; j < 8; j++) play('deep', t + j * step, 0.08 + (4 - left) * 0.03 + j * 0.01, 1.1, music, 0.3); // the drums run towards it
        if (left === 2) rise(0.32);
      } else if (place === HIMMELI) {
        if (k === 0 || i === LIFTS) { play('swell', t - bar * 0.2, 0.3, 1.25, band, 0.6); play('deep', t, 0.6, 0.75, music, 0.9); }
        beat(0.48, 0.16, 0.4);
        play('deep', t + bar * CLAP, 0.22, 1.2, music, 0.3);
        play('deep', t + 7 * step, 0.12, 1.35, music, 0.3);
        bass(0.22);
        pad('cello', -12, 0.08);
        pad('violin', 0, 0.06);
        sweep('harp', 0.14, 1);
        theme('violin', 0, 0.14);
        theme('violin', 12, 0.075);
        theme('horn', -12, 0.13);
        pad('horn', -12, 0.05, chord.notes.slice(1));
        pulse(0.055);
        shake(0.06, 2);
        if (i >= LIFTS) sweep('kantele', 0.09, 1, 24);
        if (i === LIFTS - 2 || left === 2) rise(0.32);
      } else if (place === CLOUD) { // the drums are gone. Only air
        play('tap', t + bar * CLAP, 0.03, 1.4, music, 0.4);
        if (left > 4) { pad('violin', 0, 0.075); pad('violin', 12, 0.03, chord.notes.slice(0, 2)); }
        pad('cello', -12, left > 4 ? 0.07 : 0.05);
        sweep('harp', left > 8 ? 0.13 : 0.09);
      } else if (place === HOME) { // the way it began
        beat(0.26, 0.08);
        sweep('kantele', 0.13, 2, 12);
        if (k >= 4) bass(0.12);
      }
      if (times > 3 && place < CLOUD) play('tap', t + 7 * step, 0.08, 1, music, 0.25);
    },
    /** The last chord, when the door opens. */
    end(t = ctx.currentTime) {
      [62, 69, 74, 78, 81, 86].forEach((n, j) => tone(j < 2 ? 'harp' : 'kantele', n, t + 0.1 + j * 0.14, 0.3, music, 0.8));
      for (const [kind, n, v] of [['cello', 38, 0.17], ['cello', 50, 0.08], ['violin', 62, 0.05], ['violin', 69, 0.05]] as const) tone(kind, n, t + 0.1, v, music, 0.6, { up: 0.6, hold: 1.2, down: 1.5 });
    },
    rain(v: number, t = ctx.currentTime) { rainBus.gain.setTargetAtTime(v * 0.22, t, 0.8); },
    pick(row: number, between: boolean, t = ctx.currentTime) {
      const place = placeAt(row), note = LEAD[place][(row - STARTS[place]) % 8][between ? 0 : 1] + key(row);
      play('pop', t, 0.13, 1, sounds);
      tone('kantele', note, t, 0.5, sounds, place === CLOUD ? 1 : 0.5);
      if (place >= TAPIO && place < HOME) tone('harp', note - 12, t, 0.2, sounds, 0.5);
    },
    stumble(t = ctx.currentTime) {
      band.gain.setTargetAtTime(0.35, t, 0.05); // the band steps back for a moment
      band.gain.setTargetAtTime(1, t + 0.6, 0.4);
      play('tap', t, 0.4, 0.6, sounds, 0.2);
    },
    jacket(t = ctx.currentTime) { play('whoosh', t, 0.3, 0.8, sounds, 0.3); [86, 81, 78, 74].forEach((n, k) => tone('kantele', n, t + 0.1 + k * 0.1, 0.35, sounds, 0.6)); },
  };
}

export async function makeSound() {
  const ctx = new AudioContext(), mix = makeMixer(ctx, await loadBank(ctx));
  let zero = 0, first = 0, starts: number[] = [], planned = 0, delay = 0;
  const time = (n: number) => {
    while (starts.length <= n) starts.push(starts.length ? starts.at(-1)! + barSeconds(first + starts.length - 1) : 0);
    return starts[n];
  };
  return {
    ctx, mix,
    start(bar: number) { first = bar; starts = []; planned = 0; zero = ctx.currentTime + 0.12; delay = ctx.outputLatency || ctx.baseLatency || 0; },
    /** Where in the music the player's ears are right now, in bars. */
    at() {
      const t = Math.max(0, ctx.currentTime - zero - delay);
      let n = 0;
      while (time(n + 1) <= t) n++;
      return first + n + (t - time(n)) / (time(n + 1) - time(n));
    },
    keepUp(times: number) { for (; zero + time(planned) < ctx.currentTime + 0.2; planned++) mix.bar(first + planned, zero + time(planned), time(planned + 1) - time(planned), times); },
  };
}

/** For measuring how loud it is: some bars of the piece, faster than real time, without a speaker. */
export async function record(from: number, bars: number, music: number, sounds: number) {
  let long = 0;
  for (let i = from; i < from + bars; i++) long += barSeconds(i);
  const ctx = new OfflineAudioContext(2, Math.ceil((long + 0.3) * 44100), 44100), mix = makeMixer(ctx, await loadBank(ctx));
  mix.volume(music, sounds);
  let t = 0.1;
  for (let i = from; i < from + bars; i++) {
    const bar = barSeconds(i), place = placeAt(i);
    mix.bar(i, t, bar, 4);
    if (i % 5 !== 4) { mix.pick(i, false, t + bar * CROSS); if (PLACES[place].between && i % 2) mix.pick(i, true, t + bar * BETWEEN); }
    t += bar;
  }
  const all = await ctx.startRendering();
  return [all.getChannelData(0), all.getChannelData(1)];
}
