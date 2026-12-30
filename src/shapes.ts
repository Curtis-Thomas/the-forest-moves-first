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
  const g = new THREE.IcosahedronGeometry(r, 4), p = g.attributes.position, v = new THREE.Vector3();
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
  const g = new THREE.LatheGeometry(line, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), w = 1 + 0.075 * Math.sin(a * 7 + y * 5); p.setXYZ(i, x * w, y - 0.05 * Math.sin(a * 7 + y * 5) * Math.hypot(x, z), z * w); }
  const body = soft(g, (x, y, z) => { const r = Math.hypot(x, z), out = Math.max(...tiers.map(([tr, ty]) => (Math.abs(y - ty) < 0.13 ? r / tr : 0))); return mix(low, high, (y - 0.3) / 2).lerp(new THREE.Color(edge), Math.max(0, out - 0.72) * 2.6); });
  // Small lights on the tips of the boughs, like lichen that glows
  const dots = lights.length ? tiers.flatMap(([r, y], k) => Array.from({ length: 6 - k }, (_, j) => { const a = j * 2.4 + k * 1.7; return soft(new THREE.IcosahedronGeometry(0.035, 1).translate(Math.cos(a) * r * 1.02, y + 0.02, Math.sin(a) * r * 1.02), () => new THREE.Color(lights[(j + k) % lights.length])); })) : [];
  return mergeGeometries([post(0.1, 0.13, 0.42, 0.4, trunk), body, ...dots])!;
}
const mark = (y: number, turn: number) => soft(new THREE.TorusGeometry(0.118, 0.022, 5, 8, 1.5).rotateX(Math.PI / 2).rotateY(turn).translate(0, y, 0), () => new THREE.Color('#3a332c'));
export const TREES = [
  // Birch in ruska, the autumn gold
  mergeGeometries([post(0.085, 0.13, 1.6, 0.12, '#f6f0e6'), mark(0.42, 0), mark(0.7, 2), mark(0.98, 4), mark(1.2, 1), crown(0.56, 0, 1.78, 0, 1.1, '#d98a1f', '#ffd257'), crown(0.38, 0.36, 1.5, 0.12, 1, '#c97a1c', '#f7b93c'), crown(0.36, -0.36, 1.58, 0.05, 1, '#d98a1f', '#ffcf55'), crown(0.33, 0.05, 1.42, -0.3, 1, '#c0701c', '#eda52f'), crown(0.3, -0.1, 2.24, 0.05, 1, '#eda52f', '#ffe07a')])!,
  spruce('#1f4a38', '#4f8f63', '#6fa874', '#5a4030'),
  // Pine on a small island: red gold bark, as Finnish pines have
  mergeGeometries([soft(new THREE.SphereGeometry(1, 20, 8).scale(1, 0.16, 1), (_, y) => mix('#3f4a35', '#76864f', y * 6)), post(0.07, 0.14, 1.55, 0.35, '#d98048', 0.08), crown(0.55, 0.02, 1.78, 0, 0.5, '#2c5a50', '#6ba088'), crown(0.38, 0.36, 2.06, 0.05, 0.5, '#33645a', '#7fb096'), crown(0.34, -0.36, 2, -0.05, 0.5, '#2f5f55', '#74a68e')])!,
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
export const REEDS = shape(...[[0, 0, 1], [0.16, 0.1, 0.8], [-0.14, 0.08, 0.9], [0.05, -0.15, 0.7]].map(([x, z, h]): Piece => [cyl(0.015, 0.03, 1.3 * h, 0.65 * h, 4).translate(x, 0, z), '#c9a24f']));
/** Aarnivalkea: a pale flame that burns over hidden treasure and burns nothing. */
export const FLAME = shape([cone(0.16, 0.7, 0.42, 6), '#8fd8ff'], [cone(0.08, 0.4, 0.3, 5), '#e8fbff']);
export const BIRD = shape([new THREE.BufferGeometry().setFromPoints([[0, 0, -0.5], [0.12, 0, 0.5], [-0.12, 0, 0.5]].map(p => new THREE.Vector3(...p))), '#2c2438'],
  ...[-1, 1].map((s): Piece => [new THREE.BufferGeometry().setFromPoints([[0, 0, -0.15], [s * 1.2, 0.35, 0.1], [0, 0, 0.2]].map(p => new THREE.Vector3(...p))), '#2c2438']));
// The red ochre house with white corners. The windows and the door glow for whoever comes home.
export const HOUSE = shape([box(6, 3.2, 4, 0, 1.6, 0), '#9c2f22'], [new THREE.CylinderGeometry(0.02, 4.6, 2.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(0, 4.4, 0), '#4a4048'], [box(0.6, 1.4, 0.6, 1.5, 5, 0), '#8a7468'],
  ...[-2.95, 2.95].map((x): Piece => [box(0.22, 3.2, 0.1, x, 1.6, 2.03), '#f4eee4']), ...[[1.4, 2.3, 0, 1.15], [1.3, 1.3, -1.9, 1.8], [1.3, 1.3, 1.9, 1.8]].map(([w, h, x, y]): Piece => [box(w, h, 0.08, x, y, 2.02), '#f4eee4']));
export const WINDOWS = shape([box(1.1, 2.05, 0.1, 0, 1.05, 2.05), '#ffc766'], [box(1, 1, 0.1, -1.9, 1.8, 2.05), '#ffd68a'], [box(1, 1, 0.1, 1.9, 1.8, 2.05), '#ffd68a']);
/** Tulikettu, the fox whose tail makes the northern lights. It runs towards minus z. */
export const FOX = mergeGeometries([crown(0.42, 0, 0, 0, 1, '#c94f1e', '#ff9550').scale(0.8, 0.82, 1.75).translate(0, 0.86, 0), crown(0.3, 0, 1.18, -0.78, 0.95, '#d9601f', '#ffa562'),
  soft(new THREE.ConeGeometry(0.15, 0.4, 12, 2).rotateX(-Math.PI / 2).translate(0, 1.1, -1.12), (_, y) => mix('#fff0dc', '#ff9550', (y - 1) * 5)), crown(0.05, 0, 1.12, -1.33, 1, '#2a1814', '#2a1814'),
  ...[-0.16, 0.16].map(x => soft(new THREE.ConeGeometry(0.11, 0.34, 10).translate(x, 1.5, -0.72), (_, y) => mix('#e2702f', '#3a1c14', (y - 1.42) * 5))), crown(0.2, 0, 0.78, -0.62, 1.1, '#ffe9d0', '#ffd9b0')])!;
export const FOX_TAIL = mergeGeometries([crown(0.34, 0, 0, 0, 1, '#1f9a80', '#6fe8c4').scale(0.85, 0.85, 2.3).translate(0, 0, 0.75), crown(0.2, 0, 0, 0, 1, '#a8ffe0', '#f4fffa').scale(1, 1, 1.7).translate(0, 0, 1.5)])!;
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
/** A cloud is round and soft, so this one keeps its smooth sides. */
export const PUFF = mergeGeometries(([[1, 0, 0, 0, '#fff2f6'], [0.7, 0.85, -0.1, 0.25, '#ffe6ef'], [0.75, -0.85, -0.05, -0.1, '#fff6f0'], [0.6, 0.3, 0.3, -0.3, '#ffffff']] as const).map(([r, x, y, z, c]) => {
  const s = new THREE.SphereGeometry(r, 20, 14).scale(1, 0.62, 1).translate(x, y, z);
  s.deleteAttribute('uv');
  return paint(s, new THREE.Color(c));
}))!;
