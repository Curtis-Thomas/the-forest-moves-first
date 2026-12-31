import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Piece = [THREE.BufferGeometry, string];
const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
  const n = g.attributes.position.count, colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
};
/** Many small coloured pieces become one shape, so a whole wood is a handful of draws. */
export function shape(...pieces: Piece[]) {
  return mergeGeometries(pieces.map(([g, color]) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    if (!flat.attributes.normal) flat.computeVertexNormals(); // round things stay round
    return paint(flat, new THREE.Color(color));
  }))!;
}
const cyl = (top: number, low: number, h: number, y: number, n = 8) => new THREE.CylinderGeometry(top, low, h, n).translate(0, y, 0);
const cone = (r: number, h: number, y: number, n = 7) => new THREE.ConeGeometry(r, h, n).translate(0, y, 0);
const ball = (r: number, x: number, y: number, z = 0, flat = 1) => new THREE.SphereGeometry(r, 16, 12).scale(1, flat, 1).translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Round and soft: smooth sides, and a colour that runs from one end to the other. */
function soft(g: THREE.BufferGeometry, color: (x: number, y: number, z: number) => THREE.Color) {
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const s = mergeVertices(g, 1e-3), p = s.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) color(p.getX(i), p.getY(i), p.getZ(i)).toArray(c, i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(c, 3));
  s.computeVertexNormals();
  return s;
}
const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
function crown(r: number, x: number, y: number, z: number, flat: number, low: string, high: string) {
  const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const q = 6 / r, bump = 1 + 0.045 * (Math.sin(v.x * q + y * 9) * Math.sin(v.y * q + x * 5) + Math.sin(v.z * q + x * 7));
    p.setXYZ(i, v.x * bump, v.y * bump * flat, v.z * bump);
  }
  return soft(g.translate(x, y, z), (_, py) => mix(low, high, (py - (y - r * flat)) / (2 * r * flat)));
}
const post = (top: number, low: number, h: number, from: number, to: string, base = 0) => soft(new THREE.CylinderGeometry(top, low, h, 12, 3, true).translate(0, base + h / 2, 0), (_, y) => mix(from ? '#000000' : to, to, 1 - from * (1 - (y - base) / h)));
/** A spruce with hanging, rounded boughs. low: the shade inside, high: the top, edge: the tips of the boughs. */
function spruce(low: string, high: string, edge: string, trunk: string, lights: string[] = []) {
  const line: THREE.Vector2[] = [], tiers = [[0.74, 0.3, 0.98], [0.6, 0.78, 1.42], [0.45, 1.24, 1.84], [0.29, 1.68, 2.3]];
  tiers.forEach(([r, y, top], k) => {
    const inner = k < 3 ? tiers[k + 1][0] * 0.52 : 0.015;
    if (!k) line.push(new THREE.Vector2(0.1, y + 0.1));
    line.push(new THREE.Vector2(r * 0.8, y + 0.02), new THREE.Vector2(r, y), new THREE.Vector2(r * 0.985, y + 0.07));
    for (const t of [0.35, 0.7, 1]) line.push(new THREE.Vector2(r + (inner - r) * t ** 0.8, y + (top - y) * (0.1 + 0.9 * t)));
  });
  const g = new THREE.LatheGeometry(line, 21), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), w = 1 + 0.075 * Math.sin(a * 7 + y * 5); p.setXYZ(i, x * w, y - 0.05 * Math.sin(a * 7 + y * 5) * Math.hypot(x, z), z * w); }
  const body = soft(g, (x, y, z) => { const r = Math.hypot(x, z), out = Math.max(...tiers.map(([tr, ty]) => (Math.abs(y - ty) < 0.13 ? r / tr : 0))); return mix(low, high, (y - 0.3) / 2).lerp(new THREE.Color(edge), Math.max(0, out - 0.72) * 2.6); });
  // Small lights on the tips of the boughs, like lichen that glows
  const dots = lights.length ? tiers.flatMap(([r, y], k) => Array.from({ length: 6 - k }, (_, j) => { const a = j * 2.4 + k * 1.7; return soft(new THREE.OctahedronGeometry(0.04).translate(Math.cos(a) * r * 1.02, y + 0.02, Math.sin(a) * r * 1.02), () => new THREE.Color(lights[(j + k) % lights.length])); })) : [];
  return mergeGeometries([post(0.1, 0.13, 0.42, 0.4, trunk), body, ...dots])!;
}
/** Always the same dice, so every wood looks the same on every computer. */
const dice = (seed: number) => () => { const v = Math.sin(seed++ * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
/** Only the points and the faces: every corner is stored once. */
const bare = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
const HEART = bare(new THREE.IcosahedronGeometry(1, 1)), TUFT = bare(new THREE.OctahedronGeometry(1)), KNOT = bare(new THREE.IcosahedronGeometry(1, 0));
const built = (p: number[], n: number[], c: number[], at: number[]) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(at); return g; };
/** Needles: a small dark heart, and many tufts around it. The light falls on the whole crown, not on every tuft. */
function clump(at: THREE.Vector3, r: number, flat: number, tufts: number, long: number, thick: number, r01: () => number, colors: [string, string, string], heart: THREE.Vector3) {
  const p: number[] = [], n: number[] = [], c: number[] = [], faces: number[] = [], [low, high, warm] = colors.map(x => new THREE.Color(x)), v = new THREE.Vector3(), up = new THREE.Vector3(), col = new THREE.Color();
  const add = (g: THREE.BufferGeometry, tip: number) => {
    const q = g.attributes.position, first = p.length / 3;
    for (let i = 0; i < g.index!.count; i++) faces.push(first + g.index!.getX(i));
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i);
      p.push(v.x, v.y, v.z);
      const h = (v.y - at.y) / (r * flat), side = Math.max(0, -v.x + heart.x) * 0.35;
      col.copy(low).lerp(high, Math.max(0, Math.min(1, 0.42 + h * 0.5 + tip * 0.12))).lerp(warm, Math.max(0, Math.min(0.75, (h - 0.35) * 0.55 + side)));
      c.push(col.r, col.g, col.b);
      up.copy(v).sub(at).multiplyScalar(0.7 / r).add(v.sub(heart).multiplyScalar(0.5)); up.y = up.y * 1.4 + 0.25;
      up.normalize();
      n.push(up.x, up.y, up.z);
    }
  };
  const core = (tufts > 9 ? HEART : KNOT).clone().scale(r * 0.78, r * 0.78 * flat, r * 0.78), k = core.attributes.position;
  for (let i = 0; i < k.count; i++) { const w = 1 + 0.16 * Math.sin(k.getX(i) * 31 + k.getY(i) * 47 + k.getZ(i) * 23); k.setXYZ(i, k.getX(i) * w, k.getY(i) * w, k.getZ(i) * w); }
  add(core.translate(at.x, at.y, at.z), 0);
  for (let i = 0; i < tufts; i++) {
    const a = i * 2.39996 + r01() * 0.6, h = 1 - (i + 0.5) / tufts * 1.35, w = Math.sqrt(Math.max(0, 1 - h * h)), size = long * (0.35 + r01() * 0.3);
    add(TUFT.clone().scale(size, size * thick, size).rotateY(r01() * 3).translate(at.x + Math.cos(a) * w * r * 0.8, at.y + h * r * flat * 0.8, at.z + Math.sin(a) * w * r * 0.8), r01() * 2 - 0.6);
  }
  return built(p, n, c, faces);
}
const all = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map(x => { x.deleteAttribute('uv'); return x.index ? x : mergeVertices(x); }))!;
/** A bough or a trunk along a bent line, thick at the start. */
function limb(points: THREE.Vector3[], from: number, to: number, color: (t: number, a: number) => THREE.Color, steps: number, around: number) {
  const line = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(line, steps, 1, around), p = g.attributes.position, c = new Float32Array(p.count * 3), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / (around + 1)), t = ring / steps, r = from + (to - from) * t ** 0.8;
    line.getPointAt(t, o);
    p.setXYZ(i, o.x + (p.getX(i) - o.x) * r, o.y + (p.getY(i) - o.y) * r, o.z + (p.getZ(i) - o.z) * r);
    color(t, i % (around + 1)).toArray(c, i * 3);
  }
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
type Night = { seed: number; wide: number; whorls: number; sag: number; lift: number; ragged: number; body: [string, string]; ridge: string; tips: string; trunk: string; beard?: string; sparks?: string };
/** A spruce of the night: whorl over whorl of hanging boughs, each of its own length. sag: how far they hang, lift: how much their tips rise again. ridge: the light along the top of a bough, tips: the light at its end. */
function nightSpruce(o: Night) {
  const r01 = dice(o.seed), p: number[] = [], n: number[] = [], c: number[] = [], faces: number[] = [], [low, high, ridge, tips] = [...o.body, o.ridge, o.tips].map(x => new THREE.Color(x)), col = new THREE.Color(), v = new THREE.Vector3();
  const corner = (a: number, r: number, y: number, up: number, k: THREE.Color) => { v.set(Math.cos(a), up, Math.sin(a)).normalize(); p.push(Math.cos(a) * r, y, Math.sin(a) * r); n.push(v.x, v.y, v.z); c.push(k.r, k.g, k.b); return p.length / 3 - 1; };
  for (let w = 0; w < o.whorls; w++) {
    const t = w / (o.whorls - 1), many = Math.round(15 - 9.5 * t), y = 0.4 + 1.68 * t ** 0.92, reach = o.wide * (1 - t) ** 0.88 * (1 + o.ragged * 0.4 * Math.sin(w * 2.6)) + 0.1, tall = 0.44 - 0.18 * t, turn = w * 1.3, step = 6.2832 / many, first = p.length / 3, shade = new THREE.Color().copy(low).lerp(high, 0.15 + 0.25 * t), threads: [number, number, number][] = [];
    for (let k = 0; k < many; k++) { // five corners for every bough: at the stem, on its back, in the fold beside it, at its tip, and where the hem runs up again
      const a = turn + (k + (r01() - 0.5) * 0.35) * step, long = reach * (1 - o.ragged * r01()), hang = o.sag * long * (0.8 + r01() * 0.4), side = a + step * 0.5;
      corner(a, reach * 0.12, y + tall, 0.5, low);
      corner(a, long * 0.6, y + tall * 0.42 - hang * 0.25, 1.1, col.copy(high).lerp(ridge, 0.45 + 0.35 * r01()));
      corner(side, reach * 0.47, y + tall * 0.3 - hang * 0.4, 0.4, shade);
      corner(a + (r01() - 0.5) * 0.1, long, y - hang * (1 - o.lift), 0.9, col.copy(ridge).lerp(tips, 0.35 + 0.6 * r01()));
      corner(side, reach * (0.66 + 0.1 * r01()), y + 0.04 - hang * 0.75, 0.3, col.copy(low).lerp(high, 0.75));
      const [q, f] = [first + k * 5, first + (k + 1) % many * 5];
      faces.push(q, q + 2, q + 1, q, f, q + 2, f, f + 1, q + 2, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, f + 1, q + 4, f + 1, f + 3, q + 4);
      // Naava, the grey beard lichen, hangs from the old boughs in thin threads
      if (o.beard && w < 7 && (k + w) % 2 === 0) threads.push([a + step * 0.1, long * 0.96, y - hang * 0.78]);
    }
    for (const [a, r, h] of threads) { const g = new THREE.Color(o.beard), wide = 0.022 / r; faces.push(corner(a + wide, r, h, 0.3, g), corner(a, r + 0.05, h - 0.17 - r01() * 0.14, 0.3, col.copy(g).lerp(low, 0.5)), corner(a - wide, r, h, 0.3, g)); }
  }
  for (let k = 0; k < p.length; k += 3) p[k + 1] = Math.max(0.03, p[k + 1]);
  const sparks = o.sparks ? [0.6, 2.9, 4.6].map((a, k) => soft(new THREE.OctahedronGeometry(0.02).translate(Math.cos(a) * o.wide * 0.86, 0.16 + k * 0.05, Math.sin(a) * o.wide * 0.86), () => new THREE.Color(o.sparks))) : [];
  return mergeGeometries([post(0.07, 0.12, 0.5, 0.4, o.trunk), built(p, n, c, faces), ...sparks])!;
}
/** A giant of the old spruce wood, as high as 1: a straight trunk that stays bare below, and whorl over whorl of hanging boughs above it, folded
 * like the ones of nightSpruce, long and short in turn, so there is deep shade between them. aKind: x is bark, y is how far out on a bough, z how near its hem. */
export function oldSpruce(seed: number, wide: number, bare: number) {
  const r01 = dice(seed), p: number[] = [], n: number[] = [], c: number[] = [], kind: number[] = [], faces: number[] = [], [low, high, ridge, tips, dark, wood] = ['#0a231f', '#265a42', '#437a4a', '#86a05a', '#2e211c', '#6b4d3c'].map(x => new THREE.Color(x)), col = new THREE.Color(), v = new THREE.Vector3();
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k: THREE.Color, bark: number, out: number, hem = 0) => { v.set(nx, ny, nz).normalize(); p.push(x, y, z); n.push(v.x, v.y, v.z); c.push(k.r, k.g, k.b); kind.push(bark, out, hem); return p.length / 3 - 1; };
  const ring = (rows: [number, number, THREE.Color][], around: number, bark: number, wave: (a: number, k: number) => number) => rows.forEach(([r, y, k], i) => {
    for (let j = 0; j <= around; j++) { const a = j / around * 6.2832, q = r * wave(a, i), at = corner(Math.cos(a) * q, y, Math.sin(a) * q, Math.cos(a), 0.1, Math.sin(a), k, bark, 0); if (i && j) faces.push(at - 1, at, at - around - 2, at, at - around - 1, at - around - 2); }
  });
  // The trunk, with roots that hold on to the ground
  ring([[0.062, -0.012, dark], [0.036, 0.022, dark], [0.0275, 0.08, wood], [0.024, bare + 0.12, wood], [0.012, 0.62, dark]], 11, 1, (a, k) => 1 + [0.3, 0.13, 0.04, 0, 0][k] * Math.sin(a * 4 + seed));
  // Dead twigs below, thin and grey
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + seed, y = bare * (0.42 + k * 0.09), l = wide * (0.25 + r01() * 0.3), x = Math.cos(a), z = Math.sin(a), at = corner(x * 0.02, y + 0.003, z * 0.02, x, 0.6, z, wood, 1, 0); corner(x * 0.02, y - 0.003, z * 0.02, x, 0, z, dark, 1, 0); corner(x * l, y - l * 0.35, z * l, x, 0.6, z, wood, 1, 0); faces.push(at, at + 1, at + 2); }
  const WHORLS = 18;
  for (let w = 0; w < WHORLS; w++) {
    const t = w / (WHORLS - 1), many = Math.round(20 - 13 * t), y = bare + (0.94 - bare) * t ** 0.9, reach = wide * (1 - t) ** 0.8 * (0.86 + 0.2 * Math.sin(w * 2.6 + seed)) * (w ? 1 : 0.75) + 0.009, tall = 0.09 - 0.045 * t, step = 6.2832 / many, first = p.length / 3, shade = new THREE.Color().copy(low).lerp(high, 0.12 + 0.3 * t);
    const at = (a: number, r: number, h: number, up: number, k: THREE.Color, hem: number) => corner(Math.cos(a) * r, h, Math.sin(a) * r, Math.cos(a), up, Math.sin(a), k, 0, r / reach, hem);
    for (let k = 0; k < many; k++) { // the same five corners as in the night: stem, back, fold, tip, hem
      const a = w * 1.3 + (k + (r01() - 0.5) * 0.45) * step, long = reach * (1.12 - 0.42 * r01()), hang = (0.66 - 0.26 * t) * long * (0.75 + r01() * 0.5), side = a + step * 0.5, own = r01();
      at(a, reach * 0.1, y + tall, 0.5, low, 0);
      at(a, long * 0.58, y + tall * 0.42 - hang * 0.24, 1, col.copy(high).lerp(ridge, 0.3 + 0.6 * own), 0.4);
      at(side, reach * 0.45, y + tall * 0.3 - hang * 0.42, 0.3, shade, 0.4);
      at(a + (r01() - 0.5) * 0.12, long, y - hang * 0.86, 0.8, col.copy(ridge).lerp(tips, 0.25 + 0.7 * r01()), 1);
      at(side, reach * (0.6 + 0.14 * r01()), y - hang * 0.85, 0.2, col.copy(low).lerp(high, 0.7), 1);
      const q = first + k * 5, f = first + (k + 1) % many * 5;
      faces.push(q, q + 2, q + 1, q, f, q + 2, f, f + 1, q + 2, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, f + 1, q + 4, f + 1, f + 3, q + 4);
    }
  }
  return built(p, n, c, faces).setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 3));
}
/** A silver birch in ruska: a slender white stem with dark marks, boughs that rise, and thin twigs of golden leaves that hang from them. */
function birch() {
  const r01 = dice(23), V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c), stem = [V(0, -0.02, 0), V(0.025, 0.8, 0.01), V(-0.02, 1.6, 0.015), V(0.03, 2.62, 0)], line = new THREE.CatmullRomCurve3(stem), out: THREE.BufferGeometry[] = [];
  const thick = (t: number) => 0.078 + (0.012 - 0.078) * t ** 0.8;
  out.push(limb(stem, 0.078, 0.012, t => mix('#5a4c40', '#fbf6ee', t * 12 - 0.1).lerp(new THREE.Color('#b08a6c'), Math.max(0, t - 0.6) * 1.6), 6, 6));
  const p: number[] = [], n: number[] = [], c: number[] = [], faces: number[] = [], v = new THREE.Vector3(), o = new THREE.Vector3(), col = new THREE.Color(), heart = V(0, 1.5, 0);
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k: THREE.Color) => { p.push(x, y, z); n.push(nx, ny, nz); c.push(k.r, k.g, k.b); };
  // The marks lie on the bark like thin lenses, larger near the ground
  for (let k = 0; k < 13; k++) {
    const t = 0.05 + k * 0.038, a = k * 2.4, r = thick(t) * 1.02, half = 0.35 + r01() * 0.4, high = (0.026 - t * 0.022) * (0.7 + r01() * 0.7), first = p.length / 3, dark = new THREE.Color('#40372f');
    line.getPointAt(t, o);
    for (const [q, h] of [[-half, 0], [0, -high], [half, 0], [0, high]]) corner(o.x + Math.sin(a + q) * r * (h ? 1.12 : 1), o.y + h, o.z + Math.cos(a + q) * r * (h ? 1.12 : 1), Math.sin(a + q), 0, Math.cos(a + q), dark);
    faces.push(first, first + 1, first + 3, first + 1, first + 2, first + 3);
  }
  const GOLD = ['#e6ab22', '#efc03a', '#cdb040', '#e09526', '#eab42c'].map(x => new THREE.Color(x)), deep = new THREE.Color('#b0761a'), pale = new THREE.Color('#ffdf7c');
  const paintAt = (x: number, y: number, z: number, own: THREE.Color, tip: number) => {
    const wide = Math.hypot(x, z), inside = Math.max(0, 0.42 - wide * 0.9 - Math.max(0, y - 1.9) * 0.5);
    col.copy(own).lerp(deep, Math.min(0.75, inside + Math.max(0, 1.45 - y) * 0.45 + Math.max(0, -tip) * 0.35)).lerp(pale, Math.max(0, Math.min(0.4, (y - 1.7) * 0.13 + Math.max(0, -x) * 0.3 + tip * 0.22)));
    v.set(x, (y - heart.y) * 0.6 + 0.45, z).normalize();
    corner(x, y, z, v.x, v.y, v.z, col);
  };
  // A tress: loose leaves around a twig that hangs, wide above and thin below, with air between them
  const tress = (x: number, y: number, z: number, r: number, long: number, leaves: number, own: THREE.Color) => {
    const turn = r01() * 6;
    for (let k = 0; k < leaves; k++) {
      const a = k * 2.39996 + turn, h = 0.8 - (k + 0.5) / leaves * 2.1, w = r * (h > 0 ? 1 - h * 0.3 : 1 + h * 0.4) * (0.35 + r01() * 0.9), lx = Math.cos(a), lz = Math.sin(a), s = 0.056 + r01() * 0.032, tip = r01() * 1.6 - 0.6, sway = (r01() - 0.5) * 1.5, cx = x + lx * w, cy = y + h * long * (h > 0 ? 0.65 : 1.05), cz = z + lz * w;
      faces.push(p.length / 3, p.length / 3 + 2, p.length / 3 + 1);
      // The leaf of a birch is nearly a triangle. It looks outward, and its tip hangs down
      for (const [u, d] of [[-0.8, 0.6 + sway * 0.4], [0.8, 0.6 - sway * 0.4], [sway * 0.7, -1.3]]) paintAt(cx - lz * u * s - lx * d * 0.35 * s, cy + d * s, cz + lx * u * s - lz * d * 0.35 * s, own, tip);
    }
  };
  for (let k = 0; k < 11; k++) {
    const t = 0.4 + k * 0.052, a = k * 2.4 + 0.5, f = k / 10, reach = (0.47 - Math.abs(f - 0.25) * 0.52) * (0.8 + r01() * 0.35), from = line.getPointAt(t), rise = 0.24 - f * 0.05, ex = from.x + Math.cos(a) * reach, ez = from.z + Math.sin(a) * reach, ey = from.y + rise;
    out.push(limb([from, V(from.x + Math.cos(a) * reach * 0.55, from.y + rise * 0.8, from.z + Math.sin(a) * reach * 0.55), V(ex, ey, ez)], 0.02 - f * 0.008, 0.006, () => new THREE.Color('#b59a80'), 2, 3));
    const own = GOLD[(k * 3) % 5], r = 0.17 - f * 0.05;
    tress(ex, ey - 0.06, ez, r, r * 1.7, 36, own);
    if (k < 9) tress(from.x + Math.cos(a + 0.9) * reach * 0.6, ey + 0.05 - r01() * 0.1, from.z + Math.sin(a + 0.9) * reach * 0.6, r * 0.8, r * 1.35, 28, GOLD[(k * 3 + 2) % 5]);
  }
  tress(0.03, 2.56, 0, 0.08, 0.2, 14, GOLD[1]);
  return all([...out, built(p, n, c, faces)]);
}
/** A Finnish lake pine: grey bark at the foot, bare and red gold above, and a tall, uneven crown of round needle clouds. */
function pine(x: number, z: number, high: number, bend: number, seed: number, full = 1, base = 0.1) {
  const r01 = dice(seed), V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c), out: THREE.BufferGeometry[] = [];
  const stem = [V(x, base - 0.08, z), V(x + bend * 0.1, base + high * 0.3, z + bend * 0.04), V(x + bend * 0.42, base + high * 0.63, z - bend * 0.05), V(x + bend * 0.62, base + high, z)], line = new THREE.CatmullRomCurve3(stem);
  out.push(limb(stem, 0.026 * high, 0.01 * high, (t, a) => mix('#6b4a3c', t > 0.6 ? '#e08a4a' : '#cf6f3a', t * 3.4 - 0.25).multiplyScalar(0.86 + 0.2 * (((a * 7 + Math.floor(t * 12) * 3) % 5) / 5)), 11, 7));
  const heart = line.getPointAt(0.76), layers = Math.round(9 * full);
  for (let k = 0; k < layers; k++) {
    const f = k / (layers - 1), t = 0.47 + f * 0.47, from = line.getPointAt(t), a = k * 2.4 + seed, reach = high * (0.15 - Math.abs(f - 0.25) * 0.125) * (0.6 + r01() * 0.75), wind = 0.04 * high;
    const end = V(from.x + Math.cos(a) * reach + wind * (bend < 0 ? -0.6 : 0.6), from.y + high * (0.03 + r01() * 0.05), from.z + Math.sin(a) * reach * 0.8);
    out.push(limb([from, V((from.x + end.x) / 2, from.y + high * 0.012, (from.z + end.z) / 2), end], 0.011 * high, 0.005 * high, () => new THREE.Color('#b5663a'), 3, 4));
    const r = high * (0.112 - f * 0.036) * (0.85 + r01() * 0.35);
    out.push(clump(end, r, 0.72, 16, r * 0.8, 0.7, r01, ['#17382f', '#4d8160', '#d9b768'], heart));
    for (const q of [1.3, -1.5]) out.push(clump(V(end.x + Math.cos(a + q) * r * 0.9, end.y + r * (r01() * 0.7 - 0.4), end.z + Math.sin(a + q) * r * 0.85), r * (0.6 + r01() * 0.25), 0.75, 9, r * 0.66, 0.7, r01, ['#143129', '#437556', '#c9ac66'], heart));
  }
  const top = line.getPointAt(1);
  out.push(clump(V(top.x, top.y + high * 0.02, top.z), high * 0.072, 1.15, 16, high * 0.06, 0.85, r01, ['#1b4034', '#568a66', '#e6c272'], heart));
  // One old dead twig below the crown
  if (high > 2) { const f = line.getPointAt(0.43); out.push(limb([f, V(f.x - bend * 0.2 - 0.12 * high, f.y + 0.04 * high, f.z + 0.05), V(f.x - bend * 0.2 - 0.17 * high, f.y + 0.02 * high, f.z + 0.09)], 0.008 * high, 0.002 * high, () => new THREE.Color('#8d6a58'), 3, 4)); }
  return out;
}
/** A low back of granite, ground round by the ice: moss on top, pale lichen, and a dark wet edge at the water. */
function islet(rx: number, rz: number, h: number, seed: number, x = 0, z = 0) {
  const g = new THREE.SphereGeometry(1, 30, 10, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), w = 1 + 0.13 * Math.sin(a * 2 + seed) + 0.07 * Math.sin(a * 5 + seed * 3) + 0.03 * Math.sin(a * 11 + seed);
    p.setXYZ(i, x + p.getX(i) * rx * w, y ** 0.8 * h * (1 + 0.18 * Math.sin(a * 3 + seed * 2) + 0.1 * Math.sin(p.getX(i) * 9 + seed) + 0.13 * Math.sin(p.getZ(i) * 13 + p.getX(i) * 5 + seed)) - 0.03, z + p.getZ(i) * rz * w);
  }
  return soft(g, (px, py, pz) => {
    const t = py / h, spot = Math.sin(px * 7.3 + seed) * Math.sin(pz * 8.1 + seed * 2) + 0.5 * Math.sin(px * 17 + pz * 13);
    return (t < 0.13 ? mix('#262331', '#57525f', t * 7) : mix('#565463', '#7d7a82', t)).lerp(new THREE.Color('#445a34'), Math.max(0, Math.min(0.92, (t - 0.42) * 2.2 + spot * 0.45))).lerp(new THREE.Color('#c9c4b4'), t > 0.13 && spot < -0.75 ? 0.35 : 0);
  });
}
const heath = (x: number, z: number, y: number, r: number, seed: number) => clump(new THREE.Vector3(x, y, z), r, 0.6, 14, r * 0.7, 0.7, dice(seed), ['#33402c', '#6f7a44', '#b8875a'], new THREE.Vector3(x, y - r, z));
/** Islands with a few pines on them: they stand together, with open water in between. */
export const ISLANDS = [
  all([islet(2.3, 1.25, 0.34, 1), ...pine(-0.75, 0, 5, 0.7, 3, 1, 0.26), ...pine(0.55, -0.25, 3.9, 1.1, 8, 0.84, 0.28), heath(1.35, 0.35, 0.22, 0.2, 5), heath(-1.5, 0.3, 0.2, 0.17, 9)]),
  all([islet(1.9, 1.1, 0.3, 4), islet(0.55, 0.4, 0.16, 6, 2.4, 0.6), ...pine(0.35, 0, 5.5, -0.9, 14, 1, 0.24), ...pine(-0.85, 0.2, 2.2, -0.2, 21, 0.7, 0.22), heath(1.1, 0.35, 0.2, 0.19, 15)]),
  all([islet(1.7, 0.9, 0.24, 9), islet(0.7, 0.45, 0.2, 2, -2.1, -0.3), ...pine(-0.2, 0, 3.8, 1.5, 33, 1, 0.18), heath(0.8, 0.2, 0.18, 0.22, 25), heath(-0.9, 0.3, 0.16, 0.16, 29)]),
];
/** Bare rocks in the water. */
export const SKERRY = all([islet(0.8, 0.5, 0.2, 3), islet(0.4, 0.3, 0.12, 7, 1.05, 0.3), islet(0.26, 0.2, 0.09, 5, -0.95, 0.35)]);
export const TREES = [
  // Birch in ruska, the autumn gold
  birch(),
  // The spruce wood by day: the same hanging boughs in warm green, and evening sun on their tips
  nightSpruce({ seed: 19, wide: 0.72, whorls: 9, sag: 0.46, lift: 0.14, ragged: 0.36, body: ['#0f3026', '#2f6b45'], ridge: '#4b8650', tips: '#a9b768', trunk: '#5a4030' }),
  // A pine of the lake on its own small rock
  all([islet(0.62, 0.5, 0.14, 2), ...pine(-0.12, 0, 2.25, 0.36, 5, 0.7, 0.1)]),
  // Tapio's forest: old spruces, mossy and heavy, with beard lichen
  nightSpruce({ seed: 7, wide: 0.74, whorls: 10, sag: 0.52, lift: 0.14, ragged: 0.42, body: ['#071813', '#173f2d'], ridge: '#2c5a3b', tips: '#6a9362', trunk: '#2c2a26', beard: '#66806a', sparks: '#ffc878' }),
  // The fox fires: slim spruces of the north in the first frost, and their rims catch the light of the sky
  nightSpruce({ seed: 41, wide: 0.58, whorls: 11, sag: 0.26, lift: 0.1, ragged: 0.24, body: ['#081430', '#1a3468'], ridge: '#365e9a', tips: '#b4ecec', trunk: '#1a2444' }),
  spruce('#3a1c5c', '#d8749c', '#ffc27a', '#3a2350', ['#ffe9a8', '#ffc2e0', '#fff6dc']),
];
const small = (cap: Piece[], stem: string, thick = 0.1) => shape([cyl(thick, thick * 1.4, 0.45, 0.22), stem], ...cap);
export const MUSHROOMS = [
  small([[cyl(0.44, 0.1, 0.3, 0.52, 12), '#f59a1c'], [cyl(0.3, 0.4, 0.04, 0.68, 12), '#ffb844']], '#ffc56a'), // chanterelle
  small([[ball(0.42, 0, 0.55, 0, 0.62), '#a4581f']], '#f3e6cc', 0.17), // penny bun
  small([[cyl(0.32, 0.46, 0.12, 0.52, 12), '#c65a2c'], [cyl(0.14, 0.24, 0.03, 0.59, 12), '#9a3f1c']], '#e0a078'), // rufous milk cap
  small([[ball(0.44, 0, 0.55, 0, 0.5), '#d99a55'], [ball(0.3, 0.05, 0.66, 0, 0.4), '#e8b578']], '#d8c4a4', 0.14), // hedgehog mushroom
  small([[ball(0.46, 0, 0.55, 0, 0.55), '#d9b98c'], [ball(0.24, 0, 0.72, 0, 0.35), '#a86a38']], '#d8c8b0', 0.15), // pine mushroom
  small([[cyl(0.44, 0.1, 0.3, 0.52, 12), '#ffb52e'], [cyl(0.3, 0.4, 0.04, 0.68, 12), '#ffe08a']], '#ffd98a'), // pure gold
  // A cloudberry, on a cloud
  shape(...[[0, 0.62, 0], [0.17, 0.5, 0], [-0.17, 0.5, 0], [0, 0.5, 0.17], [0, 0.5, -0.17], [0.12, 0.36, 0.12], [-0.12, 0.36, 0.12], [0.12, 0.36, -0.12], [-0.12, 0.36, -0.12]].map(([x, y, z]): Piece => [ball(0.15, x, y, z), y > 0.55 ? '#ffb347' : '#f7932e']), [cone(0.34, 0.12, 0.2, 5), '#7fae5a']),
];
/** Heather: a low green cushion, slim sprigs that rise out of it, and small loose bells around them. */
export const HEATHER = (() => {
  const r01 = dice(61), parts = [soft(TUFT.clone().scale(0.17, 0.13, 0.16).translate(0, 0.04, 0), (_, y) => mix('#3a4426', '#6d6a48', y * 6))];
  const paintIt = (g: THREE.BufferGeometry, own: string) => soft(g, (_, y) => (y < 0.12 ? mix('#4c5230', own, y * 8) : mix(own, '#cf9fbe', (y - 0.16) * 3.4)));
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4, r = 0.056 * Math.sqrt(k), h = 0.37 - r * 0.9 + r01() * 0.08, own = ['#955c88', '#a56e97', '#835080'][k % 3], p = [0, 1, 0, 0, 0, 0], at: number[] = [];
    for (let i = 0; i < 3; i++) { const b = i * 2.0944 + k; p.push(Math.sin(b) * 0.04, 0.36, Math.cos(b) * 0.04); at.push(0, 2 + i, 2 + (i + 1) % 3, 1, 2 + (i + 1) % 3, 2 + i); }
    // three bells on every sprig, turned a little outward
    const stand = (g: THREE.BufferGeometry) => g.scale(1, h, 1).rotateZ(-Math.cos(a) * r * 2.6).rotateX(Math.sin(a) * r * 2.6).translate(Math.cos(a) * r, 0.02, Math.sin(a) * r);
    for (let i = 0; i < 3; i++) { const b = i * 2.0944 + k + 1, y = 0.24 + i * 0.17, n = p.length / 3, c = Math.cos(b), d = Math.sin(b); p.push(d * 0.02 - c * 0.045, y, c * 0.02 + d * 0.045, d * 0.02 + c * 0.045, y, c * 0.02 - d * 0.045, d * 0.085, y + 0.2, c * 0.085); at.push(n, n + 1, n + 2); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(at);
    parts.push(paintIt(stand(g), own));
  }
  return all(parts);
})();
/** Lake reeds: thin stalks that lean a little, each with a soft brown plume. */
export const REEDS = shape(...Array.from({ length: 11 }, (_, k): Piece[] => {
  const a = k * 2.4, r = 0.05 + 0.06 * Math.sqrt(k) * 1.4, h = 0.75 + ((k * 7) % 5) * 0.13, place = (g: THREE.BufferGeometry) => g.rotateZ(-Math.cos(a) * 0.13).rotateX(Math.sin(a) * 0.13).translate(Math.cos(a) * r, 0, Math.sin(a) * r);
  return [[place(cyl(0.006, 0.013, h, h / 2, 3)), k % 3 ? '#a8924e' : '#7f8a4a'], [place(cone(0.028, 0.2, h + 0.06, 4)), '#8a5f45']];
}).flat());
/** Aarnivalkea: a pale flame that burns over hidden treasure and burns nothing. */
export const FLAME = shape([cone(0.16, 0.7, 0.42, 6), '#8fd8ff'], [cone(0.08, 0.4, 0.3, 5), '#e8fbff']);
export const BIRD = shape([new THREE.BufferGeometry().setFromPoints([[0, 0, -0.5], [0.12, 0, 0.5], [-0.12, 0, 0.5]].map(p => new THREE.Vector3(...p))), '#2c2438'],
  ...[-1, 1].map((s): Piece => [new THREE.BufferGeometry().setFromPoints([[0, 0, -0.15], [s * 1.2, 0.35, 0.1], [0, 0, 0.2]].map(p => new THREE.Vector3(...p))), '#2c2438']));
export const GRASS = mergeGeometries(Array.from({ length: 7 }, (_, k) => { const a = k * 0.9, h = 0.3 + (k % 3) * 0.11; return soft(new THREE.ConeGeometry(0.03, h, 4, 2).translate(0, h / 2, 0).rotateZ(Math.sin(a) * 0.35).rotateX(Math.cos(a) * 0.35).translate(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12), (_x, y) => mix('#6a6a6a', '#ffffff', y * 2.6)); }))!;
/** Only the straws, without a filling. */
const straws = (g: THREE.BufferGeometry, thick: number, color: string) => {
  const p = new THREE.EdgesGeometry(g, 1).attributes.position, up = new THREE.Vector3(0, 1, 0), all: THREE.BufferGeometry[] = [];
  for (let i = 0; i < p.count; i += 2) {
    const a = new THREE.Vector3().fromBufferAttribute(p, i), b = new THREE.Vector3().fromBufferAttribute(p, i + 1), way = b.clone().sub(a);
    all.push(new THREE.CylinderGeometry(thick / 2, thick / 2, way.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
  }
  return shape([mergeGeometries(all)!, color]);
};
/** Himmeli: the old Finnish mobile of straw, a large crystal with small ones hanging from its corners. */
export const HIMMELI_SHAPE = mergeGeometries([straws(new THREE.OctahedronGeometry(1).scale(0.8, 1.25, 0.8), 0.05, '#ffffff'), straws(new THREE.OctahedronGeometry(0.4).scale(0.8, 1.25, 0.8), 0.035, '#ffffff'),
  ...[[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([x, z]) => straws(new THREE.OctahedronGeometry(0.28).scale(0.8, 1.25, 0.8).translate(x, -0.42, z), 0.03, '#ffffff'))])!;
