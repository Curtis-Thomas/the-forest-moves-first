import * as THREE from 'three';
import { egg, join, mix, softSkin, tint, turned, type makeGirl } from './girl.ts';
import { beam, curtain, glowPicture, pole, type makeHouse } from './house.ts';
import { HEATHER, HIMMELI_SHAPE, TREES } from './shapes.ts';

/** The story before the run, as a few quiet pictures: the house, the kitchen table, the tea, and the forest that moves first.
 *  While it is on it owns the camera, and it may move the girl and the house. Everything hangs on one clock, so it can be hurried along. */
export type Parts = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; girl: ReturnType<typeof makeGirl>; cottage: ReturnType<typeof makeHouse> };
/** What the page does for the story: its words, the warm veil between two pictures, its sounds, and what comes after it. */
export type Stage = { say(who: string, what: string): void; veil(v: number): void; pluck(): void; ready(): void;
  /** waits: the sounds are not here yet, so the story stays before the house. clock: the second of the story, for its sounds (tale.ts). */
  waits(): boolean; clock(t: number, hurried: boolean): void };
const YARD = new THREE.Vector3(500, 0, 0), ROOM = new THREE.Vector3(1000, 0, 0); // far from the forest, each in its own evening
// The seconds of the story
const INSIDE = 2, SIP = 11.6, WAVE = 14.5, OUT = 17.4, SLIDES = 18.9, PLUCK = 23, READY = 25, END = 27.2;
const WORDS: [number, number, string, string][] = [
  [2.5, 6.3, 'Aino', 'Supper needs mushrooms. Drink your tea first, the evenings are cold now.'], [6.5, 8, 'You', 'What is in it?'], [8.2, 12, 'Aino', 'Chaga, from the birch behind the sauna. And something of my own.'],
  [20.6, 22.9, '', 'The forest moved first.'], [23.7, READY, '', 'But it listens.']];
const NEXT = [2.5, 6.5, 8.2, SIP, OUT, 20.6, PLUCK, READY];
const step = (from: number, to: number, t: number) => { const s = Math.max(0, Math.min(1, (t - from) / (to - from))); return s * s * (3 - 2 * s); };
const luck = (n: number) => { const s = Math.sin(n * 91.7 + 4.3) * 43758.5453; return s - Math.floor(s); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// The kitchen has its own light: a low sun through the window, a candle, and a soft shadow under everything. The wave of the tea runs through it.
const WX = -0.45, WIDE = 2, LOW = 0.55, HIGH = 2.65, WALL = -2, CANDLE = V(1.12, 0.62, -0.72), CUP = V(0, 0, 0.3);
const light = { uRoom: { value: ROOM }, uTime: { value: 0 }, uWave: { value: 0 }, uFrom: { value: V(0, 0.9, 1.2) }, uBalls: { value: [] as THREE.Vector4[] } };
const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const BALLS = 8;
/** kind 0: a thing on the table. 1: the boards of the table. 2: what lies flat or stands behind, with the shadows of the things on it. */
const paint = (kind: number, side: THREE.Side = THREE.FrontSide) => new THREE.ShaderMaterial({
  vertexColors: true, side, uniforms: { ...light, uKind: { value: kind } },
  vertexShader: 'uniform vec3 uRoom; varying vec3 vAt, vN, vC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz - uRoom; vN = mat3(modelMatrix) * normal; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform vec3 uRoom, uFrom; uniform float uTime, uWave, uKind; uniform vec4 uBalls[${BALLS}]; varying vec3 vAt, vN, vC;
    ${NOISE}
    void main() {
      vec3 p = vAt, n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(cameraPosition - uRoom - p), c = vC, sun = normalize(vec3(-0.26, 0.74, -1.0));
      if (uKind == 1.0) { // old pine boards
        float board = p.z / 0.46 + 0.35, k = floor(board), edge = abs(fract(board) - 0.5) * 2.0, wind = noise(vec2(p.x * 0.8 + k * 9.0, p.z * 3.0));
        c *= 0.84 + 0.2 * hash(vec2(k, 3.0)) + 0.16 * noise(vec2(p.x * 1.6 + k * 7.0, (p.z + wind * 0.12) * 46.0)) - 0.12 * smoothstep(0.62, 0.9, noise(vec2(p.x * 1.1 + k * 5.0, p.z * 5.0 + k)));
        c *= 1.0 - 0.5 * smoothstep(0.955, 0.99, edge);
      }
      vec2 q = (p + sun * ((${WALL.toFixed(1)} - p.z) / sun.z)).xy; // where the light of the sun came through the window
      float soft = 0.03 + 0.03 * (p.z + 2.0), in1 = smoothstep(${(WIDE / 2).toFixed(2)}, ${(WIDE / 2).toFixed(2)} - soft * 2.0, abs(q.x - ${WX})) * smoothstep(${LOW} - soft, ${LOW} + soft, q.y) * smoothstep(${HIGH} + soft, ${HIGH} - soft, q.y);
      in1 *= smoothstep(0.02, 0.05 + soft, abs(q.x - ${WX})) * smoothstep(0.015, 0.04 + soft, abs(q.y - 1.95)) * step(${WALL.toFixed(1)}, p.z);
      in1 *= 0.5 + 0.5 * smoothstep(0.28, 0.55, noise(q * 4.0 + vec2(uTime * 0.12, 0.0))); // leaves move before the window
      float shade = 1.0, dark = 1.0;
      if (uKind > 0.0) for (int k = 0; k < ${BALLS}; k++) {
        vec3 to = uBalls[k].xyz - p; float r = uBalls[k].w, b = dot(to, sun), d = sqrt(max(0.0, dot(to, to) - b * b)), far = length(to);
        if (b > 0.0) shade *= smoothstep(-0.05, 0.24 + b * 0.1, d - r * 0.86);
        dark *= 1.0 - 0.62 * max(0.0, dot(n, to / far)) * min(1.0, r * r / (far * far) * 1.1) - 0.25 * smoothstep(r * 1.5, r * 0.7, length(to.xz)) * step(0.5, n.y);
      }
      vec3 way = vec3(${WX}, 1.7, ${WALL.toFixed(1)}) - p, fire = vec3(${CANDLE.toArray().join(', ')}) - p;
      float flick = 0.94 + 0.04 * sin(uTime * 2.1) + 0.02 * sin(uTime * 5.3), near = 1.0 / (1.0 + dot(fire, fire) * 0.9);
      vec3 l = mix(vec3(0.20, 0.11, 0.10), vec3(0.27, 0.21, 0.23), n.y * 0.5 + 0.5) + vec3(0.18, 0.11, 0.07) * max(0.0, dot(n, normalize(vec3(0.3, 0.5, 1.0))));
      l += vec3(0.95, 0.58, 0.34) * max(0.0, dot(n, normalize(way)) * 0.75 + 0.25) / (1.0 + dot(way, way) * 0.16) * 0.85;
      l += vec3(1.0, 0.5, 0.18) * max(0.0, dot(n, normalize(fire)) * 0.7 + 0.3) * near * flick * 0.95;
      l *= dark;
      l += vec3(3.0, 1.95, 0.98) * in1 * shade * max(0.0, uKind == 0.0 ? dot(n, sun) * 0.8 + 0.2 : dot(n, sun));
      float turn = pow(1.0 - max(0.0, dot(n, v)), 3.0);
      c *= l;
      if (uKind == 0.0) c += vec3(1.0, 0.62, 0.34) * turn * 0.24 * smoothstep(-0.4, 0.6, dot(n, normalize(way)));
      // Before the tea the evening is a little pale. The wave brings the colours, and gold.
      float d = length(p - uFrom), front = uWave * 6.5 - 0.6, came = smoothstep(front, front - 1.5, d) * step(0.001, uWave), band = exp(-pow((d - front + 0.4) * 1.5, 2.0)) * step(0.001, uWave);
      float grey = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(mix(vec3(grey) * vec3(1.04, 0.98, 0.94), c, 0.9), mix(vec3(grey), c, 1.22) * vec3(1.24, 1.1, 0.96) + vec3(0.03, 0.014, 0.0), came);
      c += (vC * 0.7 + 0.3) * vec3(1.0, 0.62, 0.2) * band * 0.42;
      float most = max(c.r, max(c.g, c.b)), over = max(0.0, most - 0.55);
      c *= (min(most, 0.55) + over / (1.0 + over * 3.2)) / max(most, 0.001); // bright light stays warm and never burns out
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** A chanterelle: a wavy trumpet of gold, with folds that run down its stem. */
function chanterelle(high: number, wide: number, seed: number) {
  const g = turned([[0.001, 0], [0.2, 0.01], [0.21, 0.2], [0.24, 0.45], [0.4, 0.68], [0.82, 0.86], [1, 0.95], [0.98, 1], [0.7, 0.96], [0.3, 0.8], [0.001, 0.72]], 72, 44), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), w = r * r, fold = y < 0.93 && r > 0.18 ? 0.035 * Math.sin(a * 26) * Math.min(1, y * 2) : 0, s = 1 + w * (0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2)) + fold;
    p.setXYZ(i, (x * s + y * y * 0.12 * Math.sin(seed)) * wide, (y + w * (0.1 * Math.sin(a * 3 + seed + 1) + 0.05 * Math.sin(a * 7 + seed))) * high, z * s * wide);
  }
  g.computeVertexNormals();
  return tint(g, (x, y, z) => mix('#f0c474', '#f2a01e', y / high * 1.6).lerp(new THREE.Color('#ffc23c'), Math.max(0, y / high - 0.8) * 3).multiplyScalar(y < high * 0.86 ? 0.9 + 0.14 * Math.sin(Math.atan2(z, x) * 26) : 1));
}
/** The basket of woven birch bark, large and close, and still empty. */
function bark() {
  const side = (r: number, low: number, inside: boolean) => {
    const g = new THREE.CylinderGeometry(r, low, 0.52, 80, 40, true), p = g.attributes.position;
    const cell = (x: number, y: number, z: number) => { const u = (Math.atan2(x, z) / 6.2832 + 0.5) * 20, w = (y / 0.52 + 0.5) * 5; return [Math.floor(u) + Math.floor(w), Math.abs(u % 1 - 0.5) * 2, Math.abs(w % 1 - 0.5) * 2, w]; };
    const c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const [n, u, w, row] = cell(p.getX(i), p.getY(i), p.getZ(i)), over = n % 2 ? 1 - u ** 3 : 1 - w ** 3, bulge = 1 + 0.045 * over + 0.05 * Math.cos(p.getY(i) / 0.52 * 3.1);
      p.setX(i, p.getX(i) * bulge); p.setZ(i, p.getZ(i) * bulge);
      col.copy(n % 2 ? mix('#d9a55e', '#f3cd8c', over) : mix('#a8703a', '#d0934f', over)).multiplyScalar((inside ? 0.62 : 1) * (0.8 + row * 0.04)); col.toArray(c, i * 3);
    }
    if (inside) g.setIndex(Array.from(g.index!.array).reverse());
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
    return g.toNonIndexed().translate(0, 0.27, 0);
  };
  const grip = new THREE.TorusGeometry(0.55, 0.036, 10, 60, Math.PI).scale(1, 1.02, 1.7);
  return join(side(0.58, 0.45, false), side(0.55, 0.42, true), tint(new THREE.CircleGeometry(0.44, 40).rotateX(-Math.PI / 2).translate(0, 0.03, 0), '#8a5c30'), tint(new THREE.TorusGeometry(0.575, 0.034, 12, 72).rotateX(Math.PI / 2).translate(0, 0.53, 0), '#e0ae68'),
    tint(grip.translate(0, 0.5, 0).rotateY(0.5), (x, y) => mix('#a8713a', '#dca460', y - 0.3 + 0.12 * Math.sin(x * 40))));
}
/** A kuksa: a cup carved from the burl of a birch, with a hole for two fingers and a loop of leather. */
function kuksa() {
  const burl = (x: number, y: number, z: number) => mix('#a56a34', '#e8b777', 0.55 + 0.28 * Math.sin(y * 26 + 3 * Math.sin(x * 7) + 2 * Math.sin(z * 9)) + 0.16 * Math.sin(x * 23 + z * 17));
  const cup = turned([[0.001, 0], [0.19, 0], [0.32, 0.055], [0.4, 0.17], [0.415, 0.31], [0.4, 0.355], [0.372, 0.335], [0.355, 0.2], [0.27, 0.08], [0.001, 0.06]], 72, 60);
  const s = new THREE.Shape(), h = new THREE.Path();
  s.moveTo(0.385, -0.15); s.bezierCurveTo(0.52, -0.13, 0.6, -0.12, 0.74, -0.1); s.bezierCurveTo(0.88, -0.07, 0.88, 0.07, 0.74, 0.1); s.bezierCurveTo(0.6, 0.12, 0.52, 0.13, 0.385, 0.15); s.quadraticCurveTo(0.45, 0, 0.385, -0.15); // round like the bowl, so that it does not reach into the tea
  h.absellipse(0.58, 0, 0.085, 0.055, 0, 6.2832, true); s.holes.push(h);
  const grip = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, 0.33, 0);
  return join(tint(cup, (x, y, z) => (Math.hypot(x, z) < 0.385 && y > 0.05 ? burl(x, y, z).multiplyScalar(0.72) : burl(x, y, z))), tint(grip, burl), tint(new THREE.TorusGeometry(0.07, 0.011, 8, 30).scale(1, 1.5, 1).rotateY(0.6).translate(0.79, 0.22, 0.02), '#5b3524'), tint(egg(0.022, 0.012, 0.022, 0.71, 0.36, 0, 12), '#f6ead0'));
}
/** Her mittens around the cup, knitted with a band of small crosses like her hat, and the red sleeves of her anorak. */
function mittens() {
  const wool = (x: number, y: number, z: number) => { // y: from the wrist to the tips
    const a = Math.atan2(x, z) / 6.2832 * 12, band = (y + 0.1) / 0.075, k = Math.abs((a % 1 + 1) % 1 - 0.5) * 2;
    if (Math.abs(band) < 1) return Math.abs(band) > 0.8 || Math.abs(k - Math.abs(band)) < 0.26 ? new THREE.Color('#2f5a94') : new THREE.Color('#f3e6cb');
    return mix('#2f5a94', '#5588c4', 0.4 + y * 1.4).multiplyScalar(0.93 + 0.09 * Math.sin(a * 16));
  };
  return [-1, 1].map(s => {
    const wrist = V(s * 0.72, 0.06, 0.52), way = V(s * 0.36, 0.27, -0.12).sub(wrist).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way), hand = wrist.clone().addScaledVector(way, 0.27), ring = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), way);
    const cuff = (r: number, w: number, at: number) => new THREE.TorusGeometry(r, w, 14, 40).applyQuaternion(ring).translate(wrist.x + way.x * at, wrist.y + way.y * at, wrist.z + way.z * at), arm = new THREE.CatmullRomCurve3([wrist, wrist.clone().addScaledVector(way, -0.35), V(s * 1.5, -0.55, 1.35)]);
    return join(tint(new THREE.CapsuleGeometry(0.15, 0.27, 12, 60, 30), wool).applyQuaternion(turn).translate(hand.x, hand.y, hand.z), tint(new THREE.CapsuleGeometry(0.062, 0.13, 8, 20), '#4070ac').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(s * -0.8, 0.55, 0.05).normalize())).translate(hand.x - s * 0.13, hand.y + 0.13, hand.z + 0.1),
      tint(cuff(0.14, 0.05, -0.0), '#2f5a94'), tint(cuff(0.155, 0.055, -0.08), '#f3e6cb'), tint(new THREE.TubeGeometry(arm, 24, 0.185, 28), (_x, y) => mix('#98281f', '#d24a38', 0.8 + y * 0.6)));
  });
}
function kitchen() {
  const group = new THREE.Group(), things: THREE.BufferGeometry[] = [], flat: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: Parameters<typeof tint>[1]) => { things.push(tint(g, c)); };
  group.position.copy(ROOM);
  // Walls of logs around the window
  for (let k = 0; k < 13; k++) {
    const y = -1.1 + k * 0.42, tone = mix('#94663c', '#c4935c', luck(k)), log = (from: number, to: number) => flat.push(tint(beam(to - from, 0.41, 0.4, (from + to) / 2, y, WALL - 0.22, 0.12), (x, py) => tone.clone().multiplyScalar(0.86 + 0.1 * Math.sin(py * 60 + Math.sin(x * 2 + k) * 2) + 0.06 * Math.sin(x * 9 + k * 4))));
    if (y > LOW - 0.35 && y < HIGH) { log(-6, WX - WIDE / 2 - 0.05); log(WX + WIDE / 2 + 0.05, 6); } else log(-6, 6);
  }
  for (const [w, h, x, y] of [[4.6, 6, WX - WIDE / 2 - 2.35, -1.5], [4.6, 6, WX + WIDE / 2 + 2.35, -1.5], [WIDE + 0.2, 1.95, WX, -1.5], [WIDE + 0.2, 2, WX, HIGH + 0.05]]) flat.push(tint(beam(w, h, 0.05, x, y, WALL - 0.24), '#4a2e1c'));
  const cloth = tint(new THREE.PlaneGeometry(1.5, 4.1, 90, 150).rotateX(-Math.PI / 2).translate(0, 0.012, 0.35), (x, _, z) => { const a = Math.abs(x), red = (a > 0.6 && a < 0.66) || (a > 0.52 && a < 0.545), zig = a > 0.36 && a < 0.47 && Math.abs(((z * 5.5) % 1 + 1) % 1 - 0.5) * 0.18 + 0.37 > a - 0.02 && Math.abs(((z * 5.5) % 1 + 1) % 1 - 0.5) * 0.18 + 0.33 < a; return red || zig ? new THREE.Color('#b23a2c') : mix('#e2d2b2', '#f4e8ce', 0.5 + 0.5 * Math.sin(z * 90) * Math.sin(x * 90)); }); // a linen runner with a woven red border
  // The window: white frame, linen curtains, a geranium
  for (const s of [-1, 1]) { add(beam(0.15, HIGH - LOW + 0.3, 0.14, WX + s * (WIDE / 2 + 0.05), LOW - 0.15, WALL + 0.02), '#f3e6d0'); things.push(tint(curtain(s, WIDE + 0.5, HIGH - LOW + 0.35).translate(WX, LOW - 0.1, WALL + 0.16), (x, y) => (y < LOW + 0.06 && y > LOW - 0.02 ? new THREE.Color('#b8443a') : mix('#c9a878', '#fdf0d6', 0.55 + 0.45 * Math.sin(x * 44))))); }
  add(beam(WIDE + 0.5, 0.15, 0.15, WX, HIGH, WALL + 0.02), '#f3e6d0'); add(beam(WIDE + 0.5, 0.1, 0.42, WX, LOW - 0.14, WALL + 0.1), '#f0e0c6');
  add(beam(0.075, HIGH - LOW, 0.08, WX, LOW, WALL - 0.04), '#f3e6d0'); add(beam(WIDE, 0.065, 0.08, WX, 1.92, WALL - 0.04), '#f3e6d0');
  add(pole([WX - 1.4, HIGH + 0.27, WALL + 0.17], [WX + 1.4, HIGH + 0.27, WALL + 0.17], 0.026), '#7c5434');
  const POT = V(0.18, LOW - 0.04, WALL + 0.13);
  add(turned([[0.001, 0], [0.12, 0], [0.16, 0.2], [0.18, 0.24], [0.15, 0.25], [0.001, 0.22]], 30, 24).translate(POT.x, POT.y, POT.z), (_, y) => mix('#a04c2c', '#cd7348', (y - POT.y) * 4));
  for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.05 + 0.045 * Math.sqrt(k); add(egg(0.085, 0.028, 0.085, 0, 0, 0, 14).rotateX(Math.cos(a) * 0.6).rotateZ(-Math.sin(a) * 0.6).translate(POT.x + Math.sin(a) * r * 1.2, POT.y + 0.36 + luck(k) * 0.14 - r * 0.3, POT.z + Math.cos(a) * r * 0.8), mix('#3f6a3a', '#7fa055', luck(k + 5)).getStyle()); }
  for (const [x, y, z] of [[-0.09, 0.62, 0.05], [0.11, 0.68, 0], [0.02, 0.55, 0.1]]) { add(pole([POT.x + x * 0.4, POT.y + 0.3, POT.z], [POT.x + x, POT.y + y, POT.z + z], 0.008), '#5f7a40'); for (let k = 0; k < 9; k++) { const a = k * 2.4; add(egg(0.034, 0.03, 0.034, POT.x + x + Math.cos(a) * 0.05, POT.y + y + 0.01 + (k % 3) * 0.024, POT.z + z + Math.sin(a) * 0.05, 10), k % 2 ? '#e4553f' : '#f27a5c'); } }
  // On the table: chanterelles, the empty basket, rye bread, a candle
  for (const [x, z, h, w, lie, turn] of [[-0.92, 0.72, 0.36, 0.21, 0, 0.3], [-1.22, 0.62, 0.27, 0.15, 0, 2], [-0.72, 0.98, 0.32, 0.17, 1.42, 0.9], [-1.08, 1.02, 0.22, 0.13, 0, 4], [0.86, 0.95, 0.27, 0.16, 1.4, 3.6]]) things.push(chanterelle(h, w, turn * 3).rotateX(lie).rotateY(turn).translate(x, lie ? w * 0.72 : 0.01, z));
  things.push(bark().rotateY(0.2).translate(-1.22, 0.01, -0.42));
  add(new THREE.TorusGeometry(0.27, 0.13, 20, 60).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0.98, 0.09, 0.14), (x, y, z) => mix('#4c2a18', '#a56c3e', y * 4.6).lerp(new THREE.Color('#ead7b4'), y > 0.12 && Math.sin(x * 31 + z * 7) * Math.sin(z * 37 - x * 11) > 0.1 ? 0.42 : 0));
  add(turned([[0.001, 0], [0.2, 0], [0.24, 0.03], [0.21, 0.045], [0.1, 0.035], [0.095, 0.1], [0.001, 0.1]], 40, 40).translate(CANDLE.x, 0.01, CANDLE.z), '#6a5a58');
  add(new THREE.CapsuleGeometry(0.075, 0.33, 6, 28).translate(CANDLE.x, 0.27, CANDLE.z), (_, y) => mix('#ecd6a8', '#ffd98c', (y - 0.15) * 3));
  const flame = new THREE.Mesh(tint(turned([[0.001, 0], [0.026, 0.03], [0.03, 0.065], [0.012, 0.13], [0.001, 0.17]], 16, 16), (_, y) => mix('#ffa63a', '#fff2c0', 1.1 - y * 5)), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  flame.position.set(CANDLE.x, 0.52, CANDLE.z);
  // Mushrooms of last autumn, dried on a thread
  things.push(...Array.from({ length: 11 }, (_, k) => { const t = k / 10, y = 2.62 - Math.sin(t * 3.14) * 0.42; return tint(egg(0.085, 0.07, 0.03, -2.75 + t * 1.05, y, WALL + 0.07, 12).rotateX(0), k % 2 ? '#c99a62' : '#e0bd8a'); }));
  const board = tint(beam(7, 0.12, 4.2, 0, -0.12, 0.3, 0.04), '#cf9d62');
  group.add(new THREE.Mesh(join(...things), paint(0, THREE.DoubleSide)), new THREE.Mesh(join(...flat), paint(2)), new THREE.Mesh(board, paint(1)), new THREE.Mesh(cloth, paint(2)), flame);
  // The cup with the tea in it, and the hands that lift it
  const cup = new THREE.Group(), wood = new THREE.Mesh(kuksa(), paint(0)), hands = mittens().map(g => new THREE.Mesh(g, paint(0)));
  wood.rotation.y = 0.55;
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.366, 60).rotateX(-Math.PI / 2).translate(0, 0.285, 0), new THREE.ShaderMaterial({
    uniforms: { uTime: light.uTime, uGold: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xz / 0.366; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime, uGold; ${NOISE}
      void main() { float r = length(vP), a = atan(vP.y, vP.x) + r * 3.0 - uTime * (0.25 + 0.3 * uGold), s = noise(vec2(cos(a) * 2.0 + r * 3.0, sin(a) * 2.0 + uTime * 0.1)), w = noise(vP * 3.0 + uTime * 0.25);
        vec3 c = mix(vec3(0.20, 0.062, 0.016), vec3(0.42, 0.16, 0.04), smoothstep(0.5, 1.0, r) + s * 0.3); // chaga is dark, with red in it
        c += vec3(1.0, 0.62, 0.34) * smoothstep(0.34, 0.26, length((vP - vec2(-0.12, -0.42)) * vec2(1.0, 1.5) + (w - 0.5) * 0.1)) * 0.5; // the window lies on it
        vec3 g = mix(vec3(0.86, 0.37, 0.045), vec3(1.0, 0.52, 0.10), smoothstep(0.2, 0.9, s * 0.7 + w * 0.3)) + vec3(0.22, 0.14, 0.05) * exp(-r * r * 2.5);
        gl_FragColor = vec4(mix(c, g, uGold), 1.0);
        #include <colorspace_fragment>
      }` }));
  cup.add(wood, tea, ...hands);
  const straw = new THREE.Mesh(HIMMELI_SHAPE.clone().scale(0.42, 0.42, 0.42), paint(0));
  { const c = straw.geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 1.25, 0.86, 0.36); }
  const thread = new THREE.Mesh(tint(pole([0, 0.5, 0], [0, 3, 0], 0.005), '#8a6a44'), paint(0));
  straw.add(thread);
  group.add(cup, straw);
  // Steam, then ribbons of gold that wind out of the cup, and sparks between them
  const thin = (uniforms: object, vertexShader: string, fragmentShader: string, more = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: uniforms as Record<string, THREE.IUniform>, vertexShader, fragmentShader, ...more });
  const magic = { uTime: light.uTime, uGold: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 1 }, uFrom: { value: V(0, 0, 0) }, uSize: { value: 700 } };
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.7).translate(0, 0.85, 0), thin(magic, 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `
    varying vec2 vUv; uniform float uTime, uGold, uFade; ${NOISE}
    void main() { float y = vUv.y, sway = (noise(vec2(y * 2.2 - uTime * 0.35, 3.0)) - 0.5) * 0.5 * y, x = (vUv.x - 0.5 + sway) * 2.0, f = noise(vec2(x * 3.6 + sin(y * 5.0 - uTime * 0.7) * 0.6, y * 3.2 - uTime * 0.55)) * 0.65 + noise(vec2(x * 8.0, y * 5.5 - uTime * 0.9)) * 0.35;
      float a = smoothstep(0.36, 0.82, f) * smoothstep(0.42 + 0.4 * y, 0.05, abs(x)) * smoothstep(0.0, 0.14, y) * pow(1.0 - y, 1.3);
      gl_FragColor = vec4(mix(vec3(0.95, 0.8, 0.68), vec3(1.0, 0.62, 0.14) * 1.7, uGold), a * 0.62 * uFade);
      #include <colorspace_fragment>
    }`));
  const LINES = 5, strip = new THREE.PlaneGeometry(1, 1, 150, 1), ribbons = new THREE.InstancedMesh(strip, thin(magic, `
    varying vec2 vUv; varying float vNear; uniform float uTime, uGrow; uniform vec3 uFrom;
    void main() { vUv = uv; float k = float(gl_InstanceID), s = uv.x, a = k * 1.2566 + s * (5.5 + k * 0.4) + uTime * 0.55, r = 0.1 + s * (0.28 + 2.1 * uGrow * uGrow) * (0.8 + 0.12 * k), y = s * (0.6 + 1.3 * uGrow) + 0.1 * sin(a * 0.7 + k) * s;
      vec3 p = uFrom + vec3(cos(a) * r, y + (uv.y - 0.5) * (0.05 + 0.2 * s), sin(a) * r * 0.75); vec4 m = modelViewMatrix * vec4(p, 1.0); vNear = smoothstep(0.7, 2.0, -m.z); gl_Position = projectionMatrix * m; }`, `
    varying vec2 vUv; varying float vNear; uniform float uTime, uGold, uGrow, uFade; ${NOISE}
    void main() { float s = vUv.x, across = 1.0 - abs(vUv.y - 0.5) * 2.0, seen = smoothstep(uGrow * 1.25, uGrow * 1.25 - 0.3, s) * smoothstep(0.0, 0.12, s) * smoothstep(1.0, 0.6, s), run = 0.55 + 0.45 * noise(vec2(s * 9.0 - uTime * 1.2, 2.0));
      gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.86, 0.5), across * across), across * across * seen * run * 0.7 * uGold * uFade * vNear);
      #include <colorspace_fragment>
    }`), LINES);
  const MANY = 170, seeds = new Float32Array(MANY * 3).map((_, i) => luck(i * 1.7)), sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3)), thin(magic, `
    varying float vA; uniform float uTime, uGold, uGrow, uFade, uSize; uniform vec3 uFrom;
    void main() { float s = fract(position.x + uTime * (0.05 + 0.06 * position.y)), a = position.z * 6.283 + s * 5.0 + uTime * 0.4, r = 0.12 + s * (0.35 + 2.6 * uGrow * uGrow) * (0.4 + 0.8 * position.y);
      vec3 p = uFrom + vec3(cos(a) * r, s * (0.8 + 1.5 * uGrow) * (0.5 + position.z), sin(a) * r * 0.8); vA = uGold * uFade * smoothstep(0.0, 0.15, s) * smoothstep(1.0, 0.6, s) * (0.65 + 0.35 * sin(uTime * 1.6 + position.x * 40.0));
      vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uSize * (0.022 + 0.03 * position.y) / -m.z, 1.0, 40.0); }`, `
    varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 0.78, 0.36, vA * (smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.35, 0.15, d)));
      #include <colorspace_fragment>
    }`));
  ribbons.frustumCulled = sparks.frustumCulled = false;
  const halo = glowPicture(1.6), glow = (w: number, c: string, o: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: halo, color: c, transparent: true, opacity: o, depthWrite: false, depthTest: o > 0, blending: THREE.AdditiveBlending, fog: false }));
  const shine = glow(1.5, '#ff9d40', 0.4), day = glow(5.4, '#ffb060', 0.3), well = glow(1.9, '#ffab3c', 0);
  shine.position.copy(CANDLE).setZ(CANDLE.z + 0.1); day.position.set(WX, 1.9, WALL + 0.35);
  group.add(steam, ribbons, sparks, shine, day, well);
  // Birches before the window
  const outside = new THREE.InstancedMesh(TREES[0], softSkin(0.12, '#ffd9a0', 0.35), 12), o = new THREE.Object3D();
  for (let k = 0; k < 12; k++) { o.position.set(-9 + k * 1.35 + luck(k), -2.2, -9 - luck(k + 7) * 9); o.scale.setScalar(1.7 + luck(k + 3) * 0.7); o.rotation.y = k * 2; o.updateMatrix(); outside.setMatrixAt(k, o.matrix); }
  outside.frustumCulled = false;
  group.add(outside);
  const still = [[-1.22, 0.24, -0.42, 0.52], [-0.92, 0.2, 0.72, 0.17], [-1.22, 0.14, 0.62, 0.12], [-0.72, 0.1, 0.9, 0.14], [-1.08, 0.1, 1.02, 0.1], [0.98, 0.03, 0.14, 0.3], [CANDLE.x, 0.14, CANDLE.z, 0.13]].map(b => new THREE.Vector4(...b)), under = new THREE.Vector4();
  light.uBalls.value = [under, ...still];
  return {
    group,
    draw(t: number, seconds: number, tall: boolean) {
      const reach = step(SIP, SIP + 0.9, t), rise = step(SIP + 0.8, SIP + 2.4, t), drink = step(SIP + 2.2, SIP + 3.5, t), down = step(SIP + 3.7, SIP + 4.9, t), gold = step(SIP + 0.5, SIP + 2.4, t), wave = Math.max(0, t - WAVE) / 2.6, on = step(WAVE - 0.4, WAVE + 2.4, t);
      cup.position.set(0, rise * 0.56 + drink * 0.26 - down * 1.5, CUP.z + rise * 0.72 + drink * 0.34);
      cup.rotation.set(rise * 0.34 + drink * 0.32 - down * 0.3, 0, 0);
      cup.scale.setScalar(1);
      hands.forEach((h, k) => { h.position.set((k ? 1 : -1) * (1 - reach) * 0.5, -(1 - reach) * 0.55, (1 - reach) * 1.5); h.visible = reach > 0; });
      under.set(cup.position.x, cup.position.y + 0.16, cup.position.z, 0.4 * (1 - 0.4 * rise));
      straw.position.set(tall ? 0.3 : 1.02, tall ? 1.98 : 1.76, -0.75);
      straw.rotation.y = seconds * 0.12 + on * on * 2.6;
      flame.scale.set(1, 1 + 0.08 * Math.sin(seconds * 3.1) + 0.04 * Math.sin(seconds * 7.7), 1); flame.rotation.z = 0.06 * Math.sin(seconds * 1.7);
      shine.material.opacity = 0.38 + 0.03 * Math.sin(seconds * 2.1);
      light.uTime.value = seconds; light.uWave.value = wave;
      tea.material.uniforms.uGold.value = magic.uGold.value = gold;
      magic.uGrow.value = 0.25 * gold + 0.75 * on; magic.uFade.value = 1; magic.uSize.value = innerHeight * 1.1;
      magic.uFrom.value.set(cup.position.x, cup.position.y + 0.3 + down * 1.2, cup.position.z);
      steam.position.copy(cup.position).add(V(0, 0.27 * Math.cos(cup.rotation.x), 0.1 + 0.27 * Math.sin(cup.rotation.x)));
      steam.material.opacity = 1; steam.visible = down < 0.5;
      well.position.copy(cup.position).add(V(0, 0.42, 0.12)); well.material.opacity = 0.2 * gold * (1 - down);
      day.material.opacity = 0.26 + 0.4 * on;
    },
  };
}
function yard() {
  const group = new THREE.Group(), o = new THREE.Object3D(), skin = softSkin(0, '#ffd9a0', 0.35);
  group.position.copy(YARD);
  // The meadow, finer where the camera is near, with a trodden path to the steps
  const g = new THREE.PlaneGeometry(2, 2, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * (Math.abs(x) * 14 + Math.abs(x) ** 5 * 150), 0, 4 + Math.sign(z) * (Math.abs(z) * 14 + Math.abs(z) ** 5 * 150)); }
  const wavy = (x: number, z: number) => Math.sin(x * 0.9 + Math.sin(z * 0.7) * 1.4) * Math.sin(z * 1.1 + Math.sin(x * 0.5)) * 0.5 + Math.sin(x * 2.7 + z) * Math.sin(z * 3.1 - x * 0.6) * 0.28, bend = (z: number) => Math.sin((z - 4) * 0.16) * 1.5 * Math.min(1, Math.max(0, (z - 4) / 4));
  const land = new THREE.Mesh(tint(g, (x, _, z) => mix('#8f8a38', '#b5ab50', 0.5 + wavy(x, z) * 0.6).lerp(new THREE.Color('#d2aa6a'), step(1.35, 0.5, Math.abs(x - bend(z)) + wavy(x * 2, z * 2) * 0.3) * step(3.6, 4.4, z) * 0.8)), new THREE.MeshLambertMaterial({ vertexColors: true }));
  const spots: [number, number, number, number][] = [];
  for (let k = 0; k < 74; k++) { const x = -34 + luck(k) * 68, z = -5 - luck(k + 90) * 26; if (Math.abs(x) > 6 || z < -9) spots.push([x, z, 1.35 + luck(k + 40) * 0.6, k]); }
  for (const [x, z, s] of [[-9.4, 1.4, 1.75], [-11.5, 4.6, 1.95], [-8.2, -2.6, 1.6], [7.4, -1.6, 1.7], [10.2, 2.4, 1.9], [8.8, 5.9, 1.6], [13.6, 6.4, 2], [-14.6, 1.2, 1.8], [-12.6, 8.2, 2.05], [12.6, -2.4, 1.7]]) spots.push([x, z, s, x]);
  const wood = new THREE.InstancedMesh(TREES[0], skin, spots.length), shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 1.5).rotateX(-Math.PI / 2).translate(0.95, 0.025, 0.1), new THREE.MeshBasicMaterial({ map: glowPicture(1), color: '#2a1a10', transparent: true, opacity: 0.42, depthWrite: false }), spots.length + 1);
  spots.forEach(([x, z, s, n], k) => { o.position.set(x, 0, z); o.scale.set(s, s * 1.12, s); o.rotation.set(0, n * 2.1, 0); o.updateMatrix(); wood.setMatrixAt(k, o.matrix); o.rotation.y = 0; o.updateMatrix(); shade.setMatrixAt(k, o.matrix); });
  const blades = join(...Array.from({ length: 11 }, (_, k) => { const a = k * 2.4, h = 0.26 + luck(k) * 0.26, out = 0.12 + luck(k + 4) * 0.45; return tint(new THREE.ConeGeometry(0.017, h, 3, 3).translate(0, h / 2, 0).rotateZ(-Math.cos(a) * out).rotateX(Math.sin(a) * out).translate(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03), (_x, y) => mix('#8a873a', '#e3d078', y * 2.6)); })); // a tuft of autumn grass
  const plants = (shape: THREE.BufferGeometry, m: THREE.Material, n: number, seed: number, color?: string[]) => {
    const i = new THREE.InstancedMesh(shape, m, n);
    for (let k = 0, put = 0; put < n; k++) { const x = -17 + luck(k + seed) * 34, z = 3 + luck(k * 1.3 + seed + 9) * 12; if (Math.abs(x - bend(z)) < 1.3 || (Math.abs(z - 5.3) < 0.4 && Math.abs(x) < 9.6)) continue; o.position.set(x, 0, z); o.scale.setScalar(0.8 + luck(k + seed + 3) * 0.7); o.rotation.set(0, k, 0); o.updateMatrix(); if (color) i.setColorAt(put, new THREE.Color(color[k % color.length])); i.setMatrixAt(put++, o.matrix); }
    return i;
  };
  const all = [wood, shade, plants(HEATHER, skin, 60, 11), plants(blades, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 420, 50, ['#ffffff', '#f0f0d0', '#ffe8b8'])];
  for (const m of all) m.frustumCulled = false;
  shade.count = spots.length; shade.renderOrder = 1;
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshLambertMaterial({ color: '#ffbe3d', side: THREE.DoubleSide, emissive: '#7a4a08' }), 26);
  leaves.frustumCulled = false;
  group.add(land, ...all, leaves);
  return {
    group,
    draw(seconds: number) { for (let k = 0; k < 26; k++) { o.position.set(-13 + luck(k) * 26 + Math.sin(seconds * 0.7 + k) * 0.7, 6 - ((seconds * 0.5 + luck(k + 9) * 6) % 6), 1 + luck(k + 30) * 11); o.scale.setScalar(1); o.rotation.set(seconds + k, k, seconds * 1.4 + k); o.updateMatrix(); leaves.setMatrixAt(k, o.matrix); } leaves.instanceMatrix.needsUpdate = true; },
  };
}
/** The birches that glide over the path before she has taken a step. They stand in the real forest, where the run begins. */
function hedge() {
  const group = new THREE.Group(), n = 21, o = new THREE.Object3D(), trees = new THREE.InstancedMesh(TREES[0], softSkin(0, '#ffd9a0', 0.35), n), halo = glowPicture(1), LEAVES = 70;
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 1.5).rotateX(-Math.PI / 2).translate(0.95, 0, 0.1), new THREE.MeshBasicMaterial({ map: halo, color: '#2a1a10', transparent: true, opacity: 0.4, depthWrite: false }), n), leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.13), new THREE.MeshLambertMaterial({ color: '#ffbe3d', side: THREE.DoubleSide, emissive: '#7a4a08' }), LEAVES);
  const warm = (w: number, h: number, c: string) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: halo, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
  const lane = warm(9, 34, '#ffb04a'), far = warm(16, 13, '#ffc56a'), beams = [-1.7, 0.2, 2].map((x, k) => { const b = warm(2.3, 17, '#ffcf80'); b.position.set(x, 4.2, -8 - k * 2.6); b.rotation.z = -0.5; return b; });
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.06, -9); far.position.set(0, 3, -24);
  shade.renderOrder = 1;
  for (const m of [trees, shade, leaves]) m.frustumCulled = false;
  group.add(trees, shade, leaves, lane, far, ...beams);
  let last: number[] = [];
  return {
    group,
    draw(t: number, seconds: number, dt: number) {
      const moves = step(SLIDES, SLIDES + 2.4, t) * (1 - step(PLUCK + 0.2, PLUCK + 1.6, t));
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * 0.5, s = x === 0 ? 1 : Math.sign(x), a = Math.abs(x) / 5, d = (1 - a) * 0.5, shut = step(SLIDES + d, SLIDES + 1.9 + d, t), open = step(PLUCK + 0.15 + a * 0.35, PLUCK + 1.7 + a * 0.35, t), gone = step(READY, END, t);
        const at = s * (Math.abs(x) + (6.6 + 2.5 * (1 - a)) * (1 - shut) + (5.4 + 0.8 * (1 - a)) * open + gone * 7), z = -5.2 - (k % 3) * 1.25 - luck(k) * 0.7, big = (1.5 + luck(k + 5) * 0.35) * (1 - step(END - 0.5, END, t)) + 0.001, speed = dt > 0 && last[k] !== undefined ? (at - last[k]) / dt : 0;
        last[k] = at;
        o.position.set(at, 0, z); o.scale.set(big, big * (1.12 + luck(k + 2) * 0.15), big); o.rotation.set(0, k * 2.3, 0); o.rotateOnWorldAxis(V(0, 0, 1), Math.max(-0.2, Math.min(0.2, speed * 0.022))); o.updateMatrix(); trees.setMatrixAt(k, o.matrix);
        o.position.y = 0.024; o.rotation.set(0, 0, 0); o.updateMatrix(); shade.setMatrixAt(k, o.matrix);
      }
      for (let k = 0; k < LEAVES; k++) { // they carry their leaves with them
        const life = (seconds * (0.32 + luck(k) * 0.15) + luck(k + 3)) % 1, s = k % 2 ? 1 : -1, much = Math.sin(life * 3.14) * Math.min(1, moves * (1 - moves) * 5 + 0.25 * step(PLUCK, PLUCK + 1, t) * (1 - step(READY, END, t)));
        o.position.set(s * (0.6 + luck(k + 11) * 5 + (1 - moves) * 3) + Math.sin(seconds * 1.3 + k) * 0.5, 0.15 + luck(k + 20) * 4 * (1 - life) + life, -4.4 - luck(k + 8) * 3); o.rotation.set(seconds * 2 + k, k, seconds * 1.7); o.scale.setScalar(much * 1.2 + 0.001); o.updateMatrix(); leaves.setMatrixAt(k, o.matrix);
      }
      for (const m of [trees, shade, leaves]) m.instanceMatrix.needsUpdate = true;
      const lit = step(PLUCK + 0.4, PLUCK + 2, t) * (1 - step(READY + 0.4, END, t));
      lane.material.opacity = lit * 0.5; far.material.opacity = lit * 0.55; beams.forEach((b, k) => { b.material.opacity = lit * (0.2 + 0.03 * Math.sin(seconds * 0.8 + k * 2)); });
    },
    reset() { last = []; },
  };
}

export function makeOpening({ scene, camera, girl, cottage }: Parts) {
  const home = yard(), room = kitchen(), wood = hedge(), sets = [home.group, room.group, wood.group], dome = scene.getObjectByName('sky')!;
  const at = V(0, 0, 0), look = V(0, 0, 0), aim = new THREE.Quaternion(), place = V(0, 0, 0);
  scene.add(...sets);
  for (const o of [room.group, dome, ...scene.children.filter(c => (c as THREE.Light).isLight)]) o.traverse(x => x.layers.enable(1)); // what the kitchen needs. Behind its walls nothing else has to be drawn
  sets.forEach(s => { s.visible = false; s.traverse(o => { o.frustumCulled = false; }); }); // so that view.ts can make all of it ready on the first page
  let mode: 'off' | 'title' | 'play' = 'off', t = 0, goal = 0, stage: Stage | null = null, said = -1, rang = false, told = false, toys: THREE.Object3D[] = [], strings: THREE.Object3D | undefined;
  /** The keys and the notes belong to the run. In the story the strings appear when she plucks one. */
  const hide = (show: number) => {
    if (!strings) { strings = scene.children.find(c => c.children[0]?.renderOrder === 3.4); toys = scene.children.filter(c => c.renderOrder >= 3.8 && c.renderOrder <= 4); }
    for (const o of toys) o.visible = show >= 1;
    if (show >= 1 || !strings) return;
    strings.visible = show > 0;
    for (const m of strings.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { const u = (m.material as THREE.ShaderMaterial).uniforms; if (u?.uShow) u.uShow.value *= show; else m.material.opacity *= show * step(READY - 0.4, READY + 0.6, t); }
  };
  const shot = (a: number[], b: number[], v: number, base: THREE.Vector3) => { at.set(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v).add(base); look.set(a[3] + (b[3] - a[3]) * v, a[4] + (b[4] - a[4]) * v, a[5] + (b[5] - a[5]) * v).add(base); return a[6] + (b[6] - a[6]) * v; };
  const film = (fov: number) => { camera.position.copy(at); camera.lookAt(look); camera.fov = fov; camera.updateProjectionMatrix(); dome.position.copy(at); };
  const stop = () => { mode = 'off'; camera.layers.set(0); hide(1); girl.kantele(0, 0); stage = null; };
  return {
    title() { stop(); mode = 'title'; },
    play(s: Stage) { stop(); stage = s; mode = 'play'; t = goal = 0; said = -1; rang = false; told = false; wood.reset(); },
    /** On to the next line, or the next picture. The story runs faster until it is there, so nothing jumps. */
    next() { if (mode === 'play') goal = NEXT.find(n => n > Math.max(t, goal) + 0.3) ?? READY; },
    stop, now: () => t, jump(to: number) { t = goal = to; }, // jump: for looking at one picture
    /** Called in every picture, after everything else has been placed and just before it is drawn. */
    draw(seconds: number, dt: number) {
      const hurried = t < goal;
      if (mode === 'play' && !(t === 0 && stage?.waits())) t += dt * (hurried ? 7 : 1);
      if (t >= END && mode === 'play') stop();
      const indoors = mode === 'play' && t >= INSIDE && t < OUT, outside = mode === 'play' && t >= OUT;
      home.group.visible = mode === 'title' || (mode === 'play' && t < INSIDE); room.group.visible = indoors; wood.group.visible = outside;
      camera.layers.set(indoors ? 1 : 0);
      if (mode === 'off') return;
      const tall = camera.aspect < 1;
      if (home.group.visible) {
        const near = mode === 'play' ? step(0, INSIDE + 0.3, t) : 0, drift = Math.sin(seconds * 0.12) * 0.25;
        cottage.group.visible = true; cottage.group.position.copy(YARD); cottage.draw(seconds); home.draw(seconds);
        girl.group.position.set(YARD.x - 0.35, 0, 6.9); girl.group.rotation.y = -0.9;
        film(tall ? shot([drift - 0.6, 2.7, 25, 0.2, 0.2, 0, 50], [-2.4, 2.1, 5.4, -2.55, 2, 0, 46], near, YARD) : shot([-6.4 + drift, 2.6, 16.2, -3, 2.75, 0, 43], [-2.7, 2.1, 4.8, -2.55, 2, 0, 40], near, YARD));
      } else if (indoors) {
        room.draw(t, seconds, tall);
        const wide = tall ? 14 : 0, A = [0.95, 1.7, 3.3, -0.12, 0.66, -0.5, 40 + wide], B = [0.5, 1.5, 2.95, -0.05, 0.56, -0.35, 39 + wide], C = [0.14, 1.36, 2.5, 0, 0.46, 0, 39 + wide], D = [0, 1.62, 2.42, 0, 0.98, 0.2, 42 + wide], E = [-0.42, 1.6, 0.6, WX, 1.75, -2.4, 42 + wide];
        const ab = step(INSIDE - 3, 9.5, t), bc = step(7.6, SIP + 0.4, t), cd = step(SIP + 0.5, SIP + 2.6, t), de = step(WAVE + 0.5, OUT + 0.6, t), back = tall ? [0, 0.12, 0.75, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0], m = [0, 1, 2, 3, 4, 5, 6].map(k => { let v = A[k] + (B[k] - A[k]) * ab; v += (C[k] - v) * bc; v += (D[k] - v) * cd; v += back[k] * (1 - cd * 0.6); return v + (E[k] - v) * de; });
        film(shot(m, m, 0, ROOM));
      } else {
        const over = step(READY - 0.3, END, t), plucks = t >= PLUCK ? Math.exp(-(t - PLUCK) * 3.5) : 0, hold = step(OUT - 1, OUT, t) * (1 - step(READY, END - 0.6, t)), fov = camera.fov;
        wood.draw(t, seconds, dt);
        hide(t < PLUCK ? 0 : Math.min(0.999, step(PLUCK - 0.05, PLUCK + 0.5, t)));
        if (t > END - 0.5) for (const o of toys) o.visible = true;
        girl.kantele(hold, plucks + step(PLUCK - 0.6, PLUCK - 0.1, t) * (t < PLUCK ? 1 : 0) * 0.4);
        place.copy(camera.position); aim.copy(camera.quaternion);
        const s = step(OUT - 1.5, PLUCK + 1, t), mine = tall ? shot([-1.15, 1.75, 6.6, 0.1, 1.35, -5, 56], [-1, 1.95, 6.1, 0.05, 1.5, -5, 56], s, V(0, 0, 0)) : shot([-2.3, 1.55, 5, 0.35, 1.35, -4, 44], [-1.95, 1.7, 4.65, 0.3, 1.55, -4, 44], s, V(0, 0, 0));
        film(mine);
        camera.position.lerp(place, over); camera.quaternion.slerp(aim, over); camera.fov = mine + (fov - mine) * over; camera.updateProjectionMatrix(); dome.position.copy(camera.position);
      }
      if (mode !== 'play' || !stage) return;
      const n = WORDS.findIndex(([a, b]) => t >= a && t < b);
      if (n !== said) { said = n; stage.say(n < 0 ? '' : WORDS[n][2], n < 0 ? '' : WORDS[n][3]); }
      stage.veil(Math.max(step(INSIDE - 0.7, INSIDE, t) * (1 - step(INSIDE, INSIDE + 0.8, t)), step(OUT - 0.8, OUT, t) * (1 - step(OUT, OUT + 1, t))));
      if (t > 0) stage.clock(t, hurried);
      if (!rang && t >= PLUCK) { rang = true; stage.pluck(); }
      if (!told && t >= READY) { told = true; stage.ready(); }
    },
  };
}
