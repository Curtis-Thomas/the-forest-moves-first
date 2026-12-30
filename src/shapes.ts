import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Piece = [THREE.BufferGeometry, string];
type Lit = [THREE.BufferGeometry, string, string]; // shape, dark filling, colour of its edges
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
    flat.computeVertexNormals();
    return paint(flat, new THREE.Color(color));
  }))!;
}
/** Soft light along the edges of a dark shape. Never brighter than the screen can show, so the colours stay pure. */
export function glowing(thick: number, ...pieces: Lit[]) {
  return mergeGeometries(pieces.flatMap(([g, fill, edge]) => {
    const p = new THREE.EdgesGeometry(g, 20).attributes.position, tubes: THREE.BufferGeometry[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < p.count; i += 2) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      const long = a.distanceTo(b);
      if (long < 0.02) continue;
      tubes.push(new THREE.BoxGeometry(thick, long, thick).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
    }
    return [shape([g, fill]), shape([mergeGeometries(tubes)!, edge])];
  }))!;
}
const cyl = (top: number, low: number, h: number, y: number, n = 8) => new THREE.CylinderGeometry(top, low, h, n).translate(0, y, 0);
const cone = (r: number, h: number, y: number, n = 7) => new THREE.ConeGeometry(r, h, n).translate(0, y, 0);
const ball = (r: number, x: number, y: number, z = 0, flat = 1) => new THREE.IcosahedronGeometry(r, 1).scale(1, flat, 1).translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const disc = (r: number, y: number, n = 18) => new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2).translate(0, y, 0);

export const TREES = [
  // Birch in ruska, the autumn gold
  shape([cyl(0.1, 0.14, 1.5, 0.75), '#f4eee4'], [box(0.2, 0.06, 0.2, 0.03, 0.5, 0.05), '#3a332c'], [box(0.2, 0.05, 0.2, -0.03, 0.95, 0.04), '#3a332c'], [ball(0.6, 0, 1.7), '#f0b429'], [ball(0.4, 0.3, 1.4, 0.1), '#e8982a'], [ball(0.38, -0.3, 1.5, 0.05), '#f7cc4a']),
  shape([cyl(0.12, 0.15, 0.4, 0.2), '#5a4030'], [cone(0.72, 0.95, 0.8), '#2f6147'], [cone(0.56, 0.85, 1.3), '#3a7253'], [cone(0.38, 0.75, 1.8), '#4a8560']),
  // Pine on a small island: red gold bark, as Finnish pines have
  shape([cyl(0.85, 1, 0.12, 0.05, 11), '#5d6b45'], [cyl(0.08, 0.15, 1.4, 0.75), '#c8733f'], [ball(0.58, 0, 1.7, 0, 0.55), '#3f7161'], [ball(0.38, 0.3, 2, 0, 0.55), '#5a8f78'], [ball(0.32, -0.32, 1.95, 0, 0.55), '#4b8069']),
  glowing(0.013, [cyl(0.1, 0.13, 0.4, 0.2, 6), '#1d3038', '#1c5a66'], [cone(0.72, 0.95, 0.8, 7), '#114a4c', '#1fa595'], [cone(0.56, 0.85, 1.3, 7), '#165b58', '#2cb9a4'], [cone(0.38, 0.75, 1.8, 7), '#1c6e66', '#58d6bc']),
  glowing(0.013, [cyl(0.1, 0.13, 0.4, 0.2, 6), '#1a2444', '#2b4a8c'], [cone(0.72, 0.95, 0.8, 7), '#12305f', '#3a6bd0'], [cone(0.56, 0.85, 1.3, 7), '#154272', '#289cd8'], [cone(0.38, 0.75, 1.8, 7), '#1a5a80', '#3dd8b0']),
  // Under the open sky: the spruces have become himmeli, straw crystals on top of each other
  glowing(0.02, [new THREE.OctahedronGeometry(0.62).scale(1, 0.75, 1).translate(0, 0.5, 0), '#4a2370', '#ff9ad0'], [new THREE.OctahedronGeometry(0.46).scale(1, 0.95, 1).translate(0, 1.25, 0), '#5a2f8c', '#ffc77a'], [new THREE.OctahedronGeometry(0.28).scale(1, 1.3, 1).translate(0, 1.95, 0), '#7a4ab0', '#ffe9a8']),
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
export const PAD = shape([disc(0.72, 0, 20), '#4f8a5e'], [disc(0.6, 0.01, 20), '#69a873']);
export const PAD_READY = shape([disc(0.76, 0, 20), '#ffd98a'], [disc(0.62, 0.01, 20), '#f7b545']);
const frame = (color: string): Piece[] => ([[0, -1.55, 1.34, 0.05], [0, 1.55, 1.34, 0.05], [-0.65, 0, 0.05, 3.1], [0.65, 0, 0.05, 3.1]] as const).map(([x, z, w, d]) => [new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.01, z), color]);
const field = (color: string): Piece => [new THREE.PlaneGeometry(1.3, 3.1).rotateX(-Math.PI / 2), color];
export const GLADE = shape(field('#1b4a58'), ...frame('#6fd8dc'));
export const GLADE_READY = shape(field('#c98a2a'), ...frame('#ffd36b'));
export const BIRD = shape([new THREE.BufferGeometry().setFromPoints([[0, 0, -0.5], [0.12, 0, 0.5], [-0.12, 0, 0.5]].map(p => new THREE.Vector3(...p))), '#2c2438'],
  ...[-1, 1].map((s): Piece => [new THREE.BufferGeometry().setFromPoints([[0, 0, -0.15], [s * 1.2, 0.35, 0.1], [0, 0, 0.2]].map(p => new THREE.Vector3(...p))), '#2c2438']));
// The red ochre house with white corners. The windows and the door glow for whoever comes home.
export const HOUSE = shape([box(6, 3.2, 4, 0, 1.6, 0), '#9c2f22'], [new THREE.CylinderGeometry(0.02, 4.6, 2.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(0, 4.4, 0), '#4a4048'], [box(0.6, 1.4, 0.6, 1.5, 5, 0), '#8a7468'],
  ...[-2.95, 2.95].map((x): Piece => [box(0.22, 3.2, 0.1, x, 1.6, 2.03), '#f4eee4']), ...[[1.4, 2.3, 0, 1.15], [1.3, 1.3, -1.9, 1.8], [1.3, 1.3, 1.9, 1.8]].map(([w, h, x, y]): Piece => [box(w, h, 0.08, x, y, 2.02), '#f4eee4']));
export const WINDOWS = shape([box(1.1, 2.05, 0.1, 0, 1.05, 2.05), '#ffc766'], [box(1, 1, 0.1, -1.9, 1.8, 2.05), '#ffd68a'], [box(1, 1, 0.1, 1.9, 1.8, 2.05), '#ffd68a']);
/** Tulikettu, the fox whose tail makes the northern lights. It runs towards minus z. */
export const FOX = shape([new THREE.IcosahedronGeometry(0.42, 1).scale(0.8, 0.8, 1.7).translate(0, 0.85, 0), '#e2632a'], [new THREE.ConeGeometry(0.3, 0.75, 6).rotateX(-Math.PI / 2).translate(0, 1.15, -0.95), '#f07a35'],
  [new THREE.ConeGeometry(0.12, 0.32, 4).translate(0.16, 1.45, -0.72), '#5a2a1c'], [new THREE.ConeGeometry(0.12, 0.32, 4).translate(-0.16, 1.45, -0.72), '#5a2a1c']);
export const FOX_TAIL = glowing(0.02, [new THREE.IcosahedronGeometry(0.36, 1).scale(0.8, 0.8, 2.1).translate(0, 0, 0.75), '#2fb890', '#7de8c8'], [new THREE.IcosahedronGeometry(0.2, 1).scale(1, 1, 1.6).translate(0, 0, 1.55), '#b8f0dc', '#dffff4']);
/** Only the straws, without a filling. */
const straws = (g: THREE.BufferGeometry, thick: number, color: string) => {
  const p = new THREE.EdgesGeometry(g, 1).attributes.position, up = new THREE.Vector3(0, 1, 0), all: THREE.BufferGeometry[] = [];
  for (let i = 0; i < p.count; i += 2) {
    const a = new THREE.Vector3().fromBufferAttribute(p, i), b = new THREE.Vector3().fromBufferAttribute(p, i + 1), way = b.clone().sub(a);
    all.push(new THREE.BoxGeometry(thick, way.length(), thick).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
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
