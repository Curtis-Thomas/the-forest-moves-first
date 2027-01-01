import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BURST, CLOUD, COMES, FADES, FLARES, FOX as FOX_PLACE, HEDGE, PHRASE, REACH, HEAVEN, HIMMELI, HOLD, IMPOSSIBLE, HOME, HOME_ROW, LAKE, LIFTS, MIDDLE, RISES, SKY, SPRUCE, STARTS, TAPIO, WAKES, WON, blend, bpm, isGate, placeAt } from '../core/balance.ts';
import type { Note } from '../core/chart.ts';
import { isFree, openness, played, times, type Pluck, type Run } from '../core/run.ts';
import { ROUND, bakeNoise, roundNoise } from './noise.ts';
import { BIRD, FLAME, GRASS, HEATHER, HIMMELI_SHAPE, MUSHROOMS, REEDS, TREES } from './shapes.ts';
import { PLANK, POSTS, REEDBED } from './shore.ts';
import { makeFox, makeRibbon, makeSkyFoxes } from './fox.ts';
import { makeGirl } from './girl.ts';
import { makeHouse } from './house.ts';
import { makeOpening } from './opening.ts';
import { makeSky } from './sky.ts';
import { makeBirth } from './birth.ts';
import { makeLake } from './lake.ts';
import { makeStrings, TONES, WIDTHS } from './strings.ts';
import { makeWood } from './wood.ts';
import type { Now } from './scene.ts';

/** Soft skin: the colour of the shape, a little light of its own, and a gentle glow where it turns away. */
function skin(self: number, rim: string, much: number, wild?: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), u = { uSelf: { value: self }, uRim: { value: new THREE.Color(rim).multiplyScalar(much) }, ...(wild && { uFlow: wild }) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uSelf, uFlow; uniform vec3 uRim;\nvoid main() {').replace('#include <color_fragment>', wild ? '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, 0.5 + 0.5 * cos(6.2832 * (vViewPosition.z * 0.018 + diffuseColor.r * 0.35 - uFlow * 0.3 + vec3(0.0, 0.36, 0.64))), 0.5) * vec3(0.62, 0.5, 0.7);' : '#include <color_fragment>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSelf + uRim * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);');
  };
  m.customProgramCacheKey = () => (wild ? 'wild skin' : 'skin');
  return m;
}
/** One soft cumulus: many round heads, lit from the upper left, rose and violet below, and with edges that melt away. */
function cloudPicture() {
  const W = 512, H = 320, d = new Uint8Array(W * H * 4), rnd = (n: number) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
  const heads = Array.from({ length: 34 }, (_, k) => { const x = (rnd(k) - 0.5) * 1.5, top = 0.62 * (1 - (x / 0.86) ** 2); return { x, y: -0.36 + rnd(k + 40) * Math.max(0.05, top + 0.12), r: 0.13 + rnd(k + 80) * 0.15 }; });
  const light = new THREE.Color('#fffaf4'), rose = new THREE.Color('#f6b9cf'), violet = new THREE.Color('#a58fc9'), c = new THREE.Color();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i / W - 0.5) * 2, y = (j / H - 0.5) * 1.25;
    let sum = 0, nx = 0, ny = 0;
    for (const h of heads) { const dx = x - h.x, dy = y - h.y; if (dx * dx + dy * dy > h.r * h.r * 4.6) continue; const w = Math.exp(-(dx * dx + dy * dy) / (h.r * h.r) * 1.5); sum += w; nx += dx / h.r * w; ny += dy / h.r * w; }
    const lit = 0.5 + 0.42 * (ny - nx * 0.45) / (sum + 0.25) + y * 0.55, dense = Math.max(0, Math.min(1, (sum - 0.16) * 1.15)), flat = Math.max(0, Math.min(1, (y + 0.6) * 4));
    c.copy(violet).lerp(rose, Math.max(0, Math.min(1, lit * 1.7))).lerp(light, Math.max(0, Math.min(1, lit * 1.5 - 0.45)));
    const edge = Math.max(0, Math.min(1, (1 - Math.abs(x)) * 6)) * Math.max(0, Math.min(1, (0.62 - Math.abs(y)) * 9));
    c.multiplyScalar(0.92);
    d.set([c.r * 255, c.g * 255, c.b * 255, 255 * dense * dense * (3 - 2 * dense) * flat * edge], (j * W + i) * 4);
  }
  const t = new THREE.DataTexture(d, W, H);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
/** The cloud without its empty corners: what is clear glass all over does not have to be painted. In upright strips, each as high as the cloud is there. */
function cloudShape(d: Uint8Array, W: number, H: number) {
  const N = 16, ROOM = 0.05, p: number[] = [], uv: number[] = [], low: number[] = [], high: number[] = [];
  for (let k = 0; k <= N; k++) { // the billows move the picture a little, so there is room around it
    let a = H, b = -1;
    for (let i = Math.max(0, Math.floor(((k - 1) / N - ROOM) * W)); i < Math.min(W, ((k + 1) / N + ROOM) * W); i++) for (let j = 0; j < H; j++) if (d[(j * W + i) * 4 + 3]) { a = Math.min(a, j); b = Math.max(b, j); }
    low.push(b < 0 ? 0.5 : Math.max(0, a / H - ROOM)); high.push(b < 0 ? 0.5 : Math.min(1, (b + 1) / H + ROOM));
  }
  for (let k = 0; k < N; k++) for (const [n, v] of [[k, low[k]], [k + 1, low[k + 1]], [k + 1, high[k + 1]], [k, low[k]], [k + 1, high[k + 1]], [k, high[k]]]) { p.push(n / N - 0.5, (v - 0.5) * 0.62, 0); uv.push(n / N, v); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}
const LONG = 8.6, WIDE = 1.65, AHEAD = 3.2, FAR = 13, CROSS = 0.75, HIT = -2.6, HER = 1.55, FAST = 2, // where a string is plucked, where she runs, and how much faster the notes come than the ground
  MID = MIDDLE, EDGE = 2.5 * WIDE;
const TREE = [0, 1, 2, 3, 4, 5, 0, 0], CAP = [0, 1, 2, 3, 4, 5, 6, 0], PATH = [0, 0, 1, 2, 3, 4, 0, 0]; // which shape belongs to which place
const GLOW = ['#ffdc9a', '#ffc98a', '#ffb0c0', '#a8e4d4'].map(c => new THREE.Color(c));
const SPECTRUM = ['#ff5fa8', '#ffc24d', '#4fe3c1', '#5aa8ff', '#a66bff', '#8dff8a'].map(c => new THREE.Color(c)); // the colours of the open sky
const BENDS = import.meta.env.DEV && new URLSearchParams(location.search).has('bend'); // a try: behind a closed gate the road turns away, and what is played brings it back
const ASLEEP = new THREE.Color(0.42, 0.45, 0.5), WARM = new THREE.Color('#ffe0a0'), COOL = new THREE.Color('#a8ffe4'), dozing = new THREE.Color(), PLAIN = new THREE.Color(1, 1, 1), DIM = new THREE.Color(0.6, 0.5, 0.48), SHUT = new THREE.Color(0.42, 0.4, 0.6), OPEN = new THREE.Color(1.45, 1.3, 1.05); // a gate is dark while it is closed and warm when it opens
const color = (c: string) => new THREE.Color(c);
const GRASSES = ['#b8a83c', '#6f8a48', '#8a7a9a', '#3f9a84', '#6fb0c4', '#a8609a', '#f6d3e0', '#b8a83c'];
// One evening: golden hour, sunset, the last light on the lake, night, northern lights, the open sky, a cloud.
// And at home it is the same golden evening as before. tall and up: where the camera is and how high it looks.
const DAY = { top: '#6fa3d8', low: '#ffd39a', sun: '#ffdf9a', high: 0.17, stars: 0, aurora: 0, open: 0, sky: 1.9, light: 2.9, lamp: '#ffd9a0', glow: 0, tall: 7.4, up: 1.2, ground: ['#a8a04a', '#9c9443'] };
const LOOK = [
  DAY,
  { ...DAY, top: '#5d6fb8', low: '#ffb27c', sun: '#ffb26a', high: 0.13, sky: 1.8, light: 2.4, lamp: '#ffc288', glow: 0, ground: ['#6f7d4a', '#657344'] },
  { ...DAY, top: '#3a3f86', low: '#ff9468', sun: '#ff9a55', high: 0.075, stars: 0.15, sky: 1.7, light: 2, lamp: '#ffa878', glow: 0, up: 1.4, ground: ['#5a4f86', '#5a4f86'] },
  { ...DAY, top: '#0a1a3c', low: '#2c6a80', sun: '#000000', high: -0.2, stars: 0.8, aurora: 0.1, sky: 1.5, light: 0.7, lamp: '#a8d8ff', glow: 0.24, ground: ['#1a4f4e', '#164643'] },
  { ...DAY, top: '#060d26', low: '#16435e', sun: '#000000', high: -0.2, stars: 1, aurora: 1, sky: 1.5, light: 0.7, lamp: '#a8ffe0', glow: 0.24, up: 1.8, ground: ['#1d4666', '#193e5c'] },
  { ...DAY, top: '#120a3a', low: '#5a2a78', sun: '#000000', high: -0.2, stars: 0.8, aurora: 0, open: 1, sky: 1.6, light: 0.8, lamp: '#ffc8f0', glow: 0.24, tall: 4.7, up: 3.1, ground: ['#1c0f3e', '#1c0f3e'] },
  { ...DAY, top: '#5b78c8', low: '#ffc4d2', sun: '#ffe6c0', high: 0.1, stars: 0.35, aurora: 0.12, sky: 1.5, light: 1.5, lamp: '#ffcdb8', glow: 0, tall: 6.8, up: 1.2, ground: ['#f3cbdc', '#f3cbdc'] },
  { ...DAY, top: '#7c8fd0', low: '#ffc07e', sun: '#ffcf80', lamp: '#ffc98c', high: 0.14, light: 3, ground: ['#a59c48', '#9c9443'] },
].map((l, p) => ({ ...l, top: color(l.top), low: color(l.low), sun: color(l.sun), lamp: color(l.lamp), floor: color(l.ground[0]), grass: color(GRASSES[p]) }));

/** A note is a whole mushroom: a pale stem, and a round cap with light spots in the colour of its string. */
function noteShape(cap: boolean) {
  const p: number[] = [], c: number[] = [], add = (g: THREE.BufferGeometry, tone: (x: number, y: number, z: number) => number) => { const q = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), t = tone(x, y, z); p.push(x, y, z); c.push(t, t, t); } };
  if (!cap) {
    add(new THREE.LatheGeometry([[0, 0], [0.27, 0.02], [0.3, 0.12], [0.2, 0.36], [0.19, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), 14), (x, y) => 0.72 + y * 0.3 - x * 0.35);
    add(new THREE.LatheGeometry([[0.18, 0.4], [0.33, 0.36], [0.19, 0.47]].map(([x, y]) => new THREE.Vector2(x, y)), 14), () => 1.05); // the ring round the stem
  } else {
    add(new THREE.CylinderGeometry(0.72, 0.3, 0.13, 28).translate(0, 0.55, 0), () => 0.5); // gills
    add(new THREE.SphereGeometry(0.75, 28, 10, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.72, 1).translate(0, 0.6, 0), (x, y, z) => 0.62 + 0.75 * (y - 0.6) - x * 0.2 - z * 0.08);
    for (const [a, h, size] of [[0, 1.45, 0.13], [0.9, 0.72, 0.12], [2.0, 0.85, 0.1], [3.1, 0.66, 0.12], [1.5, 0.3, 0.09], [2.55, 0.32, 0.08], [0.35, 0.32, 0.09], [4.4, 0.8, 0.1], [5.4, 0.75, 0.1]]) { // spots, lying on the cap
      const n = new THREE.Vector3(Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h));
      add(new THREE.CircleGeometry(size, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().setY(n.y / 0.72).normalize())).translate(n.x * 0.765, 0.6 + n.y * 0.555, n.z * 0.765), () => 2.6);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}
/** How much of the lake there is at a row, 0 to 1. */
const watery = (row: number) => { const w = blend(row); return (w.from === LAKE ? 1 - w.t : 0) + (w.to === LAKE && w.from !== LAKE ? w.t : 0); };
export function makeView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  bakeNoise(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 300), { dome, u: sky, paint: paintSky, ready: readySky } = makeSky();
  const fog = new THREE.Fog(LOOK[0].low.clone(), 26, 105);
  scene.fog = fog;
  scene.add(dome);
  sky.uTop.value.copy(LOOK[0].top);
  sky.uLow.value.copy(LOOK[0].low);
  sky.uSun.value.copy(LOOK[0].sun);
  sky.uSunHigh.value = LOOK[0].high;
  const hemi = new THREE.HemisphereLight('#fff0dc', '#8a7a58', 1.9), sun = new THREE.DirectionalLight('#ffd9a0', 2.9);
  sun.position.set(-11, 10, -1);
  sun.target.position.set(0, 0, -11);
  scene.add(hemi, sun, sun.target);

  const lit = skin(0, '#ffd9a0', 0.35), glowing = skin(0.62, '#7fe8d8', 0.3), warm = skin(0.62, '#ffc8a0', 0.35), flowing = { value: 0 }, wild = skin(0.62, '#ffd0e8', 0.3, flowing), bright = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const floor = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  // One ground from here to the horizon. Its colours run from place to place, and where the lake is it becomes water.
  const EDGES = 36, ground = new THREE.PlaneGeometry(260, 1, 1, EDGES - 1), lake = { uAt: { value: 0 }, uTime: { value: 0 }, uShock: { value: 99 }, uLights: { value: 0 } };
  ground.rotateX(-Math.PI / 2);
  const tint = new THREE.BufferAttribute(new Float32Array(EDGES * 2 * 3), 3), kind = new THREE.BufferAttribute(new Float32Array(EDGES * 2 * 3), 3), road = new THREE.BufferAttribute(new Float32Array(EDGES * 2), 1);
  ground.setAttribute('color', tint);
  ground.setAttribute('aRoad', road); // where the path lies
  ground.setAttribute('aKind', kind); // how much water, how much dark glass
  const earth = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  earth.onBeforeCompile = s => {
    Object.assign(s.uniforms, lake, { uRound: ROUND });
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uAt; attribute vec3 aKind; attribute float aRoad; varying float vRoad; varying vec2 vSpot, vSeen; varying vec3 vKind;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>\n vSeen = position.xz; vKind = aKind; vRoad = aRoad; vSpot = vec2(position.x, position.z - uAt * ${LONG.toFixed(1)});`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uTime, uShock, uLights; varying float vRoad; varying vec2 vSpot, vSeen; varying vec3 vKind;
      ${roundNoise('patchy')}
      void main() {
      if (vKind.z >= 1.0) discard; // over the clouds there is no ground`).replace('#include <fog_fragment>', `
      float close = exp(vSeen.y / 30.0), still = max(max(vKind.x, vKind.y), vKind.z);
      if (still < 1.0) { // where it is all water, no moss is worked out
      float moss = patchy(vSpot * 0.45) * 0.6 + patchy(vSpot * 1.7) * 0.4 * close + 0.2 * (1.0 - close);
      float bed = patchy(vSpot * 0.16 + 7.0), fern = smoothstep(0.52, 0.78, patchy(vSpot * vec2(0.8, 0.6) + 31.0)) * close;
      gl_FragColor.rgb *= mix(vec3(0.78 + 0.44 * moss) * mix(vec3(1.16, 0.96, 0.8), vec3(0.76, 1.0, 0.86), smoothstep(0.3, 0.7, bed)) * (1.0 - 0.2 * fern), vec3(1.0), still);
      float side = abs(vSeen.x - vRoad) + (patchy(vSpot * 0.9 + 3.0) - 0.5) * 1.5, path = smoothstep(4.9, 2.7, side) * (1.0 - still); // the trodden path
      gl_FragColor.rgb = mix(gl_FragColor.rgb, dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(1.95, 1.13, 0.50) * (0.88 + 0.24 * moss), path * 0.62);
      }
      if (vKind.x > 0.0) {
      float wave = sin(vSpot.x * 1.9 + sin(vSpot.y * 1.1 + uTime * 0.6) * 1.7) * sin(vSpot.y * 5.2 - uTime * 0.9 + sin(vSpot.x * 0.7) * 1.2);
      float road = exp(-pow((vSeen.x - vSeen.y * 0.2) * 0.17, 2.0));
      vec3 wet = mix(gl_FragColor.rgb, vec3(1.0, 0.63, 0.45), clamp(-vSeen.y / 60.0, 0.0, 0.55)) + vec3(1.0, 0.68, 0.42) * smoothstep(0.3, 1.0, wave) * (0.05 + 0.3 * road);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, wet, vKind.x);
      }
      if (uLights > 0.0 && still < 1.0) {
      float veil = patchy(vec2(vSeen.x * 0.07 + uTime * 0.025, vSeen.y * 0.035 + 11.0)), frost = patchy(vSpot * 2.3 + 5.0) * close;
      gl_FragColor.rgb += (vec3(0.02, 0.30, 0.19) * smoothstep(0.25, 0.85, veil) + vec3(0.10, 0.05, 0.26) * smoothstep(0.7, 0.2, veil) * 0.5) * (0.45 + 0.75 * frost) * uLights * (1.0 - still); } // the northern lights lie on the frost
      if (vKind.y > 0.0 && uShock < 12.0) {
      float front = length(vSeen) - uShock * 34.0; // the explosion runs out over the ground
      gl_FragColor.rgb += (0.5 + 0.5 * cos(6.2832 * (front * 0.05 + vec3(0.0, 0.36, 0.64)))) * smoothstep(-26.0, -3.0, front) * smoothstep(5.0, -3.0, front) * exp(-uShock * 1.1) * 0.7 * vKind.y;
      }
      gl_FragColor.a = (1.0 - 0.3 * vKind.y) * (1.0 - vKind.z);
      #include <fog_fragment>`);
  };
  const sheet = new THREE.Mesh(ground, earth);
  sheet.frustumCulled = false;
  scene.add(sheet);
  // Soft round pictures for the shadows and for the places to run through
  const picture = (w: number, h: number, draw: (x: number, y: number) => number) => {
    const d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([255, 255, 255, 255 * Math.max(0, Math.min(1, draw((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1)))], (y * w + x) * 4);
    const t = new THREE.DataTexture(d, w, h);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const spot = picture(64, 64, (x, y) => (1 - Math.hypot(x, y)) * 1.5), stone = picture(64, 128, (x, y) => { const qx = Math.max(0, Math.abs(x) - 0.45), qy = Math.max(0, Math.abs(y) - 0.76); return (0.42 - Math.hypot(qx, qy * 2.1)) * 7; }), leaf = picture(64, 64, (x, y) => (0.92 - Math.hypot(x, y)) * 9);
  const flat = (w: number, d: number, map: THREE.Texture, c: string, opacity: number) => { const m = new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity, depthWrite: false }); return [floor(w, d), m] as const; };

  type Pool = THREE.InstancedMesh & { used: number };
  const pools: Pool[] = [];
  const pool = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const p = Object.assign(new THREE.InstancedMesh(g, m, n), { used: 0 });
    p.frustumCulled = false;
    scene.add(p);
    pools.push(p);
    return p;
  };
  const plain = (c: string, more = {}) => new THREE.MeshBasicMaterial({ color: c, ...more });
  const trees = TREES.map((g, i) => pool(g, i > 4 ? wild : i > 2 ? glowing : lit, 330)), caps = MUSHROOMS.map((g, i) => pool(g, i > 2 ? warm : lit, 70)), crystals = pool(HIMMELI_SHAPE, bright, 200), rush = pool(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 170);
  const cloud = cloudPicture(), puffs = pool(cloudShape(cloud.image.data as Uint8Array, cloud.image.width, cloud.image.height), new THREE.MeshBasicMaterial({ map: cloud, color: '#eadfe8', transparent: true, depthWrite: false }), 260);
  puffs.renderOrder = 3;
  // Close by, a picture is not fine enough: small billows are worked into it where it is drawn.
  puffs.material.onBeforeCompile = s => {
    s.uniforms.uRound = ROUND;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vPuff;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vPuff = uv * vec2(1.0, 0.62) * 7.0 + float(gl_InstanceID) * 3.7;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vPuff;
      ${roundNoise('billow')}
      void main() {`).replace('#include <map_fragment>', `vec2 curl = vec2(billow(vPuff), billow(vPuff + 19.0)) - 0.5, small = vec2(billow(vPuff * 2.7 + 5.0), billow(vPuff * 2.7 + 31.0)) - 0.5;
      vec4 puff = texture2D(map, vMapUv + curl * 0.05 + small * 0.022);
      puff.rgb *= 1.0 + (curl.y + small.y * 0.7) * 0.12;
      diffuseColor *= puff;`);
  };
  const planks = pool(PLANK, lit, 160), posts = pool(POSTS, lit, 40), beds = pool(REEDBED, lit, 40);
  const heather = pool(HEATHER, lit, 110), reeds = pool(REEDS, lit, 110), flames = pool(FLAME, bright, 24), birds = pool(BIRD, bright, 12);
  const lay = (n: number, order: number, [g, m]: readonly [THREE.BufferGeometry, THREE.Material]) => { const p = pool(g, m, n); p.renderOrder = order; return p; };
  const shade = flat(3.6, 1.5, spot, '#2a1a10', 0.4), shadows = lay(300, 1, [shade[0].translate(0.95, 0, 0.1), shade[1]]);
  // The way through: soft patches of earth, lily pads, moss that glows. Golden when it is the next one.
  const paths = [flat(WIDE * 0.98, 3.3, stone, '#dcbc80', 0.85), flat(1.6, 1.6, leaf, '#69a873', 1), flat(WIDE * 0.98, 3.3, stone, '#3fa090', 0.55), flat(WIDE * 0.98, 3.3, stone, '#4a90b8', 0.55), flat(WIDE * 0.98, 3.3, stone, '#c878a8', 0.55)].map((f, i) => [lay(40, 2, f), lay(20, 2, i === 1 ? flat(1.7, 1.7, leaf, '#ffc04a', 1) : flat(WIDE * 0.98, 3.3, stone, i === 4 ? '#ffcf7a' : '#ffbe45', i === 4 ? 0.75 : 0.92))]);
  const bits = pool(new THREE.IcosahedronGeometry(0.09, 0), plain('#ffd27a'), 120), petals = pool(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 1100), sparks = pool(new THREE.IcosahedronGeometry(0.07, 0), plain('#8dffd2'), 160);
  const leaves = pool(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshLambertMaterial({ color: '#ffbe3d', side: THREE.DoubleSide, emissive: '#7a4a08' }), 60), lights = pool(new THREE.IcosahedronGeometry(0.045, 0), plain('#a8ffe4'), 120);
  const tufts = pool(GRASS, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 420);
  const dummy = new THREE.Object3D(), hueNow = new THREE.Color(), mixed = new THREE.Color();
  const put = (p: Pool, x: number, y: number, z: number, wide = 1, tall = wide, turn = 0, tilt = 0, roll = 0) => {
    if (p.used >= p.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, turn, roll);
    dummy.scale.set(wide, tall, wide);
    dummy.updateMatrix();
    p.setMatrixAt(p.used++, dummy.matrix);
  };
  const cottage = makeHouse(), house = cottage.group, girl = makeGirl(), player = girl.group, spirit = makeFox(), fox = spirit.group, veilOf = makeRibbon(120, 0.4, 2.6), above = makeSkyFoxes();
  scene.add(house, fox, veilOf.mesh, above.group);
  fox.scale.setScalar(1.9);

  player.scale.setScalar(0.98);
  scene.add(player);
  const opening = makeOpening({ scene, camera, girl, cottage });
  const strings = makeStrings(HIT), scenes = [makeLake(), makeWood(), makeBirth()];
  scene.add(strings.group, ...scenes.map(s => s.group));
  // A note: a disc of light, always seen, whatever stands in front of it. Two at once are tied together.
  const onTop = (map: THREE.Texture, opacity: number) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, depthTest: false, fog: false });
  const dark = lay(130, 3.8, [floor(2.1, 2.1), new THREE.MeshBasicMaterial({ map: spot, color: '#120b1c', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false })]), stems = lay(200, 3.95, [noteShape(false), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#fff1d8', transparent: true, depthWrite: false, depthTest: false, fog: false })]), discs = lay(200, 4, [noteShape(true), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, fog: false })]), ties = lay(40, 3.9, [floor(1, 0.2), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.8, depthWrite: false, depthTest: false, fog: false })]);
  const gates = new Map<number, number>(), apart = new Map<number, number>(), bends = new Map<number, number>();
  let cometAt = 0;
  const circle = (inner: number, c: string) => new THREE.Mesh(new THREE.RingGeometry(inner, 0.76, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false }));
  const waves = Array.from({ length: 6 }, () => Object.assign(circle(0.68, '#ffe2a0'), { t: 1 }));
  scene.add(...waves);

  const DROPS = 260, drops = new Float32Array(DROPS * 6), seeds = Array.from({ length: DROPS }, () => [Math.random(), Math.random(), Math.random()]);
  const rainShape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rainShape, new THREE.LineBasicMaterial({ color: '#f0f4ff', transparent: true, opacity: 0.4, fog: false }));
  rain.frustumCulled = false;
  scene.add(rain);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2, resolveDepthBuffer: false }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.1, 0.5, 0.6);
  const world = new RenderPass(scene, camera), last = new OutputPass(), draw = world.render.bind(world);
  world.render = (...a) => { paintSky(renderer, camera); draw(...a); };
  composer.addPass(world);
  composer.addPass(bloom);
  composer.addPass(last);
  // The glow is added while the picture goes to the screen. As it comes, it would be painted over the whole smooth picture once more, which costs more than the glow itself.
  const quad = (bloom as unknown as { _fsQuad: { material: THREE.Material; render(r: THREE.WebGLRenderer): void } })._fsQuad, stroke = quad.render.bind(quad), glows = { value: 0 };
  quad.render = r => { if (quad.material !== bloom.blendMaterial) stroke(r); };
  Object.assign(last.material.uniforms, { uGlow: { value: bloom.renderTargetsHorizontal[0].texture }, uGlows: glows });
  last.material.fragmentShader = last.material.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, uGlow; uniform float uGlows;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv ); if (uGlows > 0.5) gl_FragColor.rgb += texture2D( uGlow, vUv ).rgb;');
  const blur = bloom.setSize.bind(bloom);
  bloom.setSize = (w: number, h: number) => blur(w / 3.6, h / 3.6); // the glow is soft anyway
  let fine = 1, held = false, slowFrames = 0, frames = 0, steps = 0, before = false, late = 0, usual = 0, eased = false;
  /** Too many slow frames: draw a little less sharp. Never back and forth. */
  function watch(dt: number) {
    if (held || document.hidden || dt > 0.09 || ++steps < 150) return; // the first steps of a run are never quite even, and say nothing about the computer
    frames++;
    if (dt > 0.0205) { slowFrames++; late++; }
    if (frames < 90) return;
    // One hitch is no reason to draw less sharp for the rest of the run: it has to be slow twice in a row, or very slow.
    const slow = slowFrames > (fine > 0.9 ? 2 : fine > 0.82 ? 4 : fine > 0.7 ? 11 : 30);
    if (fine > 0.52 && (slowFrames > 30 || (slow && before))) { fine *= slowFrames > 30 ? 0.84 : 0.95; resize(); before = false; } // in small steps, which nobody sees
    else before = slow;
    frames = slowFrames = 0;
  }
  /** The open sky is the most work of all. A computer that was already near its limit is not left to stumble there: it draws a little
   *  less sharp from the black bar on, where nobody sees the change, and on the cloud nearly all of it comes back. */
  function ahead(at: number) {
    if (held) return;
    if (at < SKY) { if (usual > fine) { fine = usual; resize(); } usual = 0; eased = false; return; } // the next run
    if (at < BURST && !usual) { usual = fine; if (late > steps * 0.003 && fine > 0.84) { fine = 0.84; resize(); } }
    if (at > STARTS[CLOUD] + 2 && !eased && usual > fine) { eased = true; fine = Math.max(fine, usual * 0.92); frames = slowFrames = 0; before = false; resize(); }
  }
  function resize() {
    // At most about 1.8 million pixels, and fewer when the computer needs it.
    const sharp = Math.min(1.5, devicePixelRatio, Math.sqrt(1.8e6 / (innerWidth * innerHeight))) * fine;
    renderer.setPixelRatio(sharp);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(sharp);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 72 : 56;
    camera.updateProjectionMatrix();
  }
  if (import.meta.env.DEV) Object.assign(window, { gpu: { renderer, composer, bloom, scene, camera, hold: (f: number) => { fine = f; held = true; resize(); } } });
  addEventListener('resize', resize);
  resize();
  /** The later places are made ready while the first page is shown, or the sky would stutter when it opens. Piece by piece, so that nothing
   *  stands still. The picture fades in when its own part is done, and the story waits until all of it is. */
  let drawn = false;
  async function prepare() {
    const small = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 2, resolveDepthBuffer: false });
    renderer.setRenderTarget(small);
    const done = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await done;
    drawn = true;
    document.body.classList.add('drawn');
    for (const part of [...scene.children]) {
      await new Promise(r => setTimeout(r, 20));
      const all = scene.children.map(o => [o, o.visible] as const), hidden: THREE.Object3D[] = [];
      for (const o of scene.children) if (!(o as THREE.Light).isLight) o.visible = o === part;
      part.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
      renderer.setRenderTarget(small);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      if (part === dome) readySky(renderer, scene, camera, small);
      for (const o of hidden) o.visible = false;
      for (const [o, v] of all) o.visible = v;
    }
    small.dispose();
  }
  const prepared = new Promise<void>(r => setTimeout(() => void prepare().catch(() => { drawn = true; document.body.classList.add('drawn'); }).then(r), 30));
  const spread = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const ease = (from: number, to: number, dt: number, speed = 2) => from + (to - from) * Math.min(1, dt * speed);
  type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number };

  let gap = WIDE, holds = 0, struck = 0, picked: { x: number; lane: number; t: number }[] = [], herZ = HER, mist = 0, was = 0, wet = 0, wide = 0, shake = 0, lift = 0, gaze = LOOK[0].up, tallness = LOOK[0].tall, her = MID, lean = 0, slope = 0.035, night = 0, foxIn = 0, burst: Bit[] = [], trail: Bit[] = [], wave = 0, flower: (Bit & { hue: number })[] = [], comets: { x: number; y: number; z: number; tx: number; ty: number; tz: number; t: number; hue: number }[] = [], flared = -1, flare = 9, burstAge = 99, power = 0, kick = 0, far = 0;
  const bloomAt = (x: number, y: number, z: number, many: number, wide: number, hue: number) => {
    for (let k = 0; k < many; k++) { const a = k * 2.39996, v = wide * Math.sqrt((k + 1) / many) * (1 + 0.22 * Math.cos(a * 8)); const out = wide * 0.16; flower.push({ x: x + Math.cos(a) * out * Math.sqrt((k + 1) / many), y: y + Math.sin(a) * out * Math.sqrt((k + 1) / many), z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85, vz: 5, t: 0, hue: hue < 0 ? k % SPECTRUM.length : (hue + (k * 2 > many ? 1 : 0)) % SPECTRUM.length }); }
  };

  return {
    /** How hard it rains, for the sound of it. */
    rain: () => wet,
    stumble() { shake = 0.5; },
    label: strings.label,
    opening, prepared,
    /** How high on the screen the rings lie, 0 to 1. */
    ringY: () => (1 - dummy.position.set(0, 0.07, HIT).project(camera).y) / 2,
    missed: (lane: number) => strings.miss(lane),
    /** Where on the screen, from left to right, a string is plucked. For fingers. */
    ringX: (k: number) => (dummy.position.set((k - MID) * gap, 0.07, HIT).project(camera).x + 1) / 2 * innerWidth,
    /** A string was plucked. */
    pluck(run: Run, p: Pluck) {
      strings.pluck(p.lane, ['stray', 'good', 'perfect', 'bad'].indexOf(p.timing));
      if (!p.note) return;
      const x = (p.lane - MID) * gap, bar = p.note.bar;
      if (picked.length < 24) picked.push({ x, lane: p.lane, t: 0 });
      scenes.forEach((s, k) => { if (k < 2 || p.note!.place === HIMMELI) s.played?.(p.lane, x); }); // the last one is the open sky
      struck = 1;
      if (p.note.place === HIMMELI) { if (performance.now() - cometAt > 330) { cometAt = performance.now(); this.comet(bar); } return; }
      girl.bump();
      if (p.whole && p.note.lanes.length > 1) Object.assign(waves[wave++ % waves.length], { t: 0 }).position.set(x, 0.05, HIT);
      for (let k = 0; k < (p.timing === 'perfect' ? 12 : p.timing === 'good' ? 4 : 0); k++) { const a = Math.random() * 6.3, v = 0.8 + Math.random() * 1.6; burst.push({ x, y: 0.6, z: HIT, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 2, vz: Math.sin(a) * v, t: 0 }); }
    },
    /** Under the open sky they fly up and bloom there. */
    comet(bar: number) {
      const s = far % 2 ? 1 : -1;
      comets.push({ x: s * (EDGE + 0.6), y: 1, z: HIT, tx: s * (10 + Math.random() * 26), ty: 14 + Math.random() * 16, tz: -48, t: 0, hue: far++ + bar });
    },
    draw(run: Run, seconds: number, dt: number, moving: boolean, soft: boolean) {
      if (moving) { watch(dt); ahead(run.at); }
      if (run.at < run.start) { gates.clear(); apart.clear(); }
      for (const p of pools) p.used = 0;
      strings.use(run.level); gap = WIDTHS[run.level];
      const bar = Math.floor(run.at), part = run.at - bar, place = placeAt(run.at), flow = blend(run.at), A = LOOK[flow.from], B = LOOK[flow.to], dusk = Math.max(0, Math.min(1, (run.at - (SKY - 0.35)) / 0.35)), cloudy = Math.max(0, Math.min(1, (run.at - FADES + 1) / 3)), both = (f: (l: typeof A) => number) => f(A) + (f(B) - f(A)) * flow.t, zOf = (row: number) => -(row + CROSS - run.at) * LONG;
      const boom = run.over ? 0 : Math.exp(-part * 5);

      const turn = (row: number) => {
        if (!BENDS) return 0;
        let x = 0;
        for (const [g, b] of bends) { const far = Math.max(0, Math.min(1, (row - g - 0.7) / 3.2)); x += b * far * far * (3 - 2 * far); }
        return x;
      };
      for (let e = 0; e < EDGES; e++) {
        const row = bar - 2 + e / 2, w = run.at < SKY && row >= SKY ? blend(SKY - 1) : blend(row), a = LOOK[w.from], b = LOOK[w.to], is = (p: number) => (w.from === p ? 1 - w.t : 0) + (w.to === p ? w.t : 0), z = -(row + CROSS - run.at) * LONG;
        mixed.copy(a.floor).lerp(b.floor, w.from === CLOUD ? Math.min(1, w.t * 1.6) : w.t);
        for (const s of [0, 1]) { const n = e * 2 + s; ground.attributes.position.setXYZ(n, s ? -130 : 130, 0, z); tint.setXYZ(n, mixed.r, mixed.g, mixed.b); kind.setXYZ(n, is(LAKE), is(HIMMELI), is(CLOUD) * cloudy); road.setX(n, turn(row + CROSS - HEDGE)); }
      }
      earth.depthWrite = cloudy === 0; // over the clouds there is no floor
      ground.attributes.position.needsUpdate = road.needsUpdate = tint.needsUpdate = kind.needsUpdate = true;
      (shadows.material as THREE.MeshBasicMaterial).opacity = Math.min(0.42, sun.intensity * 0.15);

      // Tapio's forest sleeps in the rain, and its light comes up slowly, from near to far.
      const awake = (row: number) => { const t = Math.max(0, Math.min(1, (run.at - WAKES - Math.max(0, row - run.at) * 0.09) / 1.2)); return dozing.copy(ASLEEP).lerp(PLAIN, t * t * (3 - 2 * t)); };
      (lights.material as THREE.MeshBasicMaterial).color.lerp(place === TAPIO ? WARM : COOL, Math.min(1, dt));
      for (let i = bar - 2; i <= bar + FAR; i++) {
        const aside = turn(i);
        const z = zOf(i), at = placeAt(i), near = Math.max(0, Math.min(1, (FAR - (i - run.at)) / 3.5)), full = near * near * (3 - 2 * near); // far away everything grows in slowly, never on a beat
        if (full < 0.01) continue;
        // Near a border the trees of both places stand among each other.
        const w = run.at < SKY && i >= SKY ? blend(SKY - 1) : blend(i), solid = w.from === CLOUD && w.to === HOME && w.t < 0.7 ? 0 : 1, shy = w.to === TAPIO || w.from === TAPIO ? Math.max(0, Math.min(1, (run.at - STARTS[TAPIO] + 6) / 4)) : 1, come = full * solid * (shy * shy * (3 - 2 * shy)), // the far shore stays empty until she is nearly there, or its trees seem to stand in the water
          here = (n: number) => (spread(i * 3.7 + n * 17.3) < w.t ? w.to : w.from), much = (p: number) => (w.from === p ? 1 - w.t : 0) + (w.to === p ? w.t : 0);
        for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
          const a = spread(i * 13 + k * 3 + s), b = spread(i * 7 + k * 11 + s * 5), own = here(k * 2 + s), room = own === FOX_PLACE ? 3.6 : 0;
          const x = aside + s * (EDGE + 1.5 + room + Math.floor(k / 2) * 2.5 + a), tz = z + (k % 2 - 0.5) * LONG * 0.5 + b * 2.4;
          const px = aside + s * (EDGE + 0.4 + b * 1.3), pz = tz + a * 2;
          if ((i >= HOME_ROW && k > 1 && k < 4 && i < HOME_ROW + 2)) continue;
          if (own !== LAKE && much(LAKE) > 0.25) continue; // nothing of the forest stands in the water
          if (own === LAKE) { // open water, with reeds here and there
            const n = spread(i * 5.3 + s * 2 + 9);
            if (k === 1 && i % PHRASE === 1) put(beds, aside + s * (EDGE + 3.4 + b * 2.5), 0, z, 1.2 * come, (1 + a * 0.25) * come, a * 6);
            if (k === 1 && n > 0.62 && i % PHRASE && i % PHRASE < 3) for (const g of [0, 1, 2]) put(reeds, aside + s * (EDGE + 2.6 + b * 7 + g * 0.45), 0, z + a * 5 + g * 0.3, 1.1 * come, (0.8 + spread(i + g) * 0.6) * come, g * 2);
            continue;
          }
          if (own === HIMMELI) continue; // the sky needs no trees
          if (own === CLOUD || come < 0.05) continue;
          const glows = own !== TAPIO || run.at > WAKES + Math.max(0, i - bar) * 0.09; // the old forest wakes up from near to far
          const big = (1.25 + a * 0.5) * come, kin = trees[TREE[own]];
          kin.setColorAt(kin.used, own === TAPIO ? awake(i) : PLAIN);
          put(kin, x, 0, tz, big, (1.4 + b * 0.6) * come, a * 6);
          put(shadows, x, 0.02, tz, big);
          if (k < 4) for (const g of [0, 1]) if (own !== HIMMELI) { tufts.setColorAt(tufts.used, LOOK[own].grass); put(tufts, px + s * (g * 1.7 + a), 0, pz - g * 2.1, (1.2 + b * 0.9) * come, (1.1 + a * 0.9) * come, a * 6); }
          if (own < 2 || own === HOME) put(heather, px, 0, pz, (1.1 + a * 0.5) * come, (1.1 + b * 0.5) * come, a * 6);
          if (own === TAPIO && glows && b > 0.7) put(flames, px, 0.25 + Math.sin(seconds * 1.1 + a * 9) * 0.1, pz, 1, 1 + Math.sin(seconds * 5 + a * 20) * 0.14);
        }
        // Further out they stand loosely, so it is a forest and not an avenue.
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
          const a = spread(i * 19 + k * 7 + s * 3), b = spread(i * 23 + k * 5 + s * 11), own = here(k * 3 + s + 20);
          if (own === LAKE || much(LAKE) > 0.25 || own === HIMMELI || own === CLOUD || come < 0.05 || (i >= HOME_ROW && b < 0.3)) continue;
          const kin = trees[TREE[own]], x = aside + s * (EDGE + 10.5 + (k + b) * 8.5), big = (1.35 + a * 0.9) * come;
          kin.setColorAt(kin.used, own === TAPIO ? awake(i) : PLAIN);
          put(kin, x, 0, z + (a - 0.5) * LONG, big, big * (1.05 + b * 0.2), b * 6);
          put(shadows, x, 0.02, z + (a - 0.5) * LONG, big);
        }
        // Over the lake lies a path of boards.
        // On the lake it is the path itself that moves: some boards drift off to both sides, and what is played brings them back.
        for (let k = 0; k < 8; k++) {
          const row = i + k / 8, pz = z - k * LONG / 8;
          if (watery(row) <= 0.25) continue;
          const g = Math.round(row - 0.47), off = Math.abs(row - g - 0.47) < 0.5 ? apart.get(g) ?? 0 : 0, a = spread(i * 8 + k), s = (i * 8 + k) % 2 ? 1 : -1, sway = off * Math.sin(seconds * 0.9 + k * 1.7);
          planks.setColorAt(planks.used, hueNow.copy(PLAIN).lerp(DIM, off * 0.6));
          put(planks, turn(row) + s * off * (8.4 + a * 2.2), -0.015 * off + sway * 0.01, pz + off * (a - 0.5) * 1.6, full, 1, (a - 0.5) * 0.02 + s * off * (0.5 + a * 0.7) + sway * 0.05, 0, sway * 0.012);
          if (k % 4 === 0) put(posts, turn(row), -1.1 * off, pz, full);
        }
        if (much(CLOUD) > 0.4 && i % 2) for (const s of [-1, 1]) { crystals.setColorAt(crystals.used, GLOW[i % GLOW.length]); put(crystals, s * (9 + spread(i) * 5), 5 + spread(i + 7) * 4 + Math.sin(seconds * 0.5 + i) * 0.3, z, 1.2 * full, 1.2 * full, seconds * 0.2 + i); }
      }
      // What is played, from far to near. The strings rise a little into the distance, so there is more time to read them.
      slope = ease(slope, place === HIMMELI ? 0.12 : 0.035, dt, 0.9);
      const high = (z: number) => 0.12 + Math.max(0, HIT - z) * slope;
      for (let k = run.notes.length - 1; k >= 0; k--) {
        const n = run.notes[k];
        if (n.t > run.at + AHEAD) continue;
        if (n.t < run.at - 0.5) break;
        const z = HIT - (n.t - run.at) * LONG * FAST, late = n.t < run.at, came = Math.min(1, (run.at + AHEAD - n.t) * 1.6);
        if ((n.bar >= SKY && run.at < BURST - 0.4) || n.done || (n.closed && !late)) continue;
        // When the forest moves, it takes some of the mushrooms along: far away they stand on the string beside, and glide over long before they are due.
        const far1 = Math.max(0, Math.min(1, (n.t - run.at - 1.75) / 0.8)), side = run.level < IMPOSSIBLE && (n.place <= FOX_PLACE || n.place === CLOUD) && n.lanes.length === 1 && n.bar % PHRASE > 1 && far1 > 0 ? (spread(n.bar * 3.1) > 0.5 ? 1 : -1) : 0, reach = REACH[run.level], drift = side && Math.abs(n.lanes[0] - MID + side) <= reach ? side * far1 * far1 * (3 - 2 * far1) : 0;
        const size = strings.size() * came * (late ? Math.max(0, 1 - (z - HIT) / 3) : 1);
        if (size < 0.03) continue;
        if (n.lanes.length > 1 && !late) { const a = n.lanes[0], b = n.lanes.at(-1)!; dummy.position.set(((a + b) / 2 - MID) * gap, high(z), z); dummy.rotation.set(0, 0, 0); dummy.scale.set((b - a) * gap - 1, 1, came); dummy.updateMatrix(); if (ties.used < 40) ties.setMatrixAt(ties.used++, dummy.matrix); }
        n.lanes.forEach((lane, j) => {
          if (n.hit[j]) return;
          discs.setColorAt(discs.used, late ? mixed.set('#6a6070') : TONES[lane]);
          put(dark, (lane - MID + drift) * gap, high(z) - 0.03, z, size);
          put(stems, (lane - MID + drift) * gap, high(z), z, size);
          put(discs, (lane - MID + drift) * gap, high(z), z, size);
        });
      }
      // What was played hops into her basket.
      picked = picked.filter(m => {
        m.t += dt * 2.8;
        if (m.t >= 1) return false;
        const t = m.t, x = m.x + (player.position.x + 0.42 - m.x) * t, z = HIT + (herZ + 0.1 - HIT) * t, y = 0.1 + Math.sin(t * Math.PI) * 1.5 + t * 0.55, size = (1 - Math.min(0.72, t * 1.5)) * strings.size(); // small at once, or it looks like one that is still to be played
        discs.setColorAt(discs.used, TONES[m.lane]);
        put(stems, x, y, z, size, size, 0, 0, t * 0.9);
        put(discs, x, y, z, size, size, 0, 0, t * 0.9);
        return true;
      });
      if (discs.instanceColor) discs.instanceColor.needsUpdate = true;
      strings.slope(slope, run.at, LONG * FAST);
      strings.bed(ease(strings.dark(), place === HIMMELI ? 0.9 : place === CLOUD ? 0.16 : place > LAKE && place < HIMMELI ? 0.3 : 0.2, dt, 1.5), mist = ease(mist, place === CLOUD ? 1 : 0, dt, 1.2));
      // The gates: every fourth bar tall trees glide in from both sides and close the way. What is played opens it like a curtain.
      bends.clear();
      for (let g = Math.max(run.start, bar - 1); g <= bar + COMES; g++) {
        const here0 = placeAt(g), at = watery(g + HEDGE) > 0.25 ? LAKE : here0, z = HIT - (g + HEDGE - run.at) * LONG;
        if (!isGate(g) || g >= HOME_ROW || z > 7) continue; // the last one stands before the house
        const up = Math.max(0, Math.min(1, (run.at - (g - COMES)) / 2.4)), slid = up * up * (3 - 2 * up), grown = Math.min(1, up * 2.5), goal = openness(run, g - PHRASE + 1, g), open = ease(gates.get(g) ?? 0, goal, dt, 5), opened = Math.max(0, (open - 0.2) / 0.8) ** 1.4, past = Math.max(0, Math.min(1, (HIT - 3 - z) / 5)), ajar = 1 - past * past * (3 - 2 * past), wideOpen = Math.max(opened, 1 - slid, ajar); // even a closed gate lets her through, before it can hide the keys
        if (goal >= WON && (gates.get(g) ?? 0) < WON * 0.9 && open >= WON * 0.9 && z < 0) for (let k = 0; k < 34; k++) { const s = k % 2 ? 1 : -1; burst.push({ x: s * (1 + Math.random() * EDGE), y: 0.5 + Math.random() * 4, z: z + 0.6, vx: s * (0.5 + Math.random() * 2), vy: 1 + Math.random() * 2.4, vz: 3, t: -0.25 * Math.random() }); } // it is won
        gates.set(g, open);
        if (at === LAKE) { const c = 1 - wideOpen; apart.set(g, c * c * (3 - 2 * c)); continue; }
        const birch = at === 0 || at === HOME, thick = birch ? 10 : 6; // birches are slim, so more of them stand together
        for (let k = 0; k < thick; k++) {
          if (k === 0) bends.set(g, (Math.floor(g / PHRASE) % 2 ? 1 : -1) * 15 * slid * (1 - opened) * past);
          const s = k % 2 ? 1 : -1, n = Math.floor(k / 2), shut = 0.85 + n * (thick > 6 ? 5 / (thick / 2) : 1.65), x = turn(g) + s * (shut + (EDGE + 1.7 + n * (thick > 6 ? 0.9 : 1.3) - shut) * wideOpen), v = (1.6 + spread(g * 5 + k) * 0.2) * grown, tall = v * (2.1 - n * 0.2); // taller than the trees beside the path, so that it reads as a wall
          const kin = trees[TREE[at]];
          if (v > 0.06) { kin.setColorAt(kin.used, (at === TAPIO ? hueNow.copy(awake(g)) : hueNow.copy(PLAIN)).multiply(mixed.copy(birch ? DIM : SHUT).lerp(OPEN, opened))); put(kin, x, 0, z - n * 0.25, v, tall, k + g); put(shadows, x, 0.02, z - n * 0.25, v * 0.9); }
        }
      }
      // A sea of clouds, drawn from far to near so they melt into each other: low ones under her feet, and great towers left and right.
      if (cloudy > 0) for (let i = bar + FAR; i >= bar - 1; i--) {
        const w = blend(i), much = ((w.from === CLOUD ? Math.max(0, 1 - w.t * 1.45) : 0) + (w.to === CLOUD ? w.t : 0)) * cloudy;
        if (much < 0.05) continue;
        const cloud = (x: number, y: number, z: number, size: number, n: number) => { const s = size * (0.55 + 0.45 * much); put(puffs, x + Math.sin(seconds * 0.12 + n) * 0.4, y - (1 - much) * 3, z, spread(n) > 0.5 ? s : -s, s, 0, -0.12); };
        for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const n = i * 17 + k * 5 + s; cloud(s * (13 + k * 13 + spread(n) * 8), 0.6 + k * 1.6 + spread(n + 3) * 2.6, zOf(i) + spread(n + 7) * 5, 13 + k * 5 + spread(n + 9) * 8, n); }
        for (let k = -2; k <= 2; k++) for (const h of [0, 0.5]) { const n = i * 31 + k * 7 + h * 5; cloud((k + h) * 8 + (spread(n) - 0.5) * 5, -3.4 - (k === 0 ? 0.6 : 0) + spread(n + 5) * 0.8, zOf(i) - h * LONG + spread(n + 2) * 3, 15 + spread(n + 4) * 7, n); }
      }
      house.position.set(0, 0, zOf(HOME_ROW) - 9);
      house.visible = run.at > HOME_ROW - FAR;
      if (house.visible) cottage.draw(seconds);

      // Ambient life: falling leaves by day, small lights that breathe with the music at night.
      const drift = run.at * LONG;
      for (let k = 0; k < 40 && (place < LAKE || place === HOME); k++) {
        const a = spread(k), b = spread(k + 50), c = spread(k + 99), z = -(((a * 40 - drift) % 40) + 40) % 40 + 6;
        put(leaves, (b < 0.5 ? -1 : 1) * (EDGE + 0.6 + Math.abs(b - 0.5) * 16) + Math.sin(seconds * 0.8 + k) * 0.8, 5.5 - ((seconds * 0.7 + c * 5.5) % 5.5), z, 1, 1, seconds + k, seconds * 1.7 + k);
      }
      for (let k = 0; k < 110 && place > SPRUCE && place < HOME && (place !== TAPIO || run.at > WAKES); k++) {
        const a = spread(k), b = spread(k + 50), c = spread(k + 99), z = -(((a * 44 - drift) % 44) + 44) % 44 + 5, s = (0.7 + 0.6 * Math.sin(seconds * 1.2 + c * 20)) * (0.8 + boom * 0.5);
        put(lights, (b < 0.5 ? -1 : 1) * (EDGE + 1 + Math.abs(b - 0.5) * 20), 0.2 + c * c * 3.5 + Math.sin(seconds * 0.6 + k) * 0.25, z, Math.max(0.05, s));
      }
      // Cranes, on their way south over the lake
      const flight = (run.at - STARTS[LAKE] + 1) / 22;
      if (flight > 0 && flight < 1) for (let k = 0; k < 9; k++) {
        const arm = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
        put(birds, -34 + flight * 66 + arm * 1.7, 15 + Math.sin(seconds + k) * 0.25, -62 + Math.abs(arm) * 2.1, 1.25, 1.25 * Math.sin(seconds * 4 + k * 0.9), -0.9);
      }
      // The climax, bar by bar. On every great cymbal a flower of light opens over the path.
      flare = Math.min(9, flare + dt);
      burstAge = run.at < BURST ? 0 : place === HIMMELI ? burstAge + dt : 99;
      if (moving && bar !== flared && FLARES.includes(bar)) {
        flared = bar;
        flare = 0;
        if (bar === BURST) kick = 1;
        if (bar === LIFTS) kick = 0.7;
        if (bar === HEAVEN) kick = 1;
        bloomAt(0, 12, -36, soft ? 70 : bar === BURST || bar === HEAVEN ? 260 : bar === LIFTS ? 200 : 110, bar === LIFTS || bar === HEAVEN ? 27 : 20, -1);
      }
      // Every mushroom of the open sky flies up like a spark and blooms there.
      comets = comets.filter(c => {
        c.t += dt * 1.25;
        const t = Math.min(1, c.t), up = 1 - (1 - t) ** 2, x = c.x + (c.tx - c.x) * t, y = c.y + (c.ty - c.y) * up, z = c.z + (c.tz - c.z) * t;
        for (let k = 0; k < 7; k++) { const b = Math.max(0, t - k * 0.025), u = 1 - (1 - b) ** 2; petals.setColorAt(petals.used, SPECTRUM[c.hue % SPECTRUM.length]); put(petals, c.x + (c.tx - c.x) * b, c.y + (c.ty - c.y) * u, c.z + (c.tz - c.z) * b, (1.3 + t * 2.4) * (1 - k / 8)); }
        if (c.t >= 1) bloomAt(x, y, z, soft ? 16 : 42, 7.5, c.hue);
        return c.t < 1;
      });
      // Sparks of all colours rush past her, out of the middle of the sky.
      if (place === HIMMELI && run.at >= BURST) for (let k = 0; k < 160 * Math.min(1, power * (soft ? 0.4 : 0.8)); k++) {
        const a = spread(k) * 6.283, wide = 7 + spread(k + 31) * 24, z = -98 + (spread(k + 77) * 110 + seconds * (30 + spread(k + 5) * 18)) % 110, y = Math.sin(a) * wide + 4;
        if (y < 0.3) continue;
        rush.setColorAt(rush.used, SPECTRUM[k % SPECTRUM.length]);
        dummy.position.set(Math.cos(a) * wide, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1.2, 1.2, 1.5 + power * 2.6); dummy.updateMatrix(); rush.setMatrixAt(rush.used++, dummy.matrix);
      }
      if (rush.instanceColor) rush.instanceColor.needsUpdate = true;
      flower = flower.filter(f => {
        const slow = Math.exp(-dt * 0.9);
        f.t += dt / 3.4; f.vx *= slow; f.vy = f.vy * slow - dt * 0.7; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        if (f.t < 1 && f.y > 0) { petals.setColorAt(petals.used, SPECTRUM[f.hue]); const v = Math.hypot(f.vx, f.vy), s = (1.1 + spread(f.hue + f.vx) * 1.5) * Math.min(1, f.t * 9) * (1 - f.t * f.t); put(petals, f.x, f.y, f.z, s, s * (1 + v * 0.42), 0, 0, Math.atan2(-f.vx, f.vy)); } // streaks of light, long while they are fast
        return f.t < 1;
      });
      if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
      // Tulikettu, the fire fox, runs beside her and draws northern lights behind it. Now and then it leaps over the path to the other side.
      // In the last bars before the dark it jumps up into the sky and is gone. Then it is the sky.
      const hunt = run.at - STARTS[FOX_PLACE], leaving = Math.max(0, Math.min(1, (run.at - (SKY - 4)) / 3.2)), around = hunt > -1 && run.at < SKY;
      const gone = (run.at - was) * LONG;
      was = run.at;
      if (!around || Math.abs(gone) > 20) { foxIn = 0; veilOf.clear(); }
      fox.visible = around;
      if (around) {
        foxIn = ease(foxIn, 1, dt, 0.9);
        const LEAPS = Array.from({ length: 8 }, (_, k) => 1.86 + k * PHRASE), // so that he is highest just over each wall
           n = LEAPS.filter(l => hunt >= l).length, t = n ? Math.min(1, (hunt - LEAPS[n - 1]) / 1.7) : 1, from = n % 2 ? 1 : -1, s = t * t * (3 - 2 * t), up = Math.sin(t * Math.PI);
        const side = n ? from + (-from - from) * s : 1, hop = Math.abs(Math.sin(run.at * Math.PI * 2)) * 0.35 * (1 - up), high = leaving * leaving;
        const x = side * (EDGE + 1.7) * (1 - high), shutNow = 1 - (gates.get(STARTS[FOX_PLACE] + n * PHRASE - 1) ?? 1), y = hop + up * (4.4 + shutNow * 4) + high * 40, z = 7 - foxIn * 17 - up * 3 + Math.sin(seconds * 0.5) * 1.2 - high * 70;
        fox.position.set(x, y, z);
        fox.rotation.set((n && t < 1 ? Math.cos(t * Math.PI) * 0.45 : 0) + leaving * 0.55, n && t < 1 ? from * up * 0.75 : 0, 0);
        spirit.pose(run.at * Math.PI * 4, seconds, leaving * 0.8, 1);
        veilOf.scroll(gone);
        veilOf.fade(dt);
        veilOf.push(x, y + 0.9, z + 3, 0, 1, 0, 5 + high * 8);
        veilOf.set({ wild: leaving, strength: (soft ? 0.28 : 0.42) * foxIn, seconds });
        if (moving && trail.length < 120) trail.push({ x: x + (Math.random() - 0.5) * 0.5, y: y + 0.5 + Math.random(), z: z + 2.5, vx: (Math.random() - 0.5) * 0.9, vy: 0.8 + Math.random() * 1.6, vz: 5, t: 0 });
      } else veilOf.set({ wild: 0, strength: 0, seconds });
      above.draw(run.at, seconds, dt, soft);
      const fly = (all: Bit[], p: Pool, dtt: number, pull: number, size: number) => all.filter(b => {
        b.t += dtt; b.vy -= pull * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.t < 1) put(p, b.x, Math.max(0.1, b.y), b.z, size * (1 - b.t));
        return b.t < 1;
      });
      // On a long streak she leaves light behind her as well.
      if (moving && times(run) > 2 && place > SPRUCE && place < HOME && trail.length < 150) trail.push({ x: player.position.x + (Math.random() - 0.5) * 0.5, y: 0.3 + Math.random() * 0.8, z: 1.3 + herZ, vx: 0, vy: 0.4, vz: 4, t: 0.2 });
      trail = fly(trail, sparks, dt * 0.6, -0.6, 0.75);
      burst = fly(burst, bits, dt * 1.1, 1.5, 1.2);
      for (const w of waves) { w.t = Math.min(1, w.t + dt * 1.3); w.visible = w.t > 0 && w.t < 1; w.scale.setScalar(1 + w.t * 5); w.material.opacity = (1 - Math.max(0, w.t)) ** 2 * 0.4; w.material.color.set(place === HIMMELI ? '#ffb8e0' : place > LAKE && place < CLOUD ? '#8dffd2' : '#ffe2a0'); }
      if (crystals.instanceColor) crystals.instanceColor.needsUpdate = true;
      for (const t of trees) if (t.instanceColor) t.instanceColor.needsUpdate = true;
      if (planks.instanceColor) planks.instanceColor.needsUpdate = true;
      if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
      if (place !== CLOUD) put(shadows, player.position.x - 0.25, 0.022, herZ, 0.55 - lift * 0.15);
      // Only what is used goes to the graphics chip. Most pools are empty in most places, and some have room for a thousand.
      for (const p of pools) {
        p.count = p.used; p.visible = p.used > 0;
        for (const a of [p.instanceMatrix, p.instanceColor]) if (a) { a.clearUpdateRanges(); if (p.used) { a.addUpdateRange(0, p.used * a.itemSize); if (a === p.instanceMatrix) a.needsUpdate = true; } }
      }

      herZ = ease(herZ, place === HIMMELI ? 2.4 + lift * 0.45 : place === CLOUD ? 2.7 : HER, dt, run.at >= SKY && run.at < BURST ? 40 : 1.2); // always below the keys, wherever the camera looks
      const before = her;
      her = ease(her, run.at < run.start || run.over ? MID : MID + (run.lane - MID) * 0.8, dt, place === HIMMELI ? 3.5 : 6.5);
      lean = ease(lean, dt > 0 ? Math.max(-1, Math.min(1, (before - her) / dt * 0.2)) : 0, dt, 9);
      const x = (her - MID) * gap, step = moving ? Math.sin(run.at * Math.PI * 4) * (1 - lift * 0.8) : 0;
      lift = ease(lift, place === CLOUD || (place === HIMMELI && run.at >= HEAVEN) ? 1 : 0, dt, 1.6);

      player.position.set(x, Math.abs(step) * 0.09 + lift * (0.55 + Math.sin(seconds * 1.1) * 0.08), herZ);
      
      night = ease(night, place > LAKE && place < CLOUD ? 1 : place === CLOUD ? 0.35 : 0, dt, 1);
      girl.night(night);
      girl.light({ sky: sky.uTop.value, low: sky.uLow.value, lamp: sun.color, sun: sun.intensity, night, power, hue: hueNow.setHSL((seconds * 0.13) % 1, 0.85, 0.6) }, dt);
      girl.lining(isFree(run, run.at));
      girl.fill(Math.min(1, played(run) / 260));
      holds = ease(holds, moving && lift < 0.5 ? 1 : 0, dt, 2.5); struck = Math.max(0, struck - dt * 4.5);
      girl.pose({ step: moving ? run.at * Math.PI * 4 : 0, lift, lean: lean * 0.3 + shake * 0.25 * Math.sin(seconds * 30), seconds, moving });
      if (holds > 0.02) girl.kantele(holds, struck);
      strings.draw(seconds, dt, run.at >= HOME_ROW - 1 ? Math.max(0, HOME_ROW - run.at) : 1);
      const now: Now = { at: run.at, seconds, dt, boom, soft, moving, zOf: row => -(row - run.at) * LONG };
      for (const s of scenes) s.draw(now);

      // The evening goes on slowly, so no place ever begins with a jump.
      wet = ease(wet, place === TAPIO && run.at < WAKES - 2 ? 0.55 : 0, dt, 1.2); // soft rain while the old forest sleeps
      const black = run.at >= SKY && run.at < BURST, quick = black ? 40 : moving || run.over ? 1 : 8, slow = Math.min(1, dt * 2 * quick), dim = 1 - wet * 0.35;
      sky.uTop.value.lerp(mixed.copy(A.top).lerp(B.top, flow.t).multiplyScalar(dim), slow);
      sky.uLow.value.lerp(mixed.copy(A.low).lerp(B.low, flow.t).multiplyScalar(dim), slow);
      sky.uSun.value.lerp(mixed.copy(A.sun).lerp(B.sun, flow.t), slow);
      sky.uSunHigh.value = ease(sky.uSunHigh.value, both(l => l.high), dt, 0.5 * quick);
      sky.uStars.value = ease(sky.uStars.value, both(l => l.stars), dt, 0.6 * quick);
      sky.uAurora.value = ease(sky.uAurora.value, both(l => l.aurora) * (soft ? 0.65 : 1), dt, 0.6 * quick);
      sky.uOpen.value = ease(sky.uOpen.value, place === HIMMELI && run.at < FADES + 1 ? 1 : 0, dt, 0.9 * quick);
      const rise = Math.max(0, Math.min(1, (run.at - (run.at >= RISES ? RISES : HOLD) - 1.5) / 2.5));
      power = ease(power, place !== HIMMELI ? 0 : run.at < HOLD ? 1 : run.at < LIFTS ? 0.35 + rise * rise * 0.5 : run.at < RISES ? 1.4 : run.at < HEAVEN ? 0.5 + rise * rise * 0.6 : run.at < FADES ? 1.5 : 0.6, dt, (run.at >= LIFTS && run.at < LIFTS + 1) || (run.at >= HEAVEN && run.at < HEAVEN + 1) ? 9 : 2.2 * quick);
      sky.uPower.value = power * (soft ? 0.7 : 1);
      sky.uBurst.value = burstAge;
      flowing.value += dt * power;
      lake.uShock.value = burstAge < 5 ? burstAge : 99;
      sky.uFlare.value = soft ? 99 : flare;
      tallness = ease(tallness, both(l => l.tall), dt, 0.5 * quick);
      gaze = ease(gaze, place === HIMMELI && run.at >= BURST ? (run.at < HOLD ? 4.5 : run.at < LIFTS ? 3.4 : run.at < RISES ? 4.7 : run.at < HEAVEN ? 4.2 : run.at < FADES ? 5.2 : 3) : both(l => l.up), dt, (place === HIMMELI ? 1 : 0.5) * quick);
      sky.uTime.value = lake.uTime.value = seconds;
      sky.uBeat.value = boom;
      lake.uLights.value = sky.uAurora.value * (1 - sky.uOpen.value);
      lake.uAt.value = run.at;
      fog.color.copy(sky.uLow.value).multiplyScalar(0.92);
      hemi.intensity = ease(hemi.intensity, both(l => l.sky), dt, 0.8);
      sun.intensity = ease(sun.intensity, both(l => l.light) * dim, dt, 0.8);
      sun.color.lerp(mixed.copy(A.lamp).lerp(B.lamp, flow.t), slow);
      bloom.strength = ease(bloom.strength, both(l => l.glow) * (soft ? 0.4 : 1), dt, 0.8);
      bloom.enabled = bloom.strength > 0.01; glows.value = bloom.enabled ? 1 : 0; // by day nobody sees it, and it costs a third of the picture
      const falling = Math.floor(DROPS * wet);
      for (let d = 0; d < falling; d++) {
        const [a, b, c] = seeds[d], dy = 9 - ((seconds * 11 + c * 9) % 9), dz = 4 - b * 16;
        drops.set([(a - 0.5) * 16, dy, dz, (a - 0.5) * 16, dy + 0.32, dz], d * 6);
      }
      rainShape.setDrawRange(0, falling * 2);
      rainShape.attributes.position.needsUpdate = true;

      // The camera stands still from left to right, so the sun and the hills stay where they are. Speed only opens the view a little.
      const tall = camera.aspect < 1, fast = Math.max(0, Math.min(1, (bpm(Math.max(0, run.at)) - 88) / 44));
      shake = Math.max(0, shake - dt * 3);
      wide = ease(wide, fast, dt, 1.2);
      kick = Math.max(0, kick - dt * 0.9);
      camera.fov = (tall ? 70 : 54) + wide * 7 + (soft ? 0 : kick * kick * 16); // the explosion throws the view open
      camera.updateProjectionMatrix();
      camera.position.set(0, tallness + (tall ? 1.6 : 0), tall ? 11 : 9.4);
      camera.lookAt(0, gaze, -13);
      dome.position.copy(camera.position);
      opening.draw(seconds, dt);
      if (!black && drawn) composer.render(dt);
      return black ? 1 : run.at < SKY && moving ? dusk * dusk * (3 - 2 * dusk) : 0; // how dark it is
    },
  };
}
