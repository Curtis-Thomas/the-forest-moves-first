import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BETWEEN, CALM, CLOUD, CROSS, FOX as FOX_PLACE, HIMMELI, HOME, HOME_ROW, LAKE, LANES, SPRUCE, STARTS, TAPIO, WAKES, placeAt } from '../core/balance.ts';
import { glide, isFree, laneX, offset, times, type Run } from '../core/run.ts';
import { BIRD, FLAME, FOX, FOX_TAIL, HIMMELI_SHAPE, PUFF, GLADE, GLADE_READY, HEATHER, HOUSE, MUSHROOMS, PAD, PAD_READY, REEDS, TREES, WINDOWS } from './shapes.ts';
import { makeSky } from './sky.ts';

const LONG = 8.6, WIDE = 1.65, AHEAD = 4, FAR = 12, MID = (LANES - 1) / 2, EDGE = (LANES / 2) * WIDE;
const TREE = [0, 1, 2, 3, 4, 5, 0, 0], CAP = [0, 1, 2, 3, 4, 5, 6, 0], PATH = [0, 0, 1, 2, 2, 2, 0, 0]; // which shape belongs to which place
const GLOW = ['#ffd98a', '#ff9ad0', '#8df0e0', '#b69cff'].map(c => new THREE.Color(c));
const color = (c: string) => new THREE.Color(c);
// One evening: golden hour, sunset, the last light on the lake, night, northern lights, the open sky, a cloud.
// And at home it is the same golden evening as before. tall and up: where the camera is and how high it looks.
const DAY = { top: '#6fa3d8', low: '#ffd39a', sun: '#ffdf9a', high: 0.2, stars: 0, aurora: 0, open: 0, sky: 1.9, light: 2.9, lamp: '#ffd9a0', glow: 0.03, tall: 6.5, up: 2.1, ground: ['#a8a04a', '#9c9443'] };
const LOOK = [
  DAY,
  { ...DAY, top: '#5d6fb8', low: '#ffb27c', sun: '#ffb26a', high: 0.13, sky: 1.8, light: 2.4, lamp: '#ffc288', glow: 0.05, ground: ['#6f7d4a', '#657344'] },
  { ...DAY, top: '#3a3f86', low: '#ff9468', sun: '#ff9a55', high: 0.075, stars: 0.15, sky: 1.7, light: 2, lamp: '#ffa878', glow: 0.08, up: 2.5, ground: ['#5a4f86', '#5a4f86'] },
  { ...DAY, top: '#0a1a3c', low: '#2c6a80', sun: '#000000', high: -0.2, stars: 0.8, aurora: 0.1, sky: 1.5, light: 0.7, lamp: '#a8d8ff', glow: 0.24, ground: ['#123a3e', '#0f3338'] },
  { ...DAY, top: '#060d26', low: '#16435e', sun: '#000000', high: -0.2, stars: 1, aurora: 1, sky: 1.5, light: 0.7, lamp: '#a8ffe0', glow: 0.26, up: 2.9, ground: ['#0d2440', '#0b1f38'] },
  { ...DAY, top: '#120a3a', low: '#5a2a78', sun: '#000000', high: -0.2, stars: 0.8, aurora: 0.35, open: 1, sky: 1.6, light: 0.8, lamp: '#ffc8f0', glow: 0.3, tall: 5.7, up: 3.7, ground: ['#1c0f3e', '#1c0f3e'] },
  { ...DAY, top: '#5b78c8', low: '#ffc4d2', sun: '#ffe6c0', high: 0.1, stars: 0.35, aurora: 0.12, sky: 1.5, light: 1.5, lamp: '#ffcdb8', glow: 0.04, tall: 6.2, up: 3, ground: ['#f3cbdc', '#f3cbdc'] },
  DAY,
].map(l => ({ ...l, top: color(l.top), low: color(l.low), sun: color(l.sun), lamp: color(l.lamp) }));

export function makeView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.1, 300), { dome, u: sky } = makeSky();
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
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 20, bottom: -18, far: 50 });
  scene.add(hemi, sun, sun.target);

  const lit = new THREE.MeshLambertMaterial({ vertexColors: true }), bright = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const floor = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  // The lake: still water, with the low sun lying on it.
  const lake = { uAt: { value: 0 }, uTime: { value: 0 } }, water = new THREE.MeshLambertMaterial({ color: LOOK[LAKE].ground[0] });
  water.onBeforeCompile = s => {
    Object.assign(s.uniforms, lake);
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uAt; varying vec2 vSpot, vSeen;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>\n vec4 spot = instanceMatrix * vec4(transformed, 1.0); vSeen = spot.xz; vSpot = vec2(spot.x, spot.z - uAt * ${LONG.toFixed(1)});`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uTime; varying vec2 vSpot, vSeen;\nvoid main() {').replace('#include <fog_fragment>', `
      float wave = sin(vSpot.x * 1.9 + sin(vSpot.y * 1.1 + uTime * 0.6) * 1.7) * sin(vSpot.y * 5.2 - uTime * 0.9 + sin(vSpot.x * 0.7) * 1.2);
      float road = exp(-pow((vSeen.x - vSeen.y * 0.2) * 0.17, 2.0));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.63, 0.45), clamp(-vSeen.y / 60.0, 0.0, 0.55));
      gl_FragColor.rgb += vec3(1.0, 0.68, 0.42) * smoothstep(0.45, 1.0, wave) * (0.05 + 0.32 * road);
      #include <fog_fragment>`);
  };

  type Pool = THREE.InstancedMesh & { used: number };
  const pools: Pool[] = [];
  const pool = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow = true) => {
    const p = Object.assign(new THREE.InstancedMesh(g, m, n), { used: 0 });
    p.castShadow = shadow;
    p.receiveShadow = true;
    p.frustumCulled = false;
    scene.add(p);
    pools.push(p);
    return p;
  };
  const plain = (c: string, more = {}) => new THREE.MeshBasicMaterial({ color: c, ...more });
  const trees = TREES.map((g, i) => pool(g, i > 2 ? bright : lit, 170, i < 3)), caps = MUSHROOMS.map((g, i) => pool(g, i > 2 ? bright : lit, 20, i < 3)), crystals = pool(HIMMELI_SHAPE, bright, 200, false), puffs = pool(PUFF, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5c4660' }), 160, false);
  const heather = pool(HEATHER, lit, 110, false), reeds = pool(REEDS, lit, 110, false), flames = pool(FLAME, bright, 24, false), birds = pool(BIRD, bright, 12, false);
  const grounds = LOOK.map((l, i) => l.ground.map(c => pool(floor(260, LONG), i === LAKE ? water : new THREE.MeshLambertMaterial(i === HIMMELI ? { color: c, transparent: true, opacity: 0.8 } : { color: c }), 16, false)));
  const paths = [[pool(floor(WIDE * 0.84, 3.2), plain('#cfae72'), 40, false), pool(floor(WIDE * 0.84, 3.2), plain('#f2b13c'), 12, false)], [pool(PAD, lit, 50, false), pool(PAD_READY, bright, 12, false)], [pool(GLADE, bright, 40, false), pool(GLADE_READY, bright, 12, false)]];
  const arrow = pool(new THREE.ShapeGeometry(new THREE.Shape([[-0.75, -0.16], [0.1, -0.16], [0.1, -0.46], [0.8, 0], [0.1, 0.46], [0.1, 0.16], [-0.75, 0.16]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2), plain('#ffbe55'), 16, false);
  const bits = pool(new THREE.IcosahedronGeometry(0.09, 0), plain('#ffd27a'), 120, false), sparks = pool(new THREE.IcosahedronGeometry(0.07, 0), plain('#8dffd2'), 160, false);
  const leaves = pool(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshLambertMaterial({ color: '#ffbe3d', side: THREE.DoubleSide, emissive: '#7a4a08' }), 60, false), lights = pool(new THREE.IcosahedronGeometry(0.045, 0), plain('#a8ffe4'), 120, false);
  const dummy = new THREE.Object3D();
  const put = (p: Pool, x: number, y: number, z: number, wide = 1, tall = wide, turn = 0, tilt = 0, roll = 0) => {
    if (p.used >= p.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, turn, roll);
    dummy.scale.set(wide, tall, wide);
    dummy.updateMatrix();
    p.setMatrixAt(p.used++, dummy.matrix);
  };
  const house = new THREE.Group(), fox = new THREE.Group(), tail = new THREE.Mesh(FOX_TAIL, bright);
  house.add(new THREE.Mesh(HOUSE, lit), new THREE.Mesh(WINDOWS, bright));
  tail.position.set(0, 0.95, 0.55);
  const foxLegs = [[0.18, -0.45], [-0.18, -0.45], [0.18, 0.4], [-0.18, 0.4]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.12).translate(0, -0.3, 0), plain('#7a3a20')); l.position.set(x, 0.65, z); fox.add(l); return l; });
  fox.add(new THREE.Mesh(FOX, lit), tail);
  scene.add(house, fox);

  const cloth = (c: string) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0 });
  const M = { red: cloth('#b03224'), lining: cloth('#f2d9a0'), blue: cloth('#1f3a5f'), skin: cloth('#e6b892'), straw: cloth('#c9a35a') };
  const piece = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const p = new THREE.Mesh(g, m); p.position.set(x, y, z); p.castShadow = true; return p; };
  const player = new THREE.Group(), coat = piece(new THREE.CylinderGeometry(0.22, 0.36, 0.78, 12), M.red, 0, 0.78, 0);
  const legs = [-0.14, 0.14].map(x => { const l = piece(new THREE.BoxGeometry(0.16, 0.46, 0.18).translate(0, -0.23, 0), M.blue, x, 0.46, 0); player.add(l); return l; });
  // The small reflector on her coat: nobody in Finland walks in the dark without one.
  const reflector = piece(new THREE.CircleGeometry(0.075, 6), plain('#f4ffff'), -0.24, 0.62, 0.3);
  player.add(coat, reflector, piece(new THREE.SphereGeometry(0.25, 16, 12), M.skin, 0, 1.34, 0), piece(new THREE.SphereGeometry(0.28, 16, 10, 0, 7, 0, 1.5), M.blue, 0, 1.38, 0.02), piece(new THREE.CylinderGeometry(0.24, 0.17, 0.26, 10), M.straw, 0.42, 0.66, 0));
  scene.add(player);
  const circle = (inner: number, c: string) => new THREE.Mesh(new THREE.RingGeometry(inner, 0.76, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false }));
  const ring = circle(0.66, '#fff6e2'), waves = Array.from({ length: 6 }, () => Object.assign(circle(0.68, '#ffe2a0'), { t: 1 }));
  scene.add(ring, ...waves);

  const DROPS = 260, drops = new Float32Array(DROPS * 6), seeds = Array.from({ length: DROPS }, () => [Math.random(), Math.random(), Math.random()]);
  const rainShape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rainShape, new THREE.LineBasicMaterial({ color: '#f0f4ff', transparent: true, opacity: 0.4, fog: false }));
  rain.frustumCulled = false;
  scene.add(rain);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.1, 0.5, 0.6);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  function resize() {
    const sharp = Math.min(1.5, devicePixelRatio);
    renderer.setPixelRatio(sharp);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(sharp);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 72 : 56;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  const spread = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const ease = (from: number, to: number, dt: number, speed = 2) => from + (to - from) * Math.min(1, dt * speed);
  type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number };
  let wet = 0, shake = 0, lift = 0, gaze = LOOK[0].up, tallness = LOOK[0].tall, gold = 0, night = 0, foxIn = 0, flying: { kind: number; x: number; t: number }[] = [], burst: Bit[] = [], trail: Bit[] = [], wave = 0;

  return {
    /** How hard it rains, for the sound of it. */
    rain: () => wet,
    stumble() { shake = 1; },
    clap() { gold = 1; },
    /** A new place begins: three wide rings of light run out over the ground. */
    arrive() { for (let k = 0; k < 3; k++) Object.assign(waves[wave++ % waves.length], { t: -k * 0.25 }).position.set(0, 0.05, -1); },
    pick(run: Run, row: number) {
      const x = (laneX(run) - MID) * WIDE;
      flying.push({ kind: CAP[placeAt(row)], x, t: 0 });
      Object.assign(waves[wave++ % waves.length], { t: 0 }).position.set(x, 0.05, -0.2);
      for (let k = 0; k < 12; k++) { const a = Math.random() * 6.3, v = 0.8 + Math.random() * 1.6; burst.push({ x, y: 0.8, z: -0.3, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 2, vz: Math.sin(a) * v - 1.5, t: 0 }); }
    },
    draw(run: Run, seconds: number, dt: number, moving: boolean, soft: boolean) {
      for (const p of pools) p.used = 0;
      const bar = Math.floor(run.at), part = run.at - bar, place = placeAt(run.at + 1), look = LOOK[place], zOf = (row: number) => -(row + CROSS - run.at) * LONG;
      const boom = run.over ? 0 : Math.exp(-part * 5);

      for (let i = bar - 1; i <= bar + FAR; i++) {
        const z = zOf(i), at = placeAt(i);
        put(grounds[at][((i % 2) + 2) % 2], 0, 0, z);
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const a = spread(i * 13 + k * 3 + s), b = spread(i * 7 + k * 11 + s * 5), room = at === FOX_PLACE ? 3 : at === LAKE ? 1.2 : 0;
          const x = s * (EDGE + 1.5 + room + Math.floor(k / 2) * (at === LAKE ? 4 : 2.4) + a), tz = z + (k % 2 - 0.5) * LONG * 0.5 + b * 2;
          if ((i >= HOME_ROW && k > 1) || (at === LAKE && a > 0.6)) continue;
          if (at === CLOUD) { put(puffs, x * 1.05, -0.3 + b * 0.5, tz, 1.7 + a * 1.6, 1.3 + b, a * 6); if (k < 1) put(puffs, x * 2.4, -0.4, tz + 3, 4 + b * 3, 3 + a * 2, b * 6); continue; }
          const glows = at !== TAPIO || run.at > WAKES + Math.max(0, i - bar) * 0.09; // the old forest wakes up from near to far
          put(trees[glows ? TREE[at] : 1], x, 0, tz, 1.25 + a * 0.5, 1.4 + b * 0.6, a * 6);
          const px = s * (EDGE + 0.4 + b * 1.1), pz = tz + a * 2;
          if (at < 2 || at === HOME) put(heather, px, 0, pz, 1.1 + a * 0.5, 1.1 + b * 0.5, a * 6);
          if (at === LAKE && k < 2) put(reeds, px + s, 0, pz, 1.2, 0.9 + b * 0.5, a * 6);
          if (at === TAPIO && glows && b > 0.7) put(flames, px, 0.25 + Math.sin(seconds * 1.1 + a * 9) * 0.1, pz, 1, 1 + Math.sin(seconds * 5 + a * 20) * 0.14);
        }
        // Gates of straw crystals around the path. On every boom each one turns a step, every other the other way.
        if (at === HIMMELI) for (let k = 0; k < 12; k++) {
          const t = Math.min(1, part / 0.3), step = bar + t * t * (3 - 2 * t), angle = (k / 12) * Math.PI * 2 + (i % 2 ? 1 : -1) * step * Math.PI / 24, far = 10.5 + (i % 3) * 1.3;
          crystals.setColorAt(crystals.used, GLOW[(k + i) % GLOW.length]);
          put(crystals, Math.cos(angle) * far, Math.sin(angle) * far + 0.5, z, 1.15 + boom * 0.12, 1.15 + boom * 0.12, seconds * 0.25 + k, 0, angle - Math.PI / 2);
        }
        if (at === CLOUD && i % 2) for (const s of [-1, 1]) { crystals.setColorAt(crystals.used, GLOW[i % GLOW.length]); put(crystals, s * (9 + spread(i) * 5), 5 + spread(i + 7) * 4 + Math.sin(seconds * 0.5 + i) * 0.3, z, 1.2, 1.2, seconds * 0.2 + i); }
        if (i < 0 || i >= HOME_ROW || i > bar + AHEAD) continue;
        const behind = Math.max(0, Math.min(1, 1 - (z - 0.8) / 2.6)); // passed trees shrink away, so she is never hidden
        const row = run.rows(i), shift = glide(row, run.at), free = isFree(run, i), left = i - bar, settled = i === run.crossed && left <= 0, path = paths[PATH[at]], inside = i - STARTS[at], glows = at !== TAPIO || run.at > WAKES + Math.max(0, left) * 0.09;
        for (let lane = 0; lane < LANES; lane++) {
          // What leaves on one side comes back on the other, small at the edge.
          const x = ((lane + shift + 0.5) % LANES + LANES) % LANES - 0.5, edge = Math.min(1, Math.min(x + 0.5, LANES - 0.5 - x) * 2 + 0.05), wx = (x - MID) * WIDE;
          if (row.open[lane]) {
            if (inside >= CALM && at !== CLOUD && i < HOME_ROW - CALM) put(path[settled ? 1 : 0], wx, 0.03, z, edge);
            if (row.mushroom[lane] && !(row.taken && i < run.crossed)) put(caps[CAP[at]], wx, 0.04 + lift * 0.4, z, edge * 1.2, edge * 1.2 * (1 + boom * 0.14), seconds * 0.6);
          } else {
            const away = free ? Math.max(0, 1 - (run.at - run.mercy + 4) * 3) : 1; // the jacket: they step back
            const v = (0.95 + spread(i * 5 + lane) * 0.18) * edge * away * behind;
            if (v > 0.02) put(trees[glows ? TREE[at] : 1], wx, 0, z, v, v * (1 + boom * 0.05), lane);
          }
        }
        if (row.between >= 0 && !(row.betweenTaken && run.reached >= i)) {
          const bx = (row.between - MID) * WIDE, bz = -(i + BETWEEN - run.at) * LONG;
          if (at === LAKE) put(paths[1][0], bx, 0.02, bz, 0.7);
          put(caps[CAP[at]], bx, 0.04 + lift * 0.4, bz, 1.2, 1.2 * (1 + boom * 0.14), seconds * 0.6);
        }
        if (row.motion !== 'still' && left > 0 && !free) {
          const next = Math.sign(offset(row, left - 1) - offset(row, left));
          for (const s of [-1, 1]) put(arrow, s * (EDGE + 0.55), 0.07, z, 1 + boom * 0.12, 1, next > 0 ? 0 : Math.PI);
        }
      }
      house.position.set(0, 0, zOf(HOME_ROW) - 5.5);
      house.visible = run.at > HOME_ROW - FAR;

      // Ambient life: falling leaves by day, small lights that breathe with the music at night.
      const drift = run.at * LONG;
      for (let k = 0; k < 40 && (place < LAKE || place === HOME); k++) {
        const a = spread(k), b = spread(k + 50), c = spread(k + 99), z = -(((a * 40 - drift) % 40) + 40) % 40 + 6;
        put(leaves, (b - 0.5) * 22 + Math.sin(seconds * 0.8 + k) * 0.8, 5.5 - ((seconds * 0.7 + c * 5.5) % 5.5), z, 1, 1, seconds + k, seconds * 1.7 + k);
      }
      for (let k = 0; k < 110 && place > SPRUCE && place < HOME && (place !== TAPIO || run.at > WAKES); k++) {
        const a = spread(k), b = spread(k + 50), c = spread(k + 99), z = -(((a * 44 - drift) % 44) + 44) % 44 + 5, s = (0.7 + 0.6 * Math.sin(seconds * 1.2 + c * 20)) * (0.8 + boom * 0.5);
        put(lights, (b - 0.5) * 26, 0.2 + c * c * 3.5 + Math.sin(seconds * 0.6 + k) * 0.25, z, Math.max(0.05, s));
      }
      // Cranes, on their way south over the lake
      const flight = (run.at - STARTS[LAKE] + 1) / 22;
      if (flight > 0 && flight < 1) for (let k = 0; k < 9; k++) {
        const arm = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
        put(birds, -34 + flight * 66 + arm * 1.7, 15 + Math.sin(seconds + k) * 0.25, -62 + Math.abs(arm) * 2.1, 1.25, 1.25 * Math.sin(seconds * 4 + k * 0.9), -0.9);
      }
      // The fox runs beside her, a little ahead, and its tail throws the northern lights into the sky.
      foxIn = ease(foxIn, place >= FOX_PLACE && place < CLOUD ? 1 : 0, dt, 0.7);
      fox.visible = foxIn > 0.02;
      if (fox.visible) {
        const leap = run.at * Math.PI * 4, x = EDGE + 1.7, y = Math.abs(Math.sin(leap / 2)) * 0.45, z = 6 - foxIn * 15 + Math.sin(seconds * 0.5) * 1.2;
        fox.position.set(x, y, z);
        fox.rotation.set(Math.sin(leap) * 0.13, 0.05, 0);
        fox.scale.setScalar(1.25);
        tail.rotation.set(0.35 + Math.sin(leap) * 0.25, Math.sin(leap / 2) * 0.3, 0);
        foxLegs.forEach((l, k) => { l.rotation.x = Math.sin(leap + (k < 2 ? 0 : 2.4)) * 0.9; });
        if (moving && place < HOME && trail.length < 150) for (let k = 0; k < 2; k++) trail.push({ x: x + (Math.random() - 0.5) * 0.4, y: y + 1.6, z: z + 2, vx: (Math.random() - 0.5) * 0.9, vy: 1.6 + Math.random() * 2.2, vz: 3.5, t: 0 });
      }
      const fly = (all: Bit[], p: Pool, dtt: number, pull: number, size: number) => all.filter(b => {
        b.t += dtt; b.vy -= pull * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.t < 1) put(p, b.x, Math.max(0.1, b.y), b.z, size * (1 - b.t));
        return b.t < 1;
      });
      // On a long streak she leaves light behind her as well.
      if (moving && times(run) > 2 && place > SPRUCE && place < HOME && trail.length < 150) trail.push({ x: player.position.x + (Math.random() - 0.5) * 0.5, y: 0.3 + Math.random() * 0.8, z: 1.3, vx: 0, vy: 0.4, vz: 4, t: 0.2 });
      trail = fly(trail, sparks, dt * 0.45, -0.6, 1.5);
      burst = fly(burst, bits, dt * 1.1, 1.5, 1.2);
      flying = flying.filter(f => (f.t += dt * 2) < 1);
      for (const f of flying) put(caps[f.kind], f.x - f.t * f.t * 5, 0.8 + f.t * 4.4, -f.t * 1.5, 1.1 * (1 - f.t * 0.7), 1.1 * (1 - f.t * 0.7), f.t * 5);
      for (const w of waves) { w.t = Math.min(1, w.t + dt * 1.3); w.visible = w.t > 0 && w.t < 1; w.scale.setScalar(1 + w.t * 7); w.material.opacity = (1 - Math.max(0, w.t)) ** 2 * 0.7; w.material.color.set(place === HIMMELI ? '#ffb8e0' : place > LAKE && place < CLOUD ? '#8dffd2' : '#ffe2a0'); }
      if (crystals.instanceColor) crystals.instanceColor.needsUpdate = true;
      for (const p of pools) { p.count = p.used; p.instanceMatrix.needsUpdate = true; }

      const x = (laneX(run) - MID) * WIDE, step = moving ? Math.sin(run.at * Math.PI * 4) * (1 - lift * 0.8) : 0;
      lift = ease(lift, place === CLOUD ? 1 : 0, dt, 1.2); // on the cloud she floats
      player.position.set(x, Math.abs(step) * 0.09 + lift * (0.55 + Math.sin(seconds * 1.1) * 0.08), 0);
      player.rotation.set((moving ? -0.1 : 0) + shake * 0.4, 0, (laneX(run) - run.lane) * 0.3);
      legs[0].rotation.x = step * 0.9;
      legs[1].rotation.x = -step * 0.9;
      coat.material = isFree(run, run.crossed) ? M.lining : M.red;
      night = ease(night, place > LAKE && place < CLOUD ? 1 : 0, dt, 1);
      for (const m of Object.values(M)) m.emissiveIntensity = night * 0.38;
      // The ring closes around her and touches on the clap: now move.
      gold = Math.max(0, gold - dt * 2.5);
      ring.visible = moving && place !== CLOUD;
      ring.position.set(x, 0.07, 0);
      ring.scale.setScalar(part < 0.5 ? 1.9 - part * 1.8 : 1 + (part - 0.5) * 0.2);
      ring.material.opacity = (part < 0.5 ? 0.25 + part : Math.max(0, 1 - (part - 0.5) * 3)) * 0.8;
      ring.material.color.set(gold > 0 ? '#ffd36b' : '#fff6e2');

      // The evening goes on slowly, so no place ever begins with a jump.
      wet = ease(wet, place === TAPIO && run.at < WAKES - 2 ? 0.55 : 0, dt, 1.2); // soft rain while the old forest sleeps
      const quick = moving || run.over ? 1 : 8, slow = Math.min(1, dt * 0.8 * quick), dim = 1 - wet * 0.35;
      sky.uTop.value.lerp(look.top.clone().multiplyScalar(dim), slow);
      sky.uLow.value.lerp(look.low.clone().multiplyScalar(dim), slow);
      sky.uSun.value.lerp(look.sun, slow);
      sky.uSunHigh.value = ease(sky.uSunHigh.value, look.high, dt, 0.5 * quick);
      sky.uStars.value = ease(sky.uStars.value, look.stars, dt, 0.6 * quick);
      sky.uAurora.value = ease(sky.uAurora.value, look.aurora * (soft ? 0.65 : 1), dt, 0.6 * quick);
      sky.uOpen.value = ease(sky.uOpen.value, look.open * (soft ? 0.55 : 1), dt, 0.45 * quick);
      tallness = ease(tallness, look.tall, dt, 0.5);
      gaze = ease(gaze, look.up, dt, 0.5);
      sky.uTime.value = lake.uTime.value = seconds;
      sky.uBeat.value = boom;
      lake.uAt.value = run.at;
      fog.color.copy(sky.uLow.value).multiplyScalar(0.92);
      hemi.intensity = ease(hemi.intensity, look.sky, dt, 0.8);
      sun.intensity = ease(sun.intensity, look.light * dim, dt, 0.8);
      sun.color.lerp(look.lamp, slow);
      bloom.strength = ease(bloom.strength, look.glow * (soft ? 0.4 : 1), dt, 0.8);
      const falling = Math.floor(DROPS * wet);
      for (let d = 0; d < falling; d++) {
        const [a, b, c] = seeds[d], dy = 9 - ((seconds * 11 + c * 9) % 9), dz = 4 - b * 16;
        drops.set([(a - 0.5) * 16, dy, dz, (a - 0.5) * 16, dy + 0.32, dz], d * 6);
      }
      rainShape.setDrawRange(0, falling * 2);
      rainShape.attributes.position.needsUpdate = true;

      const tall = camera.aspect < 1;
      shake = Math.max(0, shake - dt * 3);
      camera.position.set(x * 0.4, tallness + (tall ? 1.3 : 0), tall ? 9.4 : 8.2);
      camera.lookAt(x * 0.3, gaze, tall ? -11 : -13);
      dome.position.copy(camera.position);
      composer.render(dt);
    },
  };
}
