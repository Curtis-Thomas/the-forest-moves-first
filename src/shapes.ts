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
const mark = (y: number, turn: number) => soft(new THREE.TorusGeometry(0.118, 0.022, 5, 8, 1.5).rotateX(Math.PI / 2).rotateY(turn).translate(0, y, 0), () => new THREE.Color('#3a332c'));
/** Always the same dice, so every wood looks the same on every computer. */
const dice = (seed: number) => () => { const v = Math.sin(seed++ * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
/** Leaves or needles: a small dark heart, and many tufts around it. The light falls on the whole crown, not on every tuft. */
function clump(at: THREE.Vector3, r: number, flat: number, tufts: number, long: number, thick: number, r01: () => number, colors: [string, string, string], heart: THREE.Vector3) {
  const p: number[] = [], n: number[] = [], c: number[] = [], [low, high, warm] = colors.map(x => new THREE.Color(x)), v = new THREE.Vector3(), up = new THREE.Vector3(), col = new THREE.Color();
  const add = (g: THREE.BufferGeometry, tip: number) => {
    const q = g.index ? g.toNonIndexed().attributes.position : g.attributes.position;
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
  const core = new THREE.IcosahedronGeometry(r * 0.78, 1).scale(1, flat, 1), k = core.attributes.position;
  for (let i = 0; i < k.count; i++) { const w = 1 + 0.16 * Math.sin(k.getX(i) * 31 + k.getY(i) * 47 + k.getZ(i) * 23); k.setXYZ(i, k.getX(i) * w, k.getY(i) * w, k.getZ(i) * w); }
  add(core.translate(at.x, at.y, at.z), 0);
  for (let i = 0; i < tufts; i++) {
    const a = i * 2.39996 + r01() * 0.6, h = 1 - (i + 0.5) / tufts * 1.35, w = Math.sqrt(Math.max(0, 1 - h * h)), way = new THREE.Vector3(Math.cos(a) * w, h * 0.8 + 0.25, Math.sin(a) * w).normalize(), size = long * (0.7 + r01() * 0.6);
    // thick 0: flat leaves that lie on the crown like shingles. Else small soft tufts of needles
    const lean = way.clone().add(new THREE.Vector3(r01() - 0.5, r01() - 0.7, r01() - 0.5).multiplyScalar(1.1)).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), lean);
    const g = thick ? new THREE.OctahedronGeometry(size * 0.5).scale(1, thick, 1).rotateY(r01() * 3) : new THREE.PlaneGeometry(size * 0.62, size * 0.8).rotateZ(r01() * 3).applyQuaternion(turn).toNonIndexed();
    const out = thick ? 0.8 : 0.9;
    add(g.translate(at.x + Math.cos(a) * w * r * out, at.y + h * r * flat * out, at.z + Math.sin(a) * w * r * out), r01() * 2 - 0.6);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}
const all = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map(x => { const f = x.index ? x.toNonIndexed() : x; f.deleteAttribute('uv'); return f; }))!;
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
/** A Finnish lake pine: grey bark at the foot, bare and red gold above, and a crown in layers, shaped by the wind. */
function pine(x: number, z: number, high: number, bend: number, seed: number, full = 1, base = 0.1) {
  const r01 = dice(seed), V = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c), out: THREE.BufferGeometry[] = [];
  const stem = [V(x, base - 0.08, z), V(x + bend * 0.1, base + high * 0.3, z + bend * 0.04), V(x + bend * 0.42, base + high * 0.63, z - bend * 0.05), V(x + bend * 0.62, base + high, z)], line = new THREE.CatmullRomCurve3(stem);
  out.push(limb(stem, 0.026 * high, 0.01 * high, (t, a) => mix('#6b4a3c', t > 0.6 ? '#e08a4a' : '#cf6f3a', t * 3.4 - 0.25).multiplyScalar(0.86 + 0.2 * (((a * 7 + Math.floor(t * 12) * 3) % 5) / 5)), 11, 7));
  const heart = line.getPointAt(0.86), layers = Math.round(6 * full);
  for (let k = 0; k < layers; k++) {
    const t = 0.63 + (k / (layers - 1)) * 0.34, from = line.getPointAt(t), a = k * 2.5 + seed, reach = high * (0.27 - Math.abs(t - 0.74) * 0.5) * (0.75 + r01() * 0.5), wind = 0.1 * high;
    const end = V(from.x + Math.cos(a) * reach + wind * (bend < 0 ? -0.6 : 0.6), from.y + high * (0.05 + r01() * 0.05), from.z + Math.sin(a) * reach * 0.8);
    out.push(limb([from, V((from.x + end.x) / 2, from.y + high * 0.012, (from.z + end.z) / 2), end], 0.011 * high, 0.005 * high, () => new THREE.Color('#b5663a'), 3, 4));
    const r = high * (0.112 + r01() * 0.03) * (1.06 - (t - 0.63) * 0.8);
    out.push(clump(end, r, 0.44, 24, r * 0.72, 0.6, r01, ['#17382f', '#4d8160', '#d9b768'], heart));
    for (const q of [1.3, -1.5]) out.push(clump(V(end.x + Math.cos(a + q) * r * 0.95, end.y - r * (0.1 + r01() * 0.2), end.z + Math.sin(a + q) * r * 0.85), r * (0.6 + r01() * 0.2), 0.46, 13, r * 0.6, 0.6, r01, ['#143129', '#437556', '#c9ac66'], heart));
  }
  const top = line.getPointAt(1);
  out.push(clump(V(top.x, top.y + high * 0.03, top.z), high * 0.135, 0.6, 30, high * 0.095, 0.65, r01, ['#1b4034', '#568a66', '#e6c272'], heart));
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
  all([post(0.055, 0.1, 1.9, 0.12, '#f6f0e6'), mark(0.42, 0), mark(0.7, 2), mark(0.98, 4), mark(1.2, 1),
    ...[[0, 1.55, 0, 0.42], [0.34, 1.42, 0.12, 0.3], [-0.33, 1.5, 0.08, 0.3], [0.04, 1.36, -0.3, 0.29], [0.2, 1.86, -0.1, 0.32], [-0.2, 1.94, 0.1, 0.32], [0, 2.22, 0, 0.27], [0.04, 2.5, 0.02, 0.16]].map(([x, y, z, r], k) =>
      clump(new THREE.Vector3(x, y, z), r, 1.05, 80, 0.19, 0, dice(k * 50 + 7), ['#964a14', '#eda22a', '#ffe27c'], new THREE.Vector3(0, 1.75, 0)))]),
  spruce('#1f4a38', '#4f8f63', '#6fa874', '#5a4030'),
  // A pine of the lake on its own small rock
  all([islet(0.62, 0.5, 0.14, 2), ...pine(-0.12, 0, 2.25, 0.36, 5, 0.7, 0.1)]),
  spruce('#0c3138', '#2f9a86', '#5fd8bc', '#1d3038', ['#c4ffe8', '#8ff0ff', '#fff0b8']),
  spruce('#101f4c', '#2f86a8', '#58d8c0', '#1a2444', ['#b8ffe4', '#a8d8ff', '#e4c8ff']),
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
export const HEATHER = shape(...[[0, 0], [0.22, 0.12], [-0.2, 0.1], [0.05, -0.2]].flatMap(([x, z], i): Piece[] => [[cone(0.1, 0.42, 0.21, 5).translate(x, 0, z), i % 2 ? '#b0589a' : '#c77ab4']]));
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
