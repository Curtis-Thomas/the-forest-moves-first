import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { egg, join, mix, softSkin, tint } from './girl.ts';

const RED = '#a93526', DARK = '#7c241b', WHITE = '#fbf3e2', WOOD = '#a88f72', STONE = '#9a948c';
const luck = (n: number) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
/** Boards and beams with soft edges. x and z are the middle, y is the bottom. */
export const beam = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y + h / 2, z);
/** A round pole from a to b. */
export function pole(a: [number, number, number], b: [number, number, number], r: number, top = r) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CapsuleGeometry(1, 1, 2, 9);
  const p = g.attributes.position, long = way.length();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), end = y > 0 ? 1 : 0, w = end ? top : r; p.setXYZ(i, p.getX(i) * w, end ? long + (y - 0.5) * w : (y + 0.5) * w, p.getZ(i) * w); }
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  return g.translate(...a);
}
export function glowPicture(power: number) {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([255, 255, 255, 255 * Math.max(0, 1 - Math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1)) ** power], (y * n + x) * 4);
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const EAVE = 3.35, RIDGE = 5.55, HALF = 4, FRONT = 2, BACK = -3, FOOT = 0.42;

/** The red cottage from Finnish postcards: red earth paint, white corners, a porch, smoke, and a fence of slanted poles. */
export function makeHouse() {
  const g: THREE.BufferGeometry[] = [], light: THREE.BufferGeometry[] = [], group = new THREE.Group();
  const add = (s: THREE.BufferGeometry, c: Parameters<typeof tint>[1]) => { g.push(tint(s, c)); };
  const wall = (_: number, y: number) => mix(DARK, '#b83c2b', (y - 0.2) / 2.6);
  // Stone foot
  for (let x = -HALF + 0.3, k = 0; x < HALF; x += 0.62, k++) if (Math.abs(x) > 1.1) add(egg(0.36, 0.3, 0.26, x, 0.14 + luck(k) * 0.05, FRONT - 0.08, 14), mix('#7d7872', '#b3aca2', luck(k + 9)).getStyle());
  // Walls, with upright boards
  add(beam(HALF * 2, EAVE - FOOT - 0.03, FRONT - BACK, 0, FOOT, (FRONT + BACK) / 2, 0.02), wall);
  for (let x = -HALF + 0.32, k = 0; x < HALF - 0.1; x += 0.267, k++) add(beam(0.07, EAVE - FOOT - 0.1, 0.07, x, FOOT, FRONT + 0.01, 0.025), (_, y) => mix('#8a2a1f', '#c64733', (y - 0.3) / 2.8 + luck(k) * 0.2));
  add(beam(HALF * 2 + 0.06, 0.13, 0.12, 0, FOOT - 0.02, FRONT + 0.03), WHITE);
  for (const s of [-1, 1]) {
    add(beam(0.24, EAVE - FOOT - 0.17, 0.14, s * (HALF - 0.09), FOOT, FRONT + 0.04), WHITE);
    add(beam(0.14, EAVE - FOOT - 0.09, 0.24, s * (HALF + 0.03), FOOT, FRONT - 0.1), WHITE);
    const side = new THREE.Shape([new THREE.Vector2(BACK, 0), new THREE.Vector2(FRONT, 0), new THREE.Vector2((FRONT + BACK) / 2, RIDGE - EAVE)]); // gable ends
    add(new THREE.ExtrudeGeometry(side, { depth: 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * HALF + 0.05, EAVE, 0), RED);
  }
  // Roof: rows of dark shingles, each a little different
  const slope = (rows: number, at: (t: number) => [number, number], halfWide: number, wide: number, tone: (n: number) => THREE.Color) => {
    for (let r = 0; r < rows; r++) {
      const [y0, z0] = at(r / rows), [y1, z1] = at((r + 1.25) / rows), long = Math.hypot(y1 - y0, z1 - z0), tilt = Math.atan2(y1 - y0, -(z1 - z0)), n = Math.round((halfWide * 2) / wide);
      for (let k = 0; k <= n; k++) {
        const x = -halfWide + (k - (r % 2 ? 0.5 : 0)) * wide + wide / 2, from = Math.max(-halfWide, x - wide / 2), to = Math.min(halfWide, x + wide / 2);
        if (to - from < 0.06) continue;
        const c = tone(r * 31 + k);
        add(new RoundedBoxGeometry(to - from - 0.012, 0.075, long, 1, 0.03).rotateX(tilt + 0.05).translate((from + to) / 2, (y0 + y1) / 2 + 0.06, (z0 + z1) / 2), () => c);
      }
    }
  };
  const top = (FRONT + BACK) / 2, shingle = (n: number) => mix('#4a4450', '#756a70', luck(n)), over = 0.55;
  const fall = (RIDGE - EAVE) / (FRONT - top);
  slope(9, t => [EAVE - over * fall + t * (RIDGE - EAVE + over * fall), FRONT + over - t * (FRONT + over - top)], HALF + 0.45, 0.42, shingle);
  add(new RoundedBoxGeometry(HALF * 2 + 0.9, 0.08, Math.hypot(RIDGE - EAVE, top - BACK) + 0.6, 2, 0.03).rotateX(-Math.atan2(RIDGE - EAVE, top - BACK)).translate(0, (EAVE + RIDGE) / 2 - 0.12, (top + BACK) / 2 - 0.25), '#4a4450');
  add(new RoundedBoxGeometry(HALF * 2 + 0.86, 0.05, Math.hypot(RIDGE - EAVE + over * fall, FRONT + over - top), 1, 0.02).rotateX(Math.atan2(RIDGE - EAVE, FRONT - top)).translate(0, (EAVE - over * fall + RIDGE) / 2 + 0.03, (FRONT + over + top) / 2), '#3d3842'); // dark boards under the shingles
  add(pole([-HALF - 0.47, RIDGE + 0.1, top], [HALF + 0.47, RIDGE + 0.1, top], 0.1), '#5d5560');
  const low: [number, number] = [EAVE - over * fall, FRONT + over];
  for (const s of [-1, 1]) { // white barge boards
    const long = Math.hypot(RIDGE - low[0], top - low[1]) + 0.1;
    for (const f of [-1, 1]) add(new RoundedBoxGeometry(0.09, 0.24, long, 2, 0.03).rotateX(f * Math.atan2(RIDGE - low[0], low[1] - top)).translate(s * (HALF + 0.48), (RIDGE + low[0]) / 2 + 0.02, top + f * (low[1] - top) / 2), WHITE);
  }
  add(beam(HALF * 2 + 0.9, 0.16, 0.08, 0, low[0] - 0.09, low[1] - 0.01), WHITE);
  // Chimney of bricks
  add(beam(0.8, 1.7, 0.7, 2.1, RIDGE - 0.75, top + 0.2, 0.05), '#b9a08c');
  for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) add(beam(0.255, 0.17, 0.09, 2.1 + (k - 1) * 0.265 + (r % 2 ? 0.05 : -0.05) * (k === 1 ? 1 : 0), RIDGE - 0.35 + r * 0.2, top + 0.55, 0.03), mix('#a14f38', '#cf7a56', luck(r * 7 + k)).getStyle());
  add(beam(1, 0.16, 0.9, 2.1, RIDGE + 0.88, top + 0.2, 0.06), '#8f7f78');

  // Windows: white frames, curtains, warm light, a geranium inside
  for (const x of [-2.55, 2.55]) {
    const w = 1.36, h = 1.36, y = 1.35, z = FRONT + 0.06;
    light.push(tint(new THREE.PlaneGeometry(w, h, 10, 10).translate(x, y + h / 2, z), (px, py) => mix('#ffd27a', '#f27a22', Math.hypot(px - x, py - y - 0.5) * 1.15)));
    for (const s of [-1, 1]) light.push(tint(curtain(s, w, h).translate(x, y, z + 0.015), (px, py) => mix('#e8a868', '#ffe6bd', 0.62 + 0.38 * Math.sin(px * 46))));
    for (const s of [-1, 1]) { add(beam(0.16, h + 0.32, 0.13, x + s * (w / 2 + 0.06), y - 0.16, z + 0.03), WHITE); add(beam(0.1, 0.12, 0.05, x + s * (w / 2 + 0.18), y + h + 0.1, z + 0.05), WHITE); }
    add(beam(w + 0.5, 0.18, 0.17, x, y + h + 0.03, z + 0.04), WHITE);
    add(beam(w + 0.42, 0.13, 0.24, x, y - 0.13, z + 0.07), WHITE);
    add(beam(0.065, h, 0.07, x, y, z + 0.04), WHITE);
    add(beam(w, 0.065, 0.07, x, y + h * 0.6, z + 0.04), WHITE);
    add(beam(w - 0.1, 0.24, 0.26, x, y - 0.42, z + 0.16, 0.04), '#7a5236'); // flower box
    for (let k = 0; k < 9; k++) { const fx = x - 0.54 + k * 0.135, fy = y - 0.12 + luck(k + x) * 0.12; add(egg(0.1, 0.09, 0.09, fx, fy, z + 0.18, 10), '#4f7a4a'); if (k % 2 === 0) add(egg(0.07, 0.06, 0.06, fx, fy + 0.09, z + 0.23, 10), k % 4 ? '#f3a6b4' : '#e8604f'); }
  }
  // The open door
  const doorY = 0.46;
  light.push(tint(new THREE.PlaneGeometry(1.02, 2, 6, 12).translate(0, doorY + 1, FRONT + 0.06), (x, y) => mix('#ffe09a', '#f5862c', Math.hypot(x * 1.2, y - 1.3) * 0.8)));
  for (const s of [-1, 1]) add(beam(0.16, 2.14, 0.15, s * 0.6, doorY, FRONT + 0.07), WHITE);
  add(beam(1.44, 0.18, 0.18, 0, doorY + 2.05, FRONT + 0.08), WHITE);
  const door = join(tint(beam(0.98, 1.96, 0.07, 0.49, 0, 0), '#4f7d86'), ...[0.12, 0.72, 1.32].map(y => tint(beam(0.7, 0.48, 0.05, 0.49, y, 0.035), '#6a9aa2')), tint(egg(0.045, 0.045, 0.045, 0.88, 0.95, 0.09, 12), '#e8c06a'));
  g.push(door.rotateY(-1.12).translate(-0.5, doorY, FRONT + 0.1));

  // Porch: deck, posts, railing, and a small gable of its own
  const PZ = FRONT + 1.55, PW = 1.42, PY = 2.72, PEAK = 3.72;
  add(beam(PW * 2 + 0.16, 0.14, 1.7, 0, 0.33, FRONT + 0.8), '#b99c78');
  for (let k = 0; k < 5; k++) add(beam(PW * 2 + 0.2, 0.05, 0.3, 0, 0.45, FRONT + 0.17 + k * 0.325, 0.02), mix('#b5946c', '#d6b88c', luck(k + 3)).getStyle());
  for (const s of [-1, 1]) {
    add(beam(0.17, PY - 0.4, 0.17, s * PW, 0.45, PZ), WHITE);
    add(beam(0.27, 0.13, 0.27, s * PW, PY - 0.14, PZ), WHITE);
    add(egg(0.3, 0.22, 0.28, s * PW, 0.12, PZ, 14), STONE);
    add(new THREE.TorusGeometry(0.42, 0.045, 8, 14, Math.PI / 2).rotateZ(s > 0 ? 0 : Math.PI / 2).translate(s * (PW - 0.47), PY - 0.5, PZ), WHITE); // braces
    const near = 0.66; // railing at the front beside the steps, and along the sides
    add(beam(PW - near, 0.09, 0.11, s * (PW + near) / 2, 1.18, PZ), WHITE);
    for (let x = near + 0.05; x < PW - 0.1; x += 0.17) add(beam(0.06, 0.68, 0.05, s * x, 0.5, PZ), WHITE);
    add(beam(0.11, 0.82, 0.11, s * near, 0.45, PZ), WHITE);
    add(egg(0.08, 0.08, 0.08, s * near, 1.32, PZ, 12), WHITE);
    add(beam(0.11, 0.09, 1.4, s * PW, 1.18, FRONT + 0.8), WHITE);
    for (let z = FRONT + 0.2; z < PZ - 0.1; z += 0.19) add(beam(0.05, 0.68, 0.06, s * PW, 0.5, z), WHITE);
  }
  const reach = PW + 0.34, rise = PEAK - PY + 0.12, long = Math.hypot(reach, rise);
  for (const s of [-1, 1]) for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { // small shingles
    const t = (r + 0.5) / 5, c = shingle(r * 13 + k + 77 * s + 200);
    add(new RoundedBoxGeometry(long / 5 * 1.25, 0.07, 0.35, 1, 0.028).rotateZ(-s * (Math.atan2(rise, reach) - 0.06)).translate(s * reach * (1 - t), PY - 0.08 + rise * t + 0.06, FRONT + 0.05 + k * 0.342), () => c);
  }
  add(pole([0, PEAK + 0.12, FRONT - 0.6], [0, PEAK + 0.12, PZ + 0.38], 0.075), '#5d5560');
  const gable = new THREE.Shape([new THREE.Vector2(-PW - 0.05, 0), new THREE.Vector2(PW + 0.05, 0), new THREE.Vector2(0, PEAK - PY - 0.04)]);
  add(new THREE.ExtrudeGeometry(gable, { depth: 0.08, bevelEnabled: false }).translate(0, PY + 0.02, PZ - 0.02), RED);
  for (let x = -1.1; x < 1.2; x += 0.22) { const h = (1 - Math.abs(x) / (PW + 0.05)) * (PEAK - PY - 0.1); if (h > 0.1) add(beam(0.055, h, 0.05, x, PY + 0.02, PZ + 0.07, 0.02), '#c64733'); }
  add(beam(PW * 2 + 0.3, 0.17, 0.2, 0, PY - 0.1, PZ), WHITE);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(long + 0.06, 0.2, 0.08, 2, 0.03).rotateZ(-s * Math.atan2(rise, reach)).translate(s * reach / 2, PY - 0.08 + rise / 2, PZ + 0.38), WHITE);
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 28).rotateX(Math.PI / 2).translate(0, PY + 0.4, PZ + 0.1), WHITE); // a heart of light in the gable
  light.push(tint(new THREE.CircleGeometry(0.145, 28).translate(0, PY + 0.4, PZ + 0.14), '#ffd27c'));
  add(beam(0.035, 0.29, 0.02, 0, PY + 0.255, PZ + 0.145, 0.01), WHITE);
  add(beam(0.29, 0.035, 0.02, 0, PY + 0.383, PZ + 0.145, 0.01), WHITE);
  add(beam(1.3, 0.3, 0.42, 0, 0.0, PZ + 0.32, 0.05), '#c7a67a');
  add(beam(1.5, 0.16, 0.44, 0, 0.0, PZ + 0.7, 0.05), '#d3b488');
  add(beam(0.8, 0.03, 0.42, 0, 0.5, FRONT + 0.5, 0.01), '#b8483a'); // a rag rug
  for (const z of [0.36, 0.5, 0.64]) add(beam(0.8, 0.034, 0.05, 0, 0.5, FRONT + z, 0.01), '#f0dcb0');
  // Lantern by the door
  const LX = 1, LY = 2.05, LZ = PZ + 0.02;
  add(pole([LX, PY - 0.08, LZ], [LX, LY + 0.3, LZ], 0.012), '#3a3034');
  add(new THREE.ConeGeometry(0.13, 0.12, 20).translate(LX, LY + 0.24, LZ), '#3a3034');
  add(beam(0.2, 0.04, 0.2, LX, LY - 0.13, LZ), '#3a3034');
  light.push(tint(egg(0.08, 0.13, 0.08, LX, LY + 0.04, LZ, 16), '#ffe2a0'));

  // Stack of firewood under the left window, and a chopping block with an axe
  for (let r = 0; r < 4; r++) for (let k = 0; k < 9 - (r === 3 ? 2 : 0); k++) {
    const x = -HALF - 1.9 + k * 0.23 + (r % 2) * 0.115, y = 0.12 + r * 0.2, z = FRONT - 0.35, rr = 0.1 + luck(r * 9 + k) * 0.018;
    add(new THREE.CylinderGeometry(rr, rr, 0.8, 14).rotateX(Math.PI / 2).translate(x, y, z), luck(k + r * 5) > 0.45 ? '#e9e0d2' : '#8d6a4a');
    add(new THREE.CircleGeometry(rr * 0.92, 16).translate(x, y, z + 0.405), (px, py) => mix('#e9b878', '#f7d9a4', Math.hypot(px - x, py - y) * 12));
  }
  add(new THREE.CylinderGeometry(0.33, 0.37, 0.5, 26).translate(3.6, 0.25, 4.1), '#94714d');
  add(new THREE.CylinderGeometry(0.31, 0.31, 0.02, 26).translate(3.6, 0.51, 4.1), '#edc68c');
  add(pole([3.5, 0.62, 4.1], [4.12, 1.12, 4.2], 0.026), '#cfa468');
  add(new RoundedBoxGeometry(0.3, 0.12, 0.05, 2, 0.02).rotateZ(-0.9).translate(3.53, 0.6, 4.1), '#a9b4bc');
  // Riukuaita: pairs of stakes, and long poles leaning between them
  for (const s of [-1, 1]) {
    const Z = 5.3, start = 2.35, end = 9.4;
    for (let x = start, k = 0; x <= end; x += 1.15, k++) for (const d of [-0.09, 0.09]) add(pole([s * x, 0, Z + d], [s * x + (luck(k + d * 50) - 0.5) * 0.08, 1.42 + luck(k * 3 + d * 40) * 0.16, Z + d], 0.042, 0.032), mix('#8f7a64', '#b8a284', luck(k + d)).getStyle());
    for (let x = start - 1.5, k = 0; x < end - 0.4; x += 0.27, k++) { // they rise towards the path
      const far = Math.min(end + 0.3, x + 2.7), a = Math.max(start - 0.12, x), y = (v: number) => 1.3 - (v - x) / 2.7 * 1.22 + luck(k) * 0.05;
      if (far - a > 0.5) add(pole([s * far, Math.max(0.05, y(far)), Z + (k % 3 - 1) * 0.03], [s * a, y(a), Z + (k % 3 - 1) * 0.03], 0.043, 0.033), mix('#94806a', '#cdb594', luck(k + 20)).getStyle());
    }
    for (let x = start, k = 0; x <= end; x += 1.15, k++) for (const y of [0.55, 1.02]) add(new THREE.TorusGeometry(0.1, 0.018, 6, 16).rotateX(Math.PI / 2).rotateZ(0.3).scale(0.75, 1, 1.25).translate(s * x, y + luck(k + y) * 0.06, Z), '#7a5c3c'); // bound with spruce twigs
  }
  // A rowan with red berries
  const RX = -6.1, RZ = 3.6;
  add(pole([RX, 0, RZ], [RX + 0.12, 1.9, RZ], 0.11, 0.07), '#8d8078');
  add(pole([RX + 0.08, 1.2, RZ], [RX + 0.75, 2.3, RZ + 0.1], 0.055, 0.035), '#8d8078');
  add(pole([RX + 0.08, 1.35, RZ], [RX - 0.6, 2.4, RZ - 0.05], 0.05, 0.03), '#8d8078');
  const crowns: [number, number, number, number][] = [[0.1, 2.75, 0, 0.8], [0.8, 2.45, 0.1, 0.56], [-0.62, 2.5, 0, 0.58], [0.4, 3.25, -0.1, 0.52], [-0.3, 3.15, 0.1, 0.5]];
  crowns.forEach(([x, y, z, r], n) => {
    const b = new THREE.SphereGeometry(r, 36, 26), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const w = 1 + 0.055 * Math.sin(p.getX(i) * 9 + n) * Math.sin(p.getY(i) * 10) + 0.04 * Math.sin(p.getZ(i) * 12 + n * 2); p.setXYZ(i, p.getX(i) * w, p.getY(i) * w * 0.9, p.getZ(i) * w); }
    b.computeVertexNormals();
    add(b.translate(RX + x, y, RZ + z), (_, py) => mix('#b0522c', '#f0a040', (py - y + r) / (2 * r)));
    for (let k = 0; k < 5; k++) { const a = k * 1.35 + n, up = -0.25 + luck(k + n * 6) * 0.7, cx = RX + x + Math.sin(a) * r * 0.86, cy = y + up * r * 0.8, cz = RZ + z + Math.abs(Math.cos(a)) * r * 0.86; for (let q = 0; q < 7; q++) add(egg(0.05, 0.05, 0.05, cx + Math.sin(q * 2.4) * 0.065, cy - (q % 3) * 0.05, cz + Math.cos(q * 2.4) * 0.055, 8), q % 3 ? '#e23a28' : '#ff6a48'); }
  });
  // Lingonberry bushes along the foot of the house
  for (let k = 0; k < 15; k++) { const x = -HALF + 0.2 + k * 0.56; if (Math.abs(x) < 1.75) continue; const r = 0.24 + luck(k) * 0.13; add(egg(r * 1.25, r, r, x, r * 0.55, FRONT + 0.42 + luck(k + 4) * 0.2, 14), (_, py) => mix('#3f5a38', '#7d9a50', py * 2.6)); for (let q = 0; q < 4; q++) add(egg(0.035, 0.035, 0.035, x + (luck(k * 4 + q) - 0.5) * r * 1.6, r * (0.7 + luck(q + k) * 0.55), FRONT + 0.42 + r * 0.85, 8), '#e2402f'); }

  const skin = softSkin(0.1, '#ffcf98', 0.12), shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.add(new THREE.Mesh(join(...g), skin), new THREE.Mesh(join(...light), shine));
  // Warm light on the ground and around the lamps
  const halo = glowPicture(1.6), glow = (w: number, h: number, c: string, o: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: halo, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const pool = glow(6.4, 6.5, '#ffa648', 0.5), lamp = glow(1.7, 1.7, '#ffb85c', 0.6), inside = glow(3.4, 3.8, '#ff9d40', 0.4);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.04, PZ + 1.7);
  lamp.position.set(LX, LY + 0.04, LZ + 0.16);
  inside.position.set(0, 1.5, FRONT + 0.5);
  group.add(pool, lamp, inside);
  for (const x of [-2.55, 2.55]) { const w = glow(3, 2.8, '#ff9d40', 0.16), f = glow(2.6, 2.2, '#ffa648', 0.3); w.position.set(x, 2, FRONT + 0.4); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.035, FRONT + 1.6); group.add(w, f); }
  const mist = glowPicture(0.9), smoke = Array.from({ length: 9 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, color: '#fff1e4', transparent: true, depthWrite: false, fog: false })); group.add(s); return s; });
  return {
    group,
    draw(seconds: number) {
      smoke.forEach((s, k) => {
        const t = (seconds * 0.11 + k / smoke.length) % 1;
        s.position.set(2.1 + t * t * 2.4 + Math.sin(seconds * 0.5 + k * 2) * 0.12 * t, RIDGE + 1 + t * 3.4, top + 0.2);
        s.scale.setScalar(0.5 + t * 1.9);
        s.material.opacity = 0.42 * Math.min(1, t * 6) * (1 - t) ** 1.2;
      });
      lamp.material.opacity = 0.58 + 0.05 * Math.sin(seconds * 2.3) + 0.03 * Math.sin(seconds * 7.1);
      pool.material.opacity = 0.48 + 0.02 * Math.sin(seconds * 1.7);
    },
  };
}
/** One half of the curtains, held to the side. */
export function curtain(s: number, w: number, h: number) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, t = p.getY(i) + 0.5, wide = 0.2 + 0.4 * Math.max(0, (t - 0.35) / 0.65) ** 1.6 + 0.06 * Math.max(0, 0.35 - t); p.setXYZ(i, s * (w / 2 - u * wide), t * h, 0); }
  if (s > 0) g.setIndex(Array.from(g.index!.array).reverse());
  return g;
}
