// The orchestra for the finished track: who plays each voice of the score, and in what hall. Only used for baking (see scripts/bake.md),
// because every note here is played by several instruments at once. The recipes in players.json were chosen by ear, one instrument at a time.
import notes from './notes.json';
import players from './players.json';
import { deepString, dice } from './kantele.ts';
import type { Note } from './score.ts';

type From = string | { string: { ring: number; bright: number; soft: number; pick?: number } } | { wave: OscillatorType };
type Part = { from: From; up?: number; at?: number; v?: number; cents?: number; side?: number; attack?: number; release?: number; end?: number; rate?: number; hz?: number; slide?: number[]; shake?: number[]; eq?: (string | number)[][] };
export type Player = { name: string; parts: Part[]; eq?: (string | number)[][]; drive?: number; room?: number[]; ref: number; level: number }; // ref: how loud a note was when the sound was chosen. level: so that the voice keeps its place in the balance
const TONES = notes as unknown as Record<string, [string, number][]>, PLAYERS = players as unknown as Record<string, Player>;
const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const hasPlayer = (voice: string) => voice in PLAYERS;

export function makeOrchestra(ctx: BaseAudioContext, bank: Map<string, AudioBuffer>, to: AudioNode) {
  const rate = ctx.sampleRate, kept = new Map<string, AudioBuffer>(), peaks = new Map<AudioBuffer, number>(), seats = new Map<string, AudioNode>();
  const once = (key: string, seconds: number, channels: number, fill: (d: Float32Array, c: number) => void) => {
    let b = kept.get(key);
    if (!b) { b = ctx.createBuffer(channels, Math.ceil(seconds * rate), rate); for (let c = 0; c < channels; c++) fill(b.getChannelData(c), c); kept.set(key, b); }
    return b;
  };
  const peak = (b: AudioBuffer) => { let top = peaks.get(b); if (!top) { top = b.getChannelData(0).reduce((a, x) => Math.max(a, Math.abs(x)), 0) || 1; peaks.set(b, top); } return top; };
  const chain = (eq: (string | number)[][] | undefined, next: AudioNode) => [...eq ?? []].reduceRight<AudioNode>((n, [type, hz, q = 0.7, db = 0]) => { const b = ctx.createBiquadFilter(); b.type = type as BiquadFilterType; b.frequency.value = Number(hz); b.Q.value = Number(q); b.gain.value = Number(db); b.connect(n); return b; }, next);
  const hall = (seconds: number, bright: number) => once(`hall ${seconds} ${bright}`, seconds, 2, (d, c) => { const r = dice(7 + c); let s = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; s += (r() - s) * bright * (1 - t * 0.7); d[i] = s * (1 - t) ** 3 * Math.min(1, i / (rate * 0.02)); } });
  // Three halls that everybody shares, so that it is one place: a wooden room, the forest, the hills
  const halls = new Map<number, AudioNode>(), hallFor = (seconds: number) => {
    const long = seconds < 1.4 ? 1.1 : seconds < 2.3 ? 2 : 2.8;
    let c = halls.get(long);
    if (!c) { const n = ctx.createConvolver(); n.buffer = hall(long, 0.34); n.connect(to); halls.set(long, c = n); }
    return c;
  };
  const seat = (voice: string, p: Player) => {
    const there = seats.get(voice);
    if (there) return there;
    const out = ctx.createGain(), sum = ctx.createGain();
    let tail: AudioNode = ctx.createGain();
    out.gain.value = p.level;
    out.connect(to);
    sum.connect(chain(p.eq, tail));
    if (p.drive) { const w = ctx.createWaveShaper(), much = p.drive; w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * much)); w.oversample = '4x'; tail.connect(w); tail = w; }
    tail.connect(out);
    if (p.room) { const g = ctx.createGain(); g.gain.value = p.room[0] * 3 * p.level; tail.connect(g).connect(hallFor(p.room[1])); }
    seats.set(voice, sum);
    return sum;
  };
  /** One note, at t. hold in seconds, 0: let it ring. */
  return (n: Note, when: number, hold: number) => {
    const p = PLAYERS[n.voice], sum = seat(n.voice, p);
    for (const q of p.parts) {
      const { from, up = 0, v = 1, cents = 0 } = q, t = Math.max(0, when + (q.at ?? 0)), hz = q.hz ?? hzOf(n.midi + up);
      let s: AudioBufferSourceNode | OscillatorNode, level = 0.4, pitch: AudioParam;
      if (typeof from === 'object' && 'wave' in from) { const o = ctx.createOscillator(); o.type = from.wave; o.frequency.value = hz; o.detune.value = cents; pitch = o.frequency; s = o; }
      else {
        const b = ctx.createBufferSource(), tones = typeof from === 'string' ? TONES[from] : undefined;
        let sound: AudioBuffer | undefined, speed = q.rate ?? 1;
        if (typeof from === 'object') { const x = from.string; sound = once(JSON.stringify([x, n.midi + up]), Math.min(6, x.ring + 1), 1, d => d.set(deepString(rate, hz, x, d.length))); }
        else if (from === 'noise') { sound = once('noise', 4, 1, d => { const r = dice(5); for (let i = 0; i < d.length; i++) d[i] = r(); }); b.loop = true; }
        else if (tones) { const [file, real] = tones.reduce((a, c) => Math.abs(Math.log(c[1] / hz)) < Math.abs(Math.log(a[1] / hz)) ? c : a); sound = bank.get(file.replace(/\.\w+$/, '')); speed = hz / real; }
        else sound = bank.get(from);
        if (!sound) { console.error(`no sound for ${n.voice}: ${JSON.stringify(from)}`); continue; }
        b.buffer = sound;
        b.playbackRate.value = speed * 2 ** (cents / 1200);
        level = 0.5 / peak(sound);
        pitch = b.playbackRate;
        s = b;
      }
      if (q.slide) { const x = pitch.value; pitch.setValueAtTime(x * q.slide[0], t); pitch.exponentialRampToValueAtTime(x, t + q.slide[1]); }
      if (q.shake) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = q.shake[1]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(q.shake[0], t + 0.3); o.connect(g).connect(s.detune); o.start(t); o.stop(t + hold + 4); }
      const g = ctx.createGain(), pan = ctx.createStereoPanner(), full = level * v * n.v / p.ref;
      pan.pan.value = q.side ?? 0;
      s.connect(g).connect(pan).connect(q.eq ? chain(q.eq, sum) : sum);
      g.gain.setValueAtTime(0.0001, t);
      if (hold && q.end == null) {
        const rise = Math.min(q.attack ?? 0.12, hold * 0.8), down = n.grow ? 0.05 : q.release ?? 0.3; // what grows is cut, into the moment it leads to
        g.gain.linearRampToValueAtTime(n.grow ? full * 0.06 : full, t + rise);
        if (n.grow) g.gain.exponentialRampToValueAtTime(full, t + hold);
        g.gain.setValueAtTime(full, t + hold);
        g.gain.linearRampToValueAtTime(0, t + hold + down);
        s.start(t);
        s.stop(t + hold + down + 0.02);
      } else {
        const stay = q.end ?? (typeof from === 'object' && 'wave' in from || from === 'noise' ? 0.3 : 3);
        g.gain.linearRampToValueAtTime(full, t + (q.attack ?? 0.002));
        g.gain.setTargetAtTime(0, t + Math.max(q.attack ?? 0.002, stay * 0.3), stay * 0.22);
        s.start(t);
        s.stop(t + stay * 1.5 + 0.1);
      }
    }
  };
}
