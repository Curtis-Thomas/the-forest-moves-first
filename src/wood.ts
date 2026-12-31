import * as THREE from 'three';
import { BIRCH, LAKE, SPRUCE, STARTS, TAPIO, WAKES, blend } from '../core/balance.ts';
import type { Now, Scene } from './scene.ts';
import { oldSpruce } from './shapes.ts';

// The high points of the three woods, painted once into one picture and drawn as soft standing cards, all in one go.
// Birches: slanting light, golden seeds, and a gust of leaves that follows the strings. Spruces: calm giants, real
// trees and no cards, that end before the lake. The old forest: eyes in the dark, and when it wakes Tapio himself, with the animals that come to listen.
// Kalevala, poem 14: "Metsan ukko halliparta, havuhattu, naavaturkki", grey beard, a hat of spruce twigs, a coat of beard lichen.
// Poem 41: squirrels, ermines, elk, lynxes, wolves and the bear come to hear the kantele.
const SIZE = 2048;
type Box = [number, number, number, number]; // x, y, width, height in the picture
const BOX = {
  coat: [0, 0, 1024, 1024], head: [1024, 0, 1024, 1024],
  elk: [512, 1024, 512, 512], bear: [1024, 1024, 512, 512], wolf: [1536, 1024, 512, 512], lynx: [512, 1536, 384, 384],
  squirrel: [896, 1536, 256, 256], ermine: [1152, 1536, 256, 256], leaf: [896, 1792, 128, 128], glow: [1024, 1792, 256, 256],
  eyes: [1280, 1792, 256, 128], root: [1408, 1536, 640, 224], shaft: [1792, 1792, 256, 256], lids: [512, 1920, 384, 128],
} satisfies Record<string, Box>;
type Picture = keyof typeof BOX;
const luck = (n: number) => { const s = Math.sin(n * 127.1 + 11.3) * 43758.5453; return s - Math.floor(s); };
const soft = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

type Line = [number, number][];
/** A closed line through the points, round like a brush would draw it. */
function around(p: Path2D, points: Line, k: number, tight = 0.5) {
  const n = points.length, at = (i: number) => points[(i + n) % n];
  p.moveTo(at(0)[0] * k, at(0)[1] * k);
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = tight / 3 * 1.0;
    p.bezierCurveTo((b[0] + (c[0] - a[0]) * t) * k, (b[1] + (c[1] - a[1]) * t) * k, (c[0] - (d[0] - b[0]) * t) * k, (c[1] - (d[1] - b[1]) * t) * k, c[0] * k, c[1] * k);
  }
  p.closePath();
}
// The animals, in a square of 100, looking to the right. The second list has sharper corners: antlers, claws, tufts.
const BEASTS: Record<'elk' | 'bear' | 'wolf' | 'lynx' | 'squirrel' | 'ermine', { round: Line[]; sharp: Line[]; eye: [number, number] }> = {
  elk: { eye: [77.5, 31.5], round: [
    [[15, 50], [20, 45], [31, 43], [44, 41], [54, 36], [60, 34], [67, 31], [73, 27], [78, 26.5], [83, 30], [89, 36], [94, 41], [95, 46], [90, 48], [84, 44.5], [79, 42], [77, 44], [76.5, 50], [74, 45], [71, 48], [70, 55], [66, 62], [54, 63], [40, 60], [29, 62], [19, 62]],
    [[15, 50], [28, 50], [30, 60], [26, 69], [24.5, 75], [26, 86], [26, 97], [21, 97], [21.5, 86], [19.5, 76], [18, 66], [14, 58]],
    [[26, 54], [36, 56], [33, 66], [32, 74], [34, 86], [34, 96], [30, 96], [30, 86], [28, 75], [27, 66]],
    [[56, 50], [68, 50], [66, 64], [64, 74], [64, 86], [64, 97], [59.5, 97], [60, 86], [59.5, 74], [57, 62]],
    [[64, 50], [71, 50], [71, 62], [70, 74], [71.5, 86], [72, 96], [67.5, 96], [67, 86], [66, 74], [65, 62]],
    [[12, 50], [15, 49], [16, 56], [13, 59]]],
  sharp: [
    [[73, 28], [66, 23], [63, 24.5], [67, 28.5]],
    [[75, 27], [73, 22], [66, 20], [58, 19], [51, 14], [50, 7], [54, 11.5], [55, 3], [59, 10.5], [62, 2], [64.5, 10.5], [69, 4], [69.5, 13], [73, 17], [77, 21], [78, 27]],
    [[78, 27], [79, 21], [83, 18], [88, 15], [92, 8], [92.5, 14], [98, 9], [96, 16.5], [99.5, 16], [94, 21.5], [87, 23.5], [82, 24.5], [80.5, 28]]] },
  bear: { eye: [62.5, 27.5], round: [
    [[20, 92], [15, 80], [16, 64], [22, 50], [31, 40], [40, 32], [45, 24], [51, 19.5], [58, 20], [64, 23.5], [71, 28], [77, 31], [78, 35], [73, 38], [66, 39], [61, 42], [62, 49], [65, 58], [66, 68], [64, 80], [60, 92], [40, 96]],
    [[47, 23], [44.5, 17], [48, 13], [53, 15], [54, 21]], [[55, 20], [55, 15.5], [59, 14.5], [61, 18], [60, 22]],
    [[52, 48], [62, 48], [69, 57], [75, 65], [80, 70], [79, 75], [73, 74], [65, 67], [57, 61]],
    [[44, 80], [56, 74], [70, 78], [80, 85], [87, 84], [90, 90], [87, 96], [70, 97], [46, 97]], [[18, 86], [30, 84], [44, 96], [26, 97], [17, 95]]],
  sharp: [] },
  wolf: { eye: [68, 26.5], round: [
    [[36, 92], [32, 80], [34, 66], [40, 53], [47, 43], [51, 34], [53, 25], [58, 19.5], [65, 19], [71, 23], [77, 27.5], [85, 30.5], [86.5, 33.5], [82, 36], [75, 37], [70, 40], [69, 48], [70, 58], [68, 68], [60, 78], [54, 94]],
    [[60, 58], [69, 56], [69, 70], [68, 84], [71, 92], [75, 95], [73, 97], [64, 97], [63, 84], [61, 72]],
    [[34, 78], [46, 74], [55, 82], [56, 92], [62, 95], [60, 97], [38, 97]],
    [[36, 90], [28, 88], [18, 90], [9, 95], [8, 98], [20, 98], [36, 97]]],
  sharp: [[[53, 27], [52, 9], [55, 10], [61, 20]], [[60, 21], [63, 8], [66, 10], [68, 22]], [[52, 36], [46, 40], [50, 41], [44, 47], [50, 48], [45, 55], [60, 52], [66, 42]]] },
  lynx: { eye: [66, 28], round: [
    [[34, 92], [29, 80], [31, 66], [37, 54], [44, 45], [49, 38], [51, 29], [56, 22], [63, 20], [70, 23], [75, 28], [78, 32], [75, 36], [70, 39], [67, 44], [69, 54], [69, 66], [62, 78], [54, 94]],
    [[60, 56], [69, 55], [70, 70], [69, 86], [74, 92], [76, 96], [63, 97], [61, 84], [60, 70]],
    [[30, 78], [44, 72], [56, 80], [58, 91], [64, 95], [62, 97], [34, 97]], [[33, 80], [25, 78], [20, 82], [22, 87], [33, 90]]],
  sharp: [[[50, 28], [50, 15], [48, 5], [51.5, 14], [59, 21]], [[62, 21], [66.5, 14], [69, 5], [69, 15], [72, 25]], [[52, 33], [48, 42], [52, 41], [52, 49], [57, 44], [60, 50], [64, 43], [68, 46], [69, 38], [60, 33]]] },
  squirrel: { eye: [68, 35], round: [
    [[52, 92], [47, 80], [48, 66], [53, 54], [56, 44], [58, 35], [64, 29], [71, 30], [77, 35], [80, 39], [77, 42], [70, 44], [68, 50], [70, 60], [70, 72], [68, 84], [74, 92], [73, 96], [54, 96]],
    [[62, 53], [70, 52], [77, 50], [79, 53], [73, 57], [66, 60]],
    [[54, 94], [40, 95], [27, 88], [20, 72], [22, 54], [30, 42], [28, 30], [20, 24], [12, 27], [15, 16], [27, 11], [39, 18], [44, 32], [42, 48], [42, 62], [46, 76], [54, 84]]],
  sharp: [[[60, 32], [58, 18], [62, 21], [66, 30]], [[65, 30], [66, 17], [69, 21], [71, 31]]] },
  ermine: { eye: [60, 18], round: [
    [[42, 94], [39, 80], [42, 64], [45, 48], [46, 32], [48, 20], [53, 12], [60, 11], [67, 16], [71, 21], [68, 24], [61, 26], [58, 32], [58, 46], [61, 60], [62, 78], [60, 94], [66, 97], [44, 97]],
    [[56, 36], [64, 40], [66, 45], [62, 46], [56, 43]], [[44, 92], [32, 95], [20, 91], [8, 92], [8, 95], [20, 97], [44, 97]], [[49, 15], [47, 10], [50, 7], [54, 9], [54, 14]]],
  sharp: [] },
};

function paint() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  /** Draws into one box, with nothing running over its edge. */
  const inBox = (name: Picture, draw: (w: number, h: number) => void) => {
    const [x, y, w, h] = BOX[name];
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
    draw(w, h);
    c.restore();
  };
  /** Another sheet of the same size, for shapes that get their light by laying dark ones over bright ones. */
  const sheet = (w: number, h: number) => { const s = document.createElement('canvas'); s.width = w; s.height = h; const q = s.getContext('2d')!; q.lineCap = q.lineJoin = 'round'; return q; };
  const shade = (q: CanvasRenderingContext2D, s: CanvasImageSource, blur: number, dx: number, dy: number, color: string) => { q.save(); q.shadowColor = color; q.shadowBlur = blur; q.shadowOffsetX = dx + 4000; q.shadowOffsetY = dy; q.drawImage(s, -4000, 0); q.restore(); };
  /** A silhouette with light on its edge: bright all over, then the same shape, dark and blurred, laid over it a little lower. */
  const figure = (name: Picture, shape: (q: CanvasRenderingContext2D) => void, rim: string, low: string, high: string, blur: number, dx: number, dy: number, more?: (q: CanvasRenderingContext2D) => void) => inBox(name, (w, h) => {
    const mask = sheet(w, h); mask.fillStyle = mask.strokeStyle = '#fff'; shape(mask);
    const dark = sheet(w, h), g = dark.createLinearGradient(0, 0, 0, h);
    dark.drawImage(mask.canvas, 0, 0);
    dark.globalCompositeOperation = 'source-in';
    dark.fillStyle = rim; dark.fillRect(0, 0, w, h);
    dark.globalCompositeOperation = 'source-atop';
    g.addColorStop(0, high); g.addColorStop(1, low);
    for (let k = 0; k < 2; k++) shade(dark, mask.canvas, blur, dx, dy, high);
    const inner = sheet(w, h); shade(inner, mask.canvas, blur * 1.6, dx * 1.8, dy * 1.8, '#000');
    inner.globalCompositeOperation = 'source-in'; inner.fillStyle = g; inner.fillRect(0, 0, w, h);
    dark.drawImage(inner.canvas, 0, 0);
    more?.(dark);
    c.globalAlpha = 0.5; shade(c, mask.canvas, blur * 1.7, 0, 0, rim); c.globalAlpha = 1; // a breath of light around it
    c.drawImage(dark.canvas, 0, 0);
  });

  for (const [name, b] of Object.entries(BEASTS) as [keyof typeof BEASTS, typeof BEASTS['elk']][]) {
    const k = BOX[name][2] / 100 * 0.94, off = BOX[name][2] * 0.03;
    figure(name, q => {
      q.translate(off, off);
      for (const l of b.round) { const p = new Path2D(); around(p, l, k); q.fill(p); }
      for (const l of b.sharp) { const p = new Path2D(); around(p, l, k, 0.14); q.fill(p); }
      q.setTransform(1, 0, 0, 1, 0, 0);
    }, '#b4ffe8', '#0a3440', '#1a6a70', k * 1.5, k * -0.5, k * 1.25, q => {
      for (let n = 0; n < 420; n++) { const x = luck(n) * 100 * k, y = luck(n + 500) * 100 * k, l = k * (2 + luck(n + 900) * 3); q.strokeStyle = n % 3 ? 'rgba(90,220,200,.10)' : 'rgba(3,20,28,.25)'; q.lineWidth = k * 0.28; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x - l * 0.2, y + l * 0.5, x - l * 0.7, y + l); q.stroke(); } // fur
      for (let n = 0; n < 46; n++) { q.fillStyle = `rgba(190,255,235,${0.25 + luck(n + 77) * 0.5})`; q.beginPath(); q.arc(luck(n + 31) * 100 * k, luck(n + 63) * 100 * k, k * (0.18 + luck(n + 5) * 0.3), 0, 7); q.fill(); } // and stars in it
      const [ex, ey] = b.eye; q.fillStyle = '#f2ffd8'; q.beginPath(); q.ellipse(off + ex * k, off + ey * k, k * 0.85, k * 0.7, 0, 0, 7); q.fill();
    });
  }

  tapio(c, inBox, sheet, shade);

  inBox('leaf', () => { const g = c.createLinearGradient(20, 100, 100, 20); g.addColorStop(0, '#e08a1c'); g.addColorStop(1, '#ffe089'); c.fillStyle = g; c.beginPath(); c.moveTo(18, 110); c.bezierCurveTo(6, 50, 50, 14, 112, 14); c.bezierCurveTo(116, 74, 76, 118, 18, 110); c.fill(); c.strokeStyle = 'rgba(160,90,10,.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(18, 110); c.lineTo(94, 32); c.stroke(); });
  const round = (x: number, y: number, r: number, stops: [number, string][]) => { const g = c.createRadialGradient(x, y, 0, x, y, r); for (const [t, s] of stops) g.addColorStop(t, s); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  inBox('glow', () => round(128, 128, 127, [[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,.72)'], [0.35, 'rgba(255,255,255,.25)'], [0.7, 'rgba(255,255,255,.05)'], [1, 'rgba(255,255,255,0)']]));
  // Somebody small and curious: a soft round head with ears, and big round eyes
  inBox('eyes', () => {
    c.fillStyle = '#1c4a4a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(128 + s * 62, 30, 17, 25, s * 0.5, 0, 7); c.fill(); }
    const g = c.createRadialGradient(128, 60, 10, 128, 74, 96); g.addColorStop(0, '#2b6662'); g.addColorStop(1, '#143a3e'); c.fillStyle = g; c.beginPath(); c.ellipse(128, 74, 92, 50, 0, 0, 7); c.fill();
    for (const x of [88, 168]) { round(x, 70, 40, [[0, 'rgba(255,232,170,.5)'], [1, 'rgba(255,220,150,0)']]); c.fillStyle = '#ffe9b4'; c.beginPath(); c.arc(x, 70, 23, 0, 7); c.fill(); c.fillStyle = '#2a2018'; c.beginPath(); c.arc(x, 71, 16, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 6, 64, 5.5, 0, 7); c.arc(x + 6, 77, 2.4, 0, 7); c.fill(); }
    c.fillStyle = '#0d2628'; c.beginPath(); c.ellipse(128, 91, 7, 5, 0, 0, 7); c.fill();
  });
  inBox('shaft', (w, h) => { for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = Math.max(0, 1 - Math.abs(u)) ** 1.1 * (0.7 + 0.3 * Math.sin(u * 13) * Math.sin(u * 29 + 1)), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, `rgba(255,255,255,${v})`); g.addColorStop(0.65, `rgba(255,255,255,${v * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, 0, 1.02, h); } });
  // Roots that run along the path: a few long ones, each with side roots, and light in them
  inBox('root', (w, h) => {
    const wind = (n: number, x: number) => h / 2 + Math.sin(x / w * 6.283 * (1 + n % 2) + n * 2.1) * (16 + n * 9) + Math.sin(x / w * 6.283 * 3 + n) * 9;
    for (const [wide, color] of [[26, 'rgba(255,255,255,.07)'], [13, 'rgba(255,255,255,.16)'], [5, 'rgba(255,255,255,.95)']] as [number, string][]) {
      c.strokeStyle = color;
      for (let n = 0; n < 4; n++) {
        c.lineWidth = wide * (1 - n * 0.17); c.beginPath(); for (let x = -8; x <= w + 8; x += 8) c.lineTo(x, wind(n, x)); c.stroke();
        for (let k = 0; k < 4; k++) { const x = (k + 0.3 + luck(n * 9 + k) * 0.5) * w / 4, s = (k + n) % 2 ? 1 : -1, l = 30 + luck(n + k * 5) * 34, y = wind(n, x); c.lineWidth = wide * 0.5; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * 0.5, y + s * l * 0.2, x + l * 0.7, y + s * l * 0.7, x + l * 1.4, y + s * l * 0.8); c.stroke(); }
      }
    }
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  return t;
}
type InBox = (name: Picture, draw: (w: number, h: number) => void) => void;
type Sheet = (w: number, h: number) => CanvasRenderingContext2D;

/** Tapio, the old man of the forest: a hill of beard lichen, a long grey beard, a hat of spruce boughs, and a calm face of wood. */
function tapio(c: CanvasRenderingContext2D, inBox: InBox, sheet: Sheet, shade: (q: CanvasRenderingContext2D, s: CanvasImageSource, blur: number, dx: number, dy: number, color: string) => void) {
  /** Hanging strands, from the back to the front, darker behind and lighter in front. */
  const strands = (q: CanvasRenderingContext2D, many: number, seed: number, place: (a: number, b: number) => [number, number, number, number], color: (b: number, a: number) => string, wide: number) => {
    for (let n = 0; n < many; n++) {
      const b = n / many, a = luck(n * 1.7 + seed), [x, y, l, lean] = place(a, b), w = Math.sin(n * 2.4) * 9;
      q.strokeStyle = color(b, a); q.lineWidth = wide * (0.5 + luck(n + seed * 3) * 0.9);
      q.beginPath(); q.moveTo(x, y); q.bezierCurveTo(x + lean * 0.3 + w, y + l * 0.35, x + lean * 0.7 - w, y + l * 0.7, x + lean, y + l); q.stroke();
    }
  };
  const mixed = (a: number[], b: number[], t: number, alpha = 1) => `rgba(${a.map((v, k) => Math.round(v + (b[k] - v) * Math.max(0, Math.min(1, t)))).join()},${alpha})`;
  inBox('coat', (w, h) => {
    const q = sheet(w, h);
    // The hill of his shoulders
    const top = (x: number) => { const u = Math.abs(x - 512) / 500; return 205 + 250 * u ** 2 + 420 * u ** 9 + 10 * Math.sin(x * 0.045); };
    q.beginPath(); q.moveTo(20, h); for (let x = 20; x <= 1004; x += 8) q.lineTo(x, top(x) + 12); q.lineTo(1004, h); q.closePath();
    const g = q.createLinearGradient(0, 200, 0, h); g.addColorStop(0, '#1c4a3c'); g.addColorStop(0.5, '#12332c'); g.addColorStop(1, '#0a2020'); q.fillStyle = g; q.fill();
    strands(q, 2300, 3, (a, b) => { const x = 14 + a * 996; return [x, top(x) + (1 - b) * 640 * luck(b * 991) - 4, 90 + luck(a * 777 + b) * 130, (x - 512) * 0.09]; }, (b, a) => mixed([12, 42, 38], [84, 138, 104], b * b * (0.55 + 0.45 * luck(a * 313)), 0.8), 5);
    // Light along the shoulders
    strands(q, 620, 9, a => { const x = 14 + a * 996; return [x, top(x) - 6 + luck(a * 55) * 16, 26 + luck(a * 91) * 64, (x - 512) * 0.07]; }, (b, a) => mixed([112, 170, 128], [198, 232, 190], luck(a * 131), 0.28 + b * 0.32), 3);
    // A few small lights live in the coat
    for (let n = 0; n < 34; n++) { const x = 40 + luck(n + 7) * 940, y = top(x) + 40 + luck(n + 207) * 560, r = 2 + luck(n + 407) * 4, l = q.createRadialGradient(x, y, 0, x, y, r * 4); l.addColorStop(0, 'rgba(255,226,150,.8)'); l.addColorStop(1, 'rgba(255,214,130,0)'); q.fillStyle = l; q.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); }
    // It melts into the forest below
    q.globalCompositeOperation = 'destination-in'; const f = q.createLinearGradient(0, h * 0.62, 0, h * 0.98); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = f; q.fillRect(0, 0, w, h);
    const e = q.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.13, '#000'); e.addColorStop(0.87, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = e; q.fillRect(0, 0, w, h);
    c.globalAlpha = 0.55; shade(c, q.canvas, 40, 0, 0, '#2fae9c'); c.globalAlpha = 1;
    c.drawImage(q.canvas, 0, 0);
  });
  inBox('head', (w, h) => {
    const q = sheet(w, h), X = 512, tip = (x: number, y: number) => [x, y] as [number, number];
    // Hair at the sides
    for (const s of [-1, 1]) strands(q, 260, 20 + s, a => [X + s * (118 + a * 62), 400 + a * 40, 230 + luck(a * 71) * 170, s * (26 + a * 44)], (b, a) => mixed([44, 78, 70], [150, 184, 160], b * luck(a * 17), 0.9), 6);
    // The face, like old wood
    const face = new Path2D(); around(face, [[-15, 32], [-16.5, 42], [-15, 54], [-10, 66], [0, 72], [10, 66], [15, 54], [16.5, 42], [15, 32], [0, 27]].map(([x, y]) => [x + 51.2, y + 3] as [number, number]), 10);
    const g = q.createLinearGradient(330, 300, 690, 760); g.addColorStop(0, '#aeae8a'); g.addColorStop(0.5, '#828c70'); g.addColorStop(1, '#4c665a'); q.fillStyle = g; q.fill(face);
    q.save(); q.clip(face);
    for (let n = 0; n < 90; n++) { const y = 330 + n * 4.6, d = 20 + luck(n) * 26; q.strokeStyle = n % 3 ? 'rgba(50,58,44,.2)' : 'rgba(236,228,190,.2)'; q.lineWidth = 1.5 + luck(n + 9) * 2; const x = X + (luck(n + 60) - 0.5) * 300; q.beginPath(); q.moveTo(x, y - d * 2); q.bezierCurveTo(x + 8, y, x - 8, y + d, x + 4, y + d * 2.4); q.stroke(); }
    for (const s of [-1, 1]) { const e = q.createRadialGradient(X + s * 72, 476, 8, X + s * 72, 476, 74); e.addColorStop(0, 'rgba(255,214,140,.5)'); e.addColorStop(0.5, 'rgba(120,104,70,.3)'); e.addColorStop(1, 'rgba(70,70,50,0)'); q.fillStyle = e; q.fillRect(X + s * 72 - 80, 396, 160, 160); }
    q.restore();
    // A long straight nose with light on its ridge
    const nose = new Path2D(); around(nose, [[50, 45], [52.4, 45], [53.6, 54], [56, 60.5], [54.5, 63.5], [51.2, 64.5], [47.9, 63.5], [46.4, 60.5], [48.8, 54]], 10);
    const n1 = q.createLinearGradient(465, 0, 560, 0); n1.addColorStop(0, '#d0caa0'); n1.addColorStop(0.45, '#a4a27e'); n1.addColorStop(1, '#6a705a'); q.fillStyle = n1; q.fill(nose);
    // Cheeks catch a little light
    for (const s of [-1, 1]) { const e = q.createRadialGradient(X + s * 92, 578, 4, X + s * 92, 578, 58); e.addColorStop(0, 'rgba(240,176,130,.42)'); e.addColorStop(1, 'rgba(240,176,130,0)'); q.fillStyle = e; q.fillRect(X + s * 92 - 60, 518, 120, 120); }
    // The grey beard: it falls from cheek to cheek, all the way down
    strands(q, 2300, 40, (a, b) => { const u = (a - 0.5) * 2, edge = Math.abs(u); return [X + u * 172, 646 - edge ** 2 * 128 + (1 - b) * 30 + luck(a * 333) * 22, (365 - edge ** 1.6 * 190) * (0.62 + luck(a * 91 + b) * 0.42), u * -34 * edge + Math.sin(a * 34 + b * 2) * 20]; }, (b, a) => mixed([84, 116, 106], [232, 240, 224], b * (0.12 + 0.88 * luck(a * 517) ** 1.4), 0.8), 4);
    // Moustache: out from the nose, and down into the beard
    for (const s of [-1, 1]) for (let n = 0; n < 230; n++) {
      const b = n / 230, a = luck(n * 1.9 + s * 5), x = X + s * (4 + a * 34), y = 632 + luck(n * 3.3) * 20, out = 66 + a * 74, down = 70 + luck(n * 7.7) * 90;
      q.strokeStyle = mixed([112, 142, 128], [244, 248, 234], b * (0.3 + 0.7 * luck(a * 219)), 0.8); q.lineWidth = 2 + luck(n) * 3; q.beginPath(); q.moveTo(x, y); q.bezierCurveTo(x + s * out * 0.55, y - 14, x + s * out, y + 14, x + s * out * 0.94, y + down); q.stroke();
    }
    // Heavy brows of moss
    for (const s of [-1, 1]) strands(q, 190, 80 + s, a => [X + s * (22 + a * 108), 426 - Math.sin(a * 3) * 14 + a * a * 14 + luck(a * 99) * 10, 18 + luck(a * 57) * 22, s * (20 + a * 40)], (b, a) => mixed([128, 152, 132], [240, 246, 226], b * luck(a * 401), 0.9), 5);
    // The hat: spruce boughs, layer over layer, with a point that bends a little, and cones and lights in it
    const bough = (x: number, y: number, dx: number, dy: number, b: number, thick: number) => {
      const l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
      const at = (f: number) => tip(x + dx * f, y + dy * f + Math.sin(f * 3.14) * l * -0.1);
      q.strokeStyle = '#0a2c30'; q.lineWidth = 5; q.beginPath(); for (let k = 0; k <= 8; k++) q.lineTo(...at(k / 8)); q.stroke();
      for (let k = 0; k < l / 3.4; k++) { const f = k / (l / 3.4), [px, py] = at(f), s = k % 2 ? 1 : -1, nl = thick * (1.05 - f * 0.55) * (0.75 + luck(k + x) * 0.5); q.strokeStyle = mixed([14, 56, 42], [138, 196, 128], b * (0.25 + 0.55 * f + 0.3 * luck(k * 3 + y)), 0.95); q.lineWidth = 3; q.beginPath(); q.moveTo(px, py); q.lineTo(px + nx * s * nl * 0.75 + dx / l * nl * 0.8, py + ny * s * nl * 0.75 + dy / l * nl * 0.8); q.stroke(); }
    };
    const body = new Path2D(); around(body, [[-20, 38], [-14, 27], [-8, 16], [-2, 8], [2, 6], [6, 11], [12, 24], [20, 38], [12, 42], [0, 42.5], [-12, 42]].map(([x, y]) => [x + 51.2, y] as [number, number]), 10, 0.8); q.fillStyle = '#08282c'; q.fill(body);
    for (let t = 0; t < 9; t++) for (let k = 0; k < 4 + t * 1.7; k++) {
      const f = t / 8, n = 4 + t * 1.7, u = (k + 0.5) / n * 2 - 1, half = 14 + 186 * f, x = X + 14 * (1 - f) + u * half * 0.86, y = 52 + f * 292 + Math.abs(u) * 20;
      bough(x, y, u * (50 + 78 * f), 52 + 26 * f + Math.abs(u) * -6, 0.3 + 0.45 * luck(t * 13 + k), 17 + f * 9);
    }
    // Antler like branches out of the hat, so he is a king as well
    const branch = (x: number, y: number, a: number, l: number, thick: number, deep: number) => {
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, bx = (x + ex) / 2 + Math.sin(a) * l * 0.12, by = (y + ey) / 2 - Math.cos(a) * l * 0.12;
      q.strokeStyle = '#8a9478'; q.lineWidth = thick; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(bx, by, ex, ey); q.stroke();
      q.strokeStyle = 'rgba(222,232,196,.75)'; q.lineWidth = Math.max(1.4, thick * 0.26); q.beginPath(); q.moveTo(x - thick * 0.25, y - thick * 0.2); q.quadraticCurveTo(bx - thick * 0.25, by - thick * 0.25, ex, ey); q.stroke();
      if (deep > 0) { const up = Math.cos(a) < 0 ? 1 : -1; branch(ex, ey, a + up * 0.42, l * 0.72, thick * 0.66, deep - 1); branch(bx, by, a + up * 0.95, l * 0.52, thick * 0.55, deep - 2); if (deep > 1) branch(ex, ey, a - up * 0.38, l * 0.55, thick * 0.55, deep - 2); }
      else { const g = q.createRadialGradient(ex, ey, 0, ex, ey, 11); g.addColorStop(0, 'rgba(236,255,214,.95)'); g.addColorStop(0.35, 'rgba(150,255,220,.4)'); g.addColorStop(1, 'rgba(120,255,220,0)'); q.fillStyle = g; q.fillRect(ex - 11, ey - 11, 22, 22); }
    };
    q.globalCompositeOperation = 'destination-over';
    for (const s of [-1, 1]) { branch(X + s * 128, 262, s < 0 ? Math.PI + 0.42 : -0.42, 132, 21, 3); branch(X + s * 96, 210, s < 0 ? Math.PI + 0.92 : -0.92, 72, 13, 1); }
    q.globalCompositeOperation = 'source-over';
    for (let n = 0; n < 9; n++) { const f = luck(n + 3), x = X + (luck(n + 43) - 0.5) * 2 * (20 + 190 * f), y = 80 + f * 310, r = 13, g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,226,150,.9)'); g.addColorStop(0.3, 'rgba(255,214,130,.3)'); g.addColorStop(1, 'rgba(255,214,130,0)'); q.fillStyle = g; q.fillRect(x - r, y - r, r * 2, r * 2); }
    c.globalAlpha = 0.6; shade(c, q.canvas, 34, 0, 0, '#36bfa8'); c.globalAlpha = 1;
    c.drawImage(q.canvas, 0, 0);
  });
  // His eyes, wide and mild, painted apart so that they can open
  inBox('lids', (w, h) => { for (const s of [-1, 1]) {
    const x = w / 2 + s * 108, g = c.createRadialGradient(x, 64, 0, x, 64, 62); g.addColorStop(0, 'rgba(255,240,190,.5)'); g.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = g; c.fillRect(x - 64, 0, 128, h);
    const eye = new Path2D(); eye.moveTo(x - 42, 72); eye.bezierCurveTo(x - 28, 32, x + 28, 32, x + 42, 72); eye.bezierCurveTo(x + 22, 84, x - 22, 84, x - 42, 72); // smiling: high above, and lifted from below
    c.fillStyle = '#f3efd4'; c.fill(eye); c.save(); c.clip(eye); c.fillStyle = '#a87428'; c.beginPath(); c.arc(x - s * 3, 60, 26, 0, 7); c.fill(); c.fillStyle = '#f0b850'; c.beginPath(); c.arc(x - s * 3, 65, 18, 0, 7); c.fill(); c.fillStyle = '#1d1712'; c.beginPath(); c.arc(x - s * 3, 60, 11.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - s * 3 - 7, 52, 5, 0, 7); c.fill(); c.restore();
    c.strokeStyle = '#5c5a42'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 43, 72); c.bezierCurveTo(x - 28, 30, x + 28, 30, x + 43, 72); c.stroke(); c.lineWidth = 2.5; for (const d of [6, 13]) { c.beginPath(); c.moveTo(x + s * 46, 66 + d * 0.6); c.lineTo(x + s * 60, 60 + d * 1.7); c.stroke(); } // laughter lines
  } });
}

const MOST = 520, SHORE = STARTS[LAKE] - 3; // the last bar of the spruce wood where something stands or lies. The water begins softly before its border

const As = { stands: 0, floats: 1, lies: 2 } as const;
type Card = { what: Picture; x: number; y: number; z: number; w: number; h: number; tint: THREE.Color; alpha: number; lean: number; add: number; as: number; live: number };
const TINT = (c: string) => new THREE.Color(c);
const EMBER = TINT('#ff8a48'), GOLD = TINT('#ffe2b0'), WHITE = TINT('#ffffff'), SUNNY = TINT('#ffca78'), SEED = TINT('#ffd98c'), DARK = TINT('#120d08'), MIST = TINT('#ffc49a'), NIGHT = TINT('#4fd8c0');

/** The giants of the spruce wood: two shapes, each drawn in one go. The low sun shines through the tips of the boughs, and mist lies at their feet. */
function makeGiants() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 aKind; varying vec3 vKind; varying vec3 vOwn; varying float vHigh;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vKind = aKind; vOwn = position; vHigh = (instanceMatrix * vec4(position, 1.0)).y;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vKind; varying vec3 vOwn; varying float vHigh;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
      float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float turn = atan(vOwn.z, vOwn.x), fine = smoothstep(60.0, 22.0, vViewPosition.z), bark = step(0.5, vKind.x);
        // Bark in long plates. On the boughs many thin twigs hang down to the hem, and between them the hem is open, like a comb
        float plates = grain(vec2(abs(turn) * 7.0, vOwn.y * 42.0)) * 0.6 + grain(vec2(abs(turn) * 17.0, vOwn.y * 120.0)) * 0.4, line = turn * 34.0;
        float twigs = grain(vec2(line, vOwn.y * 45.0)) * 0.65 + grain(vec2(line * 2.6, vOwn.y * 160.0)) * 0.35, twig = smoothstep(0.25, 0.7, twigs);
        if (bark < 0.5 && vKind.z > 0.5 + 0.85 * twigs + 0.5 * (1.0 - fine)) discard;
        diffuseColor.rgb *= mix(1.0, mix((0.6 + 0.65 * twig) * (0.38 + 0.75 * vKind.y), 0.35 + 1.25 * smoothstep(0.25, 0.7, plates), bark), 0.35 + 0.65 * fine);
        if (!gl_FrontFacing) diffuseColor.rgb *= 0.62;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float sunny = dot(normal, normalize((viewMatrix * vec4(-0.86, 0.2, -0.46, 0.0)).xyz)); // the sun stands low, ahead and to the left
        totalEmissiveRadiance += vec3(1.0, 0.52, 0.2) * smoothstep(-0.1, 1.0, sunny) * mix(0.02 + 0.5 * vKind.y * vKind.y * vKind.y * (0.4 + 0.6 * twig), 0.2 * plates, bark);`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.6 * exp(-max(0.0, vHigh) * 0.3) * smoothstep(18.0, 70.0, vFogDepth));`);
  };
  return [oldSpruce(3, 0.185, 0.2), oldSpruce(12, 0.16, 0.27)].map(g => { const t = new THREE.InstancedMesh(g, m, 32); t.frustumCulled = false; t.count = 0; return t; });
}

export function makeWood(): Scene {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), data = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const place = data(4), size = data(4), rect = data(4), tint = data(4);
  g.setAttribute('aPlace', place); g.setAttribute('aSize', size); g.setAttribute('aRect', rect); g.setAttribute('aTint', tint);
  const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: null as THREE.Texture | null }, uTime: { value: 0 } };
  const cards = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 aPlace, aSize, aRect, aTint; varying vec2 vUv, vIn; varying vec4 vTint; varying float vAdd, vLive;
      #include <fog_pars_vertex>
      void main() {
        // aPlace.w: lean. aSize: wide, tall, how (0 stands, 1 floats, 2 lies), add + 2 * live
        vec2 p = position.xy; if (aSize.z < 0.5) p.y += 0.5; p *= aSize.xy;
        float s = sin(aPlace.w), c = cos(aPlace.w); p = vec2(p.x * c + p.y * s, p.y * c - p.x * s);
        vec3 at = aPlace.xyz + (aSize.z > 1.5 ? vec3(p.x, 0.0, -p.y) : vec3(p, 0.0));
        vIn = uv; vUv = aRect.xy + uv * aRect.zw; vTint = aTint; vLive = floor(aSize.w * 0.5); vAdd = aSize.w - vLive * 2.0;
        vec4 mvPosition = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; varying vec2 vUv, vIn; varying vec4 vTint; varying float vAdd, vLive;
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a * vTint.a < 0.004) discard;
        vec3 c = t.rgb * vTint.rgb;
        if (vLive > 0.5) { // light that wanders upward through him, like sap
          float w = sin(vIn.y * 17.0 - uTime * 0.9 + sin(vIn.x * 11.0 + uTime * 0.2) * 1.6) * 0.5 + 0.5;
          c *= 0.82 + 0.5 * w * w;
        }
        #ifdef USE_FOG
          float f = smoothstep(fogNear, fogFar, vFogDepth) * (vLive > 0.5 ? 0.28 : 0.85);
          c = mix(c, fogColor * t.a * (1.0 - vAdd), f);
        #endif
        gl_FragColor = vec4(c * vTint.a, t.a * vTint.a * (1.0 - vAdd));
        #include <colorspace_fragment>
      }`,
  }));
  cards.frustumCulled = false;
  cards.renderOrder = 3;
  const group = new THREE.Group();
  const giants = makeGiants(), stand = new THREE.Object3D();
  group.add(cards, ...giants);
  u.uMap.value = paint();

  let all: Card[] = [], wind = 0, gust = 0, blown = 0;
  const put = (what: Picture, x: number, y: number, z: number, w: number, h: number, more: Partial<Card> = {}) => { if (all.length < MOST && (more.alpha ?? 1) > 0.006) all.push({ what, x, y, z, w, h, tint: WHITE, alpha: 1, lean: 0, add: 0, as: As.stands, live: 0, ...more }); };
  const tone = new THREE.Color();

  function birches(now: Now, much: number) {
    const { at, seconds, zOf } = now, bar = Math.floor(at), high = 0.45 + 0.55 * soft(5, 9, at), calm = now.soft ? 0.6 : 1;
    // Slanting light between the trees, from the low sun on the left. Few and slim, and none right in front of the eye: every one fills a large part of the picture
    for (let i = bar - 1; i < bar + 9; i++) for (const s of [-1, 1]) {
      const a = luck(i * 5 + s), z = zOf(i) - (s > 0 ? 4 : 0) + a * 2, near = soft(-3, -13, z) * soft(-74, -50, z);
      put('shaft', s * (6.4 + a * 7) + 2, 5.6, z, 2.9 + a * 2.2, 14.5, { as: As.floats, lean: 0.62, add: 1, tint: SUNNY, alpha: much * near * high * calm * (0.56 + 0.12 * Math.sin(seconds * 0.35 + a * 20)) });
    }
    put('glow', -13, 8, -90, 60, 38, { as: As.floats, add: 1, tint: SUNNY, alpha: much * 0.3 * high * calm });
    // and warm pools of it on the ground
    for (let i = bar - 1; i < bar + 8; i++) for (const s of [-1, 1]) { const a = luck(i * 3 + s * 7), z = zOf(i) - a * 6; put('glow', s * (8 + a * 2.6), 0.045, z, 5.5 + a * 3, 12, { as: As.lies, lean: -0.5, add: 1, tint: SUNNY, alpha: much * high * calm * 0.34 * soft(7, 0, z) }); }
    // Golden seeds that hang in the air
    for (let k = 0; k < 90; k++) {
      const a = luck(k), b = luck(k + 200), c = luck(k + 400), z = 5 - (((c * 46 - at * 8.6) % 46) + 46) % 46, x = (b - 0.5) * 30 + Math.sin(seconds * 0.3 + k) * 0.7, side = soft(5, 6.5, Math.abs(x)), size = 0.42 + a * 0.5;
      put('glow', x, 0.5 + a * 5 + Math.sin(seconds * 0.5 + k * 2) * 0.4, z, size, size, { as: As.floats, add: 0.8, tint: SEED, alpha: much * side * 0.85 * (0.6 + 0.4 * Math.sin(seconds * 1.3 + k)) * high });
    }
    // The gust: every string sends more leaves streaming down the path, in two long ribbons
    for (let k = 0; k < 90; k++) {
      const a = luck(k + 11), b = luck(k + 311), s = k % 2 ? 1 : -1, t = ((a + blown * (0.9 + b * 0.3)) % 1 + 1) % 1, z = 4 - t * 62, turn = t * 7 + seconds * 0.4 + (k % 2) * 3.1, wide = 7 + Math.sin(turn) * 1.1 + b * 1.4, leaf = 0.55 + b * 0.35;
      put('leaf', s * wide, 2.9 + Math.cos(turn) * 1.2 + b * 1.6 + t * 5, z, leaf, leaf * (0.35 + 0.65 * Math.abs(Math.sin(seconds * 3 + k))), { as: As.floats, lean: seconds * (1 + a) + k, add: 0.15, tint: k % 3 ? GOLD : EMBER, alpha: much * Math.min(1, 0.12 + gust * 1.1) * soft(0, 0.1, t) * soft(1, 0.75, t) });
    }
  }

  function spruces(now: Now, much: number) {
    const { at, zOf } = now, bar = Math.floor(at), frac = at - bar, here = STARTS[SPRUCE], wake = soft(here - 2, here + 4, at), close = soft(here + 6, here + 30, at);
    // The old ones stand on land, all of them: the last ones a good way before the water, where the wood opens to the shore.
    for (let i = Math.max(here - 1, bar - 1); i <= Math.min(SHORE, bar + 14); i++) for (const s of [-1, 1]) for (const row of i > bar + 9 ? [0] : [0, 1]) {
      const n = i * 4 + s + row * 2, a = luck(n * 3 + 1), b = luck(n * 5 + 2), z = zOf(i) - (row ? 4.3 : 0) - b * 3, grow = soft(14, 10, i - at + b * 0.5), out = 5 * (1 - soft(here - 1, here + 9, i)) + 7 * soft(SHORE - 4, SHORE + 1, i);
      const t = giants[(i + row + (s > 0 ? 1 : 0)) % 2], tall = (21 + a * 6) * grow * (1 - 0.25 * soft(SHORE - 5, SHORE, i));
      if (z > 1.5 - row * 7 || grow < 0.02 || t.count >= 32) continue;
      const x = s * (row ? 22 + a * 7 + out : 12.6 + a * 2.6 + out);
      stand.position.set(x, 0, z); stand.rotation.set(0, a * 40, 0); stand.scale.setScalar(tall); stand.updateMatrix();
      t.setMatrixAt(t.count++, stand.matrix);
      put('glow', x + 1, 0.03, z, 8, 5, { as: As.lies, tint: DARK, alpha: 0.6 * grow });
    }
    // Between them the light falls in, and mist lies low
    for (let i = Math.max(here + 1, bar - 1); i <= Math.min(SHORE - 1, bar + 10); i++) for (const s of [-1, 1]) {
      const a = luck(i * 5 + s), z = zOf(i) - 4 - a * 2, near = soft(-4, -16, z) * soft(-86, -60, z);
      if (i < SHORE - 4 && (i + (s > 0 ? 1 : 0)) % 2) put('shaft', s * (9.5 + a * 4) + 1.5, 7, z, 2.8 + a * 1.8, 19, { as: As.floats, lean: 0.55, add: 1, tint: SUNNY, alpha: near * wake * 0.42 * (now.soft ? 0.6 : 1) });
      put('glow', s * (17 + a * 4), 1.6, z, 19, 6.5, { as: As.floats, add: 0.45, tint: MIST, alpha: near * wake * 0.42 });
    }
    // Roots light up on the boom, and the light runs away along the path
    for (let i = bar - 1; i < Math.min(SHORE, bar + 8); i++) for (const s of [-1, 1]) {
      const far = i - at, run = Math.exp(-(((frac * 9 - Math.max(0, far)) / 1.6) ** 2)), z = zOf(i);
      tone.set('#ffb45a').lerp(TINT('#7fe0a0'), 0.25 + 0.4 * luck(i));
      put('root', s * 5.5, 0.05, z, 8.7, 2.5 * s, { as: As.lies, lean: Math.PI / 2, add: 0.85, tint: tone.clone(), alpha: much * wake * (0.2 + 0.24 * close + 0.4 * run) * soft(6, 0, z) * (now.soft ? 0.7 : 1) });
    }
  }

  function oldForest(now: Now, much: number) {
    const { at, seconds, boom, zOf } = now, bar = Math.floor(at), here = STARTS[TAPIO], woke = soft(WAKES - 0.2, WAKES + 1.6, at), rise = soft(WAKES + 1, WAKES + 9, at), full = soft(here + 22, here + 26, at), leave = soft(here + 33, here + 36, at), calm = now.soft ? 0.75 : 1;
    // Tapio. He was always there. He grows out of the trees like the moon, opens his eyes, and bows his head to the music.
    if (rise > 0) {
      const breath = Math.sin(seconds * 0.55), nod = 0.012 * Math.sin(at * Math.PI / 4) * full, y = -13 * (1 - rise) - leave * 5, x = -17, z = -64, a = much * soft(0, 0.35, rise) * (1 - leave), light = 0.9 + 0.45 * full + 0.07 * boom;
      put('glow', x, 15 + y * 0.5, z - 3, 74, 56, { as: As.floats, add: 1, tint: NIGHT, alpha: a * (0.2 + 0.16 * full) * calm });
      put('coat', x, y - 5.5, z, 37 + breath * 0.25, 27.5 + breath * 0.3, { tint: tone.setScalar(light).clone(), alpha: a, live: 1 });
      put('head', x, y + 1.6 + breath * 0.14, z + 0.5, 25, 25, { lean: nod, tint: tone.setScalar(light).clone(), alpha: a, live: 1 });
      const open = (0.8 + 0.2 * soft(WAKES + 8, WAKES + 10.5, at)) * (Math.sin(seconds * 0.7) > 0.992 ? 0.1 : 1);
      put('lids', x + nod * 13, y + 1.6 + breath * 0.14 + 25 * (1 - 480 / 1024), z + 0.8, 6.6, 2.7 * open, { as: As.floats, lean: nod, add: 0, alpha: much * soft(0, 0.12, rise) * (1 - leave) });
      for (const s of [-1, 1]) put('glow', x + s * 1.86, y + 1.6 + breath * 0.14 + 25 * (1 - 480 / 1024), z + 1, 4.6, 3.8, { as: As.floats, add: 1, tint: SEED, alpha: much * soft(0, 0.1, rise) * (1 - leave) * (0.85 - 0.5 * soft(0.5, 1, rise)) * calm }); // they shine softly from the first moment
      // Lights go up from him
      for (let k = 0; k < 46; k++) { const p = (luck(k) + seconds * (0.02 + luck(k + 60) * 0.03)) % 1, s = 0.35 + luck(k + 90) * 0.5; put('glow', x + (luck(k + 30) - 0.5) * 44 + Math.sin(seconds * 0.4 + k) * 1.5, y + 2 + p * 27, z + 2, s, s, { as: As.floats, add: 0.9, tint: k % 4 ? NIGHT : SEED, alpha: a * full * Math.sin(p * Math.PI) * 0.8 }); }
    }
    // The animals stand between the trees. As long as the forest sleeps only their eyes can be seen, one pair after another.
    const KINDS: [Picture, number, number][] = [['elk', 5.2, 6.3], ['squirrel', 1.7, 5], ['bear', 3.7, 6.1], ['ermine', 1.35, 4.9], ['wolf', 3, 5.7], ['lynx', 2.6, 5.5]];
    for (let i = Math.max(here + 3, bar - 1); i < Math.min(here + 37, bar + 10); i++) for (const s of [-1, 1]) {
      const n = i * 2 + (s > 0 ? 1 : 0), a = luck(n * 3), z = zOf(i) - 1.5 - a * 2.4, near = soft(4, -1, z) * soft(-84, -60, z);
      const [what, tall, off] = KINDS[(n * 5 + (n >> 2)) % KINDS.length], x = s * (off + a * 0.5), listens = Math.sin(seconds * 0.8 + n) * 0.012;
      const come = i < WAKES ? 1 : soft(WAKES - 1 + (i % 3) * 0.7, WAKES + 1.5 + (i % 3) * 0.7, at), light = 0.08 + woke * (1.12 + 0.25 * full + 0.12 * boom);
      put(what, x, -0.05, z, -s * tall, tall, { lean: listens, tint: tone.setScalar(light).clone(), alpha: much * near * come * (0.5 + 0.5 * woke) });
      if (woke > 0.02) put('glow', x, tall * 0.5, z - 0.4, tall * 1.9, tall * 1.7, { as: As.floats, add: 1, tint: NIGHT, alpha: much * near * come * woke * 0.13 * calm });
    }
    if (woke < 1) for (let i = Math.max(here + 2, bar); i < bar + 8; i++) for (let k = 0; k < 3; k++) {
      const n = i * 7 + k, a = luck(n * 7 + 1), b = luck(n * 7 + 3), when = here + 0.7 + luck(n * 7 + 5) * 7 + Math.max(0, i - here - 6) * 0.5, z = zOf(i) - a * 6, s = k % 2 ? 1 : -1;
      const open = soft(when, when + 0.25, at) * (Math.sin(seconds * 0.9 + n * 5) > 0.975 ? 0.08 : 1), size = 0.95 + b * 0.6;
      put('eyes', s * (5.3 + a * 4.5), 0.55 + b * b * 2.2, z, size, size * 0.5 * (0.55 + 0.45 * open), { as: As.floats, add: 0, alpha: much * open * (1 - woke) * soft(5, 1, z) * soft(-64, -44, z) });
    }
  }

  const [u0, u1] = [1 / SIZE, 0.5 / SIZE];
  return {
    group,
    played() { gust = Math.min(1.25, gust + 0.6); },
    draw(now) {
      const w = blend(now.at), is = (p: number) => (w.from === p ? 1 - w.t : 0) + (w.to === p ? w.t : 0), a = is(BIRCH), b = is(SPRUCE), c = is(TAPIO);
      group.visible = a + b + c > 0.01;
      if (!group.visible) return;
      all = [];
      gust = Math.max(0, gust - now.dt * 0.3);
      wind += (0.02 + gust * 0.34 - wind) * Math.min(1, now.dt * 3);
      blown += wind * now.dt;
      u.uTime.value = now.seconds;
      if (a > 0.01) birches(now, a);
      for (const t of giants) t.count = 0;
      if (now.at > STARTS[SPRUCE] - 16 && now.at < STARTS[LAKE]) spruces(now, Math.max(b, soft(SHORE + 2, SHORE, now.at) * soft(STARTS[SPRUCE] - 3, STARTS[SPRUCE], now.at)));
      for (const t of giants) { t.visible = t.count > 0; t.instanceMatrix.needsUpdate = true; }
      if (c > 0.01) oldForest(now, c);
      all.sort((p, q) => (p.as === As.lies ? -999 : p.z) - (q.as === As.lies ? -999 : q.z));
      all.forEach((k, i) => {
        const [x, y, bw, bh] = BOX[k.what], flip = k.w < 0;
        place.setXYZW(i, k.x, k.y, k.z, k.lean);
        size.setXYZW(i, Math.abs(k.w), k.h, k.as, k.add * 0.999 + 2 * k.live);
        rect.setXYZW(i, (flip ? x + bw : x) * u0 + (flip ? -u1 : u1), 1 - (y + bh) * u0 + u1, (flip ? -bw : bw) * u0 + (flip ? 2 : -2) * u1, bh * u0 - 2 * u1);
        tint.setXYZW(i, k.tint.r, k.tint.g, k.tint.b, k.alpha);
      });
      g.instanceCount = all.length;
      for (const d of [place, size, rect, tint]) { d.clearUpdateRanges(); d.addUpdateRange(0, all.length * 4); d.needsUpdate = true; }
    },
  };
}
