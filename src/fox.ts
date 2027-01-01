import * as THREE from 'three';
import { BURST, HOLD, LIFTS, RISES } from '../core/balance.ts';

// Tulikettu, the fox that makes the northern lights: the one in the forest, and the one that is the sky.
const TAU = Math.PI * 2;
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  vec3 wheel(float h) { // magenta, gold, turquoise, green, violet, and round again
    h = fract(h) * 5.0; float k = floor(h), t = smoothstep(0.0, 1.0, fract(h));
    vec3 c0 = vec3(0.95, 0.10, 0.50), c1 = vec3(1.0, 0.50, 0.10), c2 = vec3(0.06, 0.85, 0.60), c3 = vec3(0.10, 0.45, 1.0), c4 = vec3(0.48, 0.14, 0.98);
    return k < 1.0 ? mix(c0, c1, t) : k < 2.0 ? mix(c1, c2, t) : k < 3.0 ? mix(c2, c3, t) : k < 4.0 ? mix(c3, c4, t) : mix(c4, c0, t);
  }`;

type Section = [number, number, number, number]; // along, off, half width, half height
type Tint = (along: number, up: number, side: number) => THREE.Color;
const lerp = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const ramp = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A smooth skin over a row of ovals along z. `up` in the tint: -1 at the belly, 1 on the back. */
function loft(sections: Section[], tint: Tint, rings = 40, around = 24) {
  const curve = (k: number) => new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[0], s[k], 0)), false, 'centripetal');
  const all = [1, 2, 3].map(curve), pos: number[] = [], col: number[] = [], index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const [o, w, h] = all.map(c => c.getPoint(r / rings));
    for (let a = 0; a < around; a++) {
      const q = (a / around) * TAU, sx = Math.sin(q), sy = Math.cos(q);
      pos.push(sx * Math.max(0.002, w.y), o.y + sy * Math.max(0.002, h.y), o.x);
      tint(o.x, sy, sx).toArray(col, col.length);
      if (r < rings) { const i = r * around + a, j = r * around + (a + 1) % around; index.push(i, i + around, j, j, i + around, j + around); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const RED = '#d9541c', GOLD = '#ff9a3c', CREAM = '#ffe6c4', DARK = '#3b1a1c';
const FUR: Tint = (_, up) => up > 0 ? lerp('#ea6c22', GOLD, up) : lerp('#ea6c22', CREAM, ramp(0.25, 0.85, -up));

let shapes: ReturnType<typeof build> | null = null;
function build() {
  const body = loft([[-0.74, 0.92, 0.03, 0.04], [-0.66, 0.87, 0.15, 0.18], [-0.46, 0.75, 0.225, 0.29], [-0.2, 0.72, 0.215, 0.27], [0.08, 0.755, 0.17, 0.2], [0.32, 0.765, 0.18, 0.205], [0.54, 0.755, 0.195, 0.225], [0.72, 0.77, 0.13, 0.155], [0.82, 0.79, 0.02, 0.03]], FUR);
  // Neck and head, around the root of the neck
  const neck = loft([[0.46, -0.1, 0.03, 0.04], [0.24, -0.1, 0.17, 0.18], [0.02, -0.03, 0.225, 0.245], [-0.14, 0.05, 0.215, 0.23], [-0.28, 0.11, 0.17, 0.175], [-0.4, 0.15, 0.07, 0.08]], (_, up) => lerp(up > 0 ? '#ea6c22' : CREAM, up > 0 ? GOLD : '#ea6c22', up > 0 ? up : ramp(-0.55, 0.1, up)));
  const ruff = loft([[0.06, -0.24, 0.02, 0.02], [-0.04, -0.16, 0.15, 0.17], [-0.17, -0.06, 0.18, 0.19], [-0.32, 0.03, 0.09, 0.1], [-0.38, 0.06, 0.01, 0.01]], () => new THREE.Color(CREAM), 24, 18);
  const head = loft([[-0.1, 0.3, 0.02, 0.02], [-0.17, 0.3, 0.145, 0.12], [-0.28, 0.305, 0.18, 0.132], [-0.39, 0.285, 0.135, 0.102], [-0.47, 0.258, 0.08, 0.068], [-0.59, 0.23, 0.048, 0.045], [-0.7, 0.214, 0.031, 0.03], [-0.725, 0.214, 0.004, 0.004]],
    (z, up, side) => z < -0.69 ? new THREE.Color('#1c1014') : lerp(CREAM, lerp('#ea6c22', GOLD, up).getStyle(), ramp(-0.35, 0.2, up - Math.abs(side) * 0.25 * ramp(-0.3, -0.5, z))), 44);
  const ear = loft([[-0.03, 0, 0.1, 0.06], [0.07, 0.004, 0.096, 0.05], [0.17, 0.014, 0.06, 0.03], [0.28, 0.022, 0.005, 0.005]], z => lerp('#e8702a', '#2c1418', ramp(0.07, 0.19, z)), 16, 14).rotateX(-Math.PI / 2);
  // White cheeks: a tuft of fur on each side, out and back
  const cheek = loft([[-0.08, 0, 0.02, 0.02], [0, 0, 0.075, 0.085], [0.1, 0, 0.055, 0.065], [0.21, 0, 0.004, 0.004]], z => lerp('#fff4e2', CREAM, z * 5), 12, 12);
  const eye = new THREE.SphereGeometry(0.022, 10, 8);
  eye.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: eye.attributes.position.count }, () => [0.02, 0.01, 0.015]).flat(), 3));
  // Legs hang down from their joint: along z here, turned to point down
  const down = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2), sock = (from: number): Tint => z => lerp('#e2611f', DARK, ramp(from, from + 0.16, z));
  return {
    body, neck, ruff, head, ear, cheek, eye,
    armUp: down(loft([[-0.14, 0, 0.02, 0.03], [-0.05, 0, 0.1, 0.15], [0.09, 0.01, 0.095, 0.13], [0.22, 0.01, 0.07, 0.08], [0.31, 0, 0.056, 0.06], [0.35, 0, 0.01, 0.01]], sock(0.17), 20, 14)),
    armLow: down(loft([[-0.05, 0, 0.01, 0.01], [0, 0, 0.056, 0.06], [0.15, 0, 0.047, 0.05], [0.27, -0.01, 0.047, 0.05], [0.325, -0.04, 0.06, 0.078], [0.36, -0.05, 0.02, 0.035]], () => new THREE.Color(DARK), 20, 12)),
    thigh: down(loft([[-0.17, 0, 0.02, 0.04], [-0.07, 0, 0.115, 0.19], [0.07, -0.01, 0.12, 0.185], [0.2, -0.01, 0.085, 0.12], [0.3, 0, 0.06, 0.07], [0.35, 0, 0.01, 0.01]], sock(0.24), 20, 14)),
    shank: down(loft([[-0.05, 0, 0.01, 0.01], [0, 0, 0.06, 0.07], [0.11, 0.06, 0.053, 0.062], [0.2, 0.1, 0.048, 0.058], [0.3, 0.06, 0.045, 0.05], [0.385, 0.02, 0.047, 0.052], [0.425, -0.01, 0.06, 0.08], [0.46, -0.02, 0.02, 0.035]], () => new THREE.Color(DARK), 24, 12)),
    tail: loft([[-0.14, 0, 0.03, 0.03], [0, 0, 0.085, 0.085], [0.35, 0, 0.13, 0.14], [0.8, 0, 0.23, 0.26], [1.35, 0, 0.29, 0.34], [1.9, 0, 0.25, 0.3], [2.4, 0, 0.14, 0.18], [2.8, 0, 0.05, 0.07], [3, 0, 0.003, 0.003]],
      z => z < 0.55 ? lerp(RED, '#ff8a3a', z / 0.55) : z < 1.3 ? lerp('#ff8a3a', '#28d8a0', ramp(0.55, 1.3, z)) : z < 2.1 ? lerp('#28d8a0', '#8a5cf0', ramp(1.3, 2.1, z)) : lerp('#8a5cf0', '#c8a8ff', ramp(2.1, 2.8, z)), 72, 28),
  };
}

export function makeFox() {
  const s = shapes ??= build();
  const shared = { uTime: { value: 0 }, uWild: { value: 0 }, uGlow: { value: 1 }, uBend: { value: 0 }, uWag: { value: 0 } };
  // kind 0: a stiff part, 1: the body, which bends, 2: the tail, which flows
  const skin = (kind: number, z = 0, y = 0) => new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...shared, uKind: { value: kind }, uAt: { value: new THREE.Vector2(z, y) }, uLag: { value: 0 } }, transparent: true, // drawn after the ground, so the ground hides it
    
    vertexShader: `
      uniform float uTime, uBend, uWag, uKind, uLag; varying vec3 vC, vN, vE, vP; varying float vAlong;
      void main() {
        vec3 p = position, n = normal; vAlong = 0.0;
        if (uKind == 1.0) { p.y += uBend * (0.10 - p.z * p.z * 0.42); n = normalize(n + vec3(0.0, 0.0, uBend * p.z * 0.84 * n.y)); }
        if (uKind == 2.0) {
          float t = max(0.0, p.z), a = t + uLag; vAlong = t; // each part of the plume does later what the part before it did
          vec2 wave = vec2(sin(uTime * 2.1 - a * 1.5) * 0.20 + sin(uTime * 3.7 - a * 2.6) * 0.05, sin(uWag - a * 1.7) * 0.15 + sin(uTime * 1.7 - a * 1.9) * 0.12);
          vec2 slope = vec2(cos(uTime * 2.1 - a * 1.5) * -0.30, cos(uWag - a * 1.7) * -0.26) * min(1.0, t);
          float lick = 1.0 + 0.10 * sin(atan(p.x, p.y) * 5.0 + a * 4.0 - uTime * 3.0) * smoothstep(0.3, 1.4, t);
          p.xy *= lick;
          p.xy += wave * min(1.0, t * 0.9) * (0.6 + t * 0.35);
          p.y += (0.06 + 0.05 * uLag) * t * t * (uLag > 2.0 ? -0.25 : 1.0); p.x += (uLag > 2.0 ? 0.07 : uLag * -0.045) * t * t;
          n = normalize(n - vec3(0.0, 0.0, dot(n.xy, slope)));
        }
        vC = color; vP = p; vec4 seen = modelViewMatrix * vec4(p, 1.0);
        vN = normalMatrix * n; vE = -seen.xyz; gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform float uTime, uWild, uGlow, uKind; uniform vec2 uAt; varying vec3 vC, vN, vE, vP; varying float vAlong; ${NOISE}
      void main() {
        vec3 n = normalize(vN), e = normalize(vE); float face = clamp(dot(n, e), 0.0, 1.0), rim = pow(1.0 - face, 2.4), top = 0.5 + 0.5 * n.y;
        vec2 at = vP.zy + uAt; if (uKind == 3.0) rim *= smoothstep(0.02, 0.34, -vP.y); if (uKind == 4.0) rim *= smoothstep(0.02, -0.3, vP.z);
        vec2 q = vec2(at.x * 1.5 + vP.x * 0.6, at.y * 1.6 - vP.x * 0.6);
        float warp = noise(q * 1.7 + vec2(uTime * 0.7, -uTime * 0.3)), flow = noise(q * 2.3 + warp * 2.2 + vec2(uTime * 1.1, 0.0));
        float hair = noise(vec2(atan(vP.x, vP.y - 0.0) * 9.0, vP.z * 3.0)) * 0.6 + noise(vec2(vP.y * 34.0 + vP.x * 21.0, vP.z * 5.0)) * 0.4;
        float plume = uKind == 2.0 ? smoothstep(0.4, 1.4, vAlong) : 0.0;
        // In the forest: warm fur, lit from above, with light at the edge and northern lights that wake inside it
        vec3 fur = vC * (0.42 + 0.44 * top) * (0.84 + 0.28 * hair);
        fur += vC * plume * (0.12 + 0.34 * smoothstep(0.35, 0.8, flow));
        fur += mix(vec3(1.0, 0.55, 0.20), vec3(0.20, 0.95, 0.72), max(plume, smoothstep(0.35, 0.75, warp))) * rim * 0.62;
        fur += vec3(0.10, 0.60, 0.45) * smoothstep(0.62, 0.9, flow) * 0.30 * smoothstep(0.05, 0.4, vC.r);
        vec2 cell = q * 9.0; float star = hash(floor(cell));
        float spark = step(0.90, star) * smoothstep(0.30, 0.05, length(fract(cell) - 0.5)) * (0.5 + 0.5 * sin(uTime * 2.6 + star * 700.0));
        fur += vec3(1.0, 0.86, 0.60) * spark * 0.35;
        // In the sky: made of light that flows from nose to tail
        vec3 sky = wheel(at.x * 0.13 + warp * 0.42 - uTime * 0.13 + (uKind == 2.0 ? 0.12 : 0.0));
        sky *= 0.40 + 0.30 * top + 0.30 * smoothstep(0.3, 0.8, flow);
        sky += (wheel(at.x * 0.13 - uTime * 0.13 + 0.45) * 0.55 + 0.32) * rim * 0.75 + vec3(1.0, 0.95, 0.9) * spark * 0.6;
        vec3 c = mix(fur, sky, uWild) * uGlow;
        gl_FragColor = vec4(c / (1.0 + 0.16 * max(c.r, max(c.g, c.b))), uKind == 2.0 ? 1.0 - smoothstep(1.5, 2.95, vAlong + (hair - 0.5) * 0.9 + (flow - 0.5) * 0.6) : 1.0);
      }`,
  });
  const stiff = skin(0), joint = [skin(3, -0.42, 0.68), skin(3, 0.52, 0.72)], low = [skin(0, -0.42, 0.37), skin(0, 0.52, 0.41)], group = new THREE.Group(), frame = new THREE.Group(), front = new THREE.Group(), tail = new THREE.Group(), plumes = [0, 1, 2].map(() => new THREE.Mesh(s.tail, skin(2, 0.74, 0.8)));
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, m: THREE.Material = stiff) => { const p = new THREE.Mesh(g, m); p.position.set(x, y, z); to.add(p); return p; };
  group.add(frame);
  put(frame, s.body, 0, 0, 0, skin(1));
  frame.add(front, tail);
  tail.add(...plumes);
  plumes.forEach((p, k) => { p.scale.set([0.82, 0.55, 0.5][k], [0.82, 0.55, 0.5][k], [1, 0.86, 0.74][k]); (p.material as THREE.ShaderMaterial).uniforms.uLag = { value: k * 1.3 }; p.renderOrder = 4; });
  put(front, s.neck, 0, 0, 0, skin(4, -0.5, 0.84)); put(front, s.ruff, 0, 0, 0, skin(4, -0.5, 0.84));
  const head = new THREE.Group();
  front.add(head);
  head.position.set(0, -0.12, -0.08); // low and forward, on a short thick neck
  put(head, s.head);
  const ears = [-1, 1].map(k => { const e = put(head, s.ear, k * 0.092, 0.375, -0.225); e.rotation.z = -k * 0.34; return e; });
  for (const k of [-1, 1]) { put(head, s.eye, k * 0.107, 0.325, -0.425); put(head, s.cheek, k * 0.125, 0.25, -0.27).quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(k * 0.6, -0.42, 0.68).normalize()); }
  const legs = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([side, hind]) => {
    const hip = put(frame, hind ? s.thigh : s.armUp, 0, 0, 0, joint[hind]), knee = put(hip, hind ? s.shank : s.armLow, 0, -0.31, 0, low[hind]);
    return { hip, knee, side, hind };
  });
  group.traverse(o => { o.frustumCulled = false; });
  return {
    group,
    /** leap: one gallop is a full turn, gathered at its start, longest at half of it. wild: 0 the forest fox, 1 the fox of light. glow: how bright. */
    pose(leap: number, seconds: number, wild: number, glow: number) {
      leap -= Math.PI / 2;
      const long = Math.sin(leap), bend = -long * 0.85 + 0.15, lift = (z: number) => bend * (0.1 - z * z * 0.42);
      shared.uTime.value = seconds; shared.uWild.value = wild; shared.uGlow.value = glow; shared.uBend.value = bend; shared.uWag.value = leap;
      frame.position.y = 0.05 * Math.cos(leap - 0.4);
      frame.rotation.x = 0.1 * Math.cos(leap);
      front.position.set(0, 0.84 + lift(-0.5), -0.5 - long * 0.05);
      front.rotation.x = -0.05 - 0.1 * Math.cos(leap) - long * 0.12;
      head.rotation.x = 0.06 + long * 0.08;
      ears.forEach((e, k) => { e.rotation.x = 0.16 + long * 0.1 + Math.sin(seconds * 1.7 + k) * 0.03; });
      tail.position.set(0, 0.8 + lift(0.74), 0.74);
      tail.rotation.x = 0.02 - 0.12 * Math.cos(leap - 0.9);
      for (const { hip, knee, side, hind } of legs) {
        const phase = leap + side * 0.22, swing = Math.sin(phase), back = Math.cos(phase);
        if (hind) {
          hip.position.set(side * 0.115, 0.72 + lift(0.52), 0.52);
          hip.rotation.x = 0.12 - swing * 0.92;
          knee.rotation.x = -0.32 + swing * 0.2 - Math.max(0, -back) * 0.85;
        } else {
          hip.position.set(side * 0.125, 0.68 + lift(-0.42), -0.42);
          hip.rotation.x = 0.1 + swing * 1.0;
          knee.rotation.x = -0.08 - Math.max(0, back) * 1.25 - Math.max(0, -swing) * 0.35;
        }
      }
    },
  };
}
export type Fox = ReturnType<typeof makeFox>;

/** A curtain of northern light along the way the fox ran. `gap`: how far apart its points are, `life`: how many seconds it stays. */
export function makeRibbon(points: number, gap = 0.5, life = 3.5) {
  const spot = new THREE.BufferAttribute(new Float32Array(points * 6), 3), data = new THREE.BufferAttribute(new Float32Array(points * 6), 3); // data: along, 0 below and 1 above, when it was made
  const index: number[] = [], g = new THREE.BufferGeometry();
  for (let i = 0; i < points - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  g.setAttribute('position', spot); g.setAttribute('aData', data); g.setIndex(index); g.setDrawRange(0, 0);
  const u = { uClock: { value: 0 }, uLife: { value: life }, uTime: { value: 0 }, uWild: { value: 0 }, uStrength: { value: 1 }, uEnd: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aData; uniform float uClock, uLife; varying vec3 vD; void main() { vD = vec3(aData.xy, (uClock - aData.z) / uLife); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uWild, uStrength, uEnd; varying vec3 vD; ${NOISE}
      void main() {
        float s = vD.x, v = vD.y, age = clamp(vD.z, 0.0, 1.0);
        float fold = noise(vec2(s * 1.6 + uTime * 0.25, uTime * 0.3)), warp = noise(vec2(s * 1.1 - uTime * 0.2, v * 2.4 + uTime * 0.35));
        float hem = 0.03 + 0.13 * fold, h = (v - hem) / (1.0 - hem);
        float rays = 0.40 + 0.38 * noise(vec2(s * 13.0 + warp * 1.6, uTime * 0.7)) + 0.30 * noise(vec2(s * 34.0, uTime * 1.1 + 7.0));
        float veil = smoothstep(0.0, 0.11, h) * exp(-h * mix(2.7, 0.9, uWild)) * smoothstep(1.0, mix(0.55, 0.45, uWild), v + 0.2 * fold) * rays;
        vec3 calm = mix(vec3(0.06, 0.88, 0.50), vec3(0.42, 0.20, 0.95), smoothstep(0.12, 0.75, h + (fold - 0.5) * 0.4));
        float bands = 0.62 + 0.38 * sin(h * 15.0 + warp * 7.0 - uTime * 1.6 + s * 1.2);
        vec3 full = wheel(h * 0.62 + s * 0.10 + warp * 0.55 - uTime * 0.09) * bands * 1.25;
        vec3 c = mix(calm, full, uWild) * veil * uStrength * 1.5;
        c *= smoothstep(1.0, 0.35, age) * smoothstep(0.0, 0.035, age) * smoothstep(uEnd, uEnd + 0.7, s); // new light grows, old light goes, and it has no hard ends
        gl_FragColor = vec4(c / (1.0 + 0.55 * max(c.r, max(c.g, c.b))), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const P = spot.array as Float32Array, D = data.array as Float32Array;
  let used = 0;
  return {
    mesh,
    /** Call it every frame with where the fox is now. The newest point goes along with it until it is `gap` away. */
    push(x: number, y: number, z: number, ux: number, uy: number, uz: number, height: number) {
      z -= mesh.position.z;
      const far = used > 1 ? Math.hypot(x - P[6], y - P[7], z - P[8]) : 0;
      if (used < 2 || far >= gap) {
        P.copyWithin(6, 0, (points - 1) * 6);
        D.copyWithin(6, 0, (points - 1) * 6);
        used = Math.min(points, used + 1);
        if (used === 1) D[0] = 0;
      }
      const along = used > 1 ? D[6] + Math.hypot(x - P[6], y - P[7], z - P[8]) / height : 0;
      P.set([x, y, z, x + ux * height, y + uy * height, z + uz * height], 0);
      D.set([along, 0, u.uClock.value, along, 1, u.uClock.value], 0);
      u.uEnd.value = D[(used - 1) * 6];
      spot.needsUpdate = data.needsUpdate = true;
      g.setDrawRange(0, Math.max(0, used - 1) * 6);
    },
    /** The world runs by: what is there already moves towards the player. */
    scroll(dz: number) { mesh.position.z += dz; },
    fade(dt: number) { u.uClock.value += dt; },
    clear() { used = 0; u.uClock.value = 0; mesh.position.z = 0; g.setDrawRange(0, 0); },
    set(o: { wild: number; strength: number; seconds: number }) { u.uWild.value = o.wild; u.uStrength.value = o.strength; u.uTime.value = o.seconds; mesh.visible = o.strength > 0.003 && used > 1; },
  };
}
export type Ribbon = ReturnType<typeof makeRibbon>;

type Spot = { x: number; y: number; z: number; size: number; up: number };
const HORIZON = 4.7; // the height of the camera
const BAR = 0.93, WIDE = 1.5; // the arches are wider than high, as the screen is
/** A place on an arch. turn 0: the horizon on the right, half a round: the horizon on the left. */
const arch = (turn: number, r: number, size: number, high: number, y = -3, z = -75, wide = WIDE): Spot => {
  return { x: Math.cos(turn) * r * wide, y: y + Math.sin(turn) * r, z, size, up: high };
};
/** Where fox number k is in this bar, or null when it is not in the sky. Only a matter of the row, so the climax can be entered anywhere. */
function way(k: number, row: number): Spot | null {
  if (k === 0 && row >= BURST && row < BURST + 3.75) { // out of the middle of the horizon, up the right side and over
    const t = (row - BURST) / 3.75, out = ramp(0, 0.3, t);
    return arch(-0.12 + t * (Math.PI + 0.42), 14 + 16 * out, 3.5 + 5.5 * out, 6 + 18 * out, -3, -120 + 45 * out);
  }
  if (k === 0 && row >= BURST + 3.9 && row < HOLD - 0.1) { // and back, higher
    const t = (row - BURST - 3.9) / (HOLD - BURST - 4);
    return arch(Math.PI + 0.3 - t * (Math.PI + 0.6), 36, 9, 24);
  }
  if (k === 3 && row >= HOLD && row < LIFTS) { // small and far, round and round, closer and closer
    const t = (row - HOLD) / (LIFTS - HOLD), r = 11 - 8.5 * t * t;
    return arch(-0.6 + t * 5 + t * t * 9, r, 2.6 * (1 - t * 0.55) * ramp(0, 0.12, t), 7 - 3.5 * t, 14, -95, 1.25);
  }
  if (k < 3 && row >= LIFTS && row < RISES) {
    const bars = row - LIFTS, out = ramp(0, 0.9, bars), away = Math.max(0, (row - (RISES - 2)) / 2), r = [27, 34, 41][k];
    // at the end the arches open like a spiral, and they run out of the sky
    return arch((k === 1 ? Math.PI + 0.2 : k ? 2.4 : -0.2) + (k === 1 ? -1 : 1) * bars * [1.3, 1.15, 1.15][k], r * (0.72 + 0.28 * out) * (1 + 1.7 * away * away), [6, 6.8, 7.6][k] * (0.25 + 0.75 * out), [17, 19, 22][k]);
  }
  return null;
}

/** The climax: the fox is the sky. One giant fox, then a small one far away, then three. */
export function makeSkyFoxes() {
  const group = new THREE.Group(), all = [0, 1, 2, 3].map(k => ({ k, fox: makeFox(), light: makeRibbon(320, 1.5, 6), was: null as Spot | null }));
  // Nothing of them is ever seen below the horizon: there every part of fox and light melts away.
  const above = new Set<THREE.ShaderMaterial>(), back = { value: new THREE.Matrix4() }; // back: from the picture to the world, worked out once and not for every point
  for (const a of all) for (const o of [a.fox.group, a.light.mesh]) o.traverse(m => { if (m instanceof THREE.Mesh) { above.add(m.material as THREE.ShaderMaterial); m.onBeforeRender = (_r, _s, camera) => { back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); }; } });
  for (const m of above) {
    m.uniforms.uBack = back;
    m.vertexShader = 'uniform mat4 uBack; varying vec2 vHigh;\n' + m.vertexShader.replace(/}\s*$/, ' vHigh = (uBack * gl_Position).yw; }');
    m.fragmentShader = 'varying vec2 vHigh;\n' + m.fragmentShader.replace(/}\s*$/, ` float over = smoothstep(${HORIZON.toFixed(1)}, ${(HORIZON + 5).toFixed(1)}, vHigh.x / vHigh.y); if (over < 0.01) discard; gl_FragColor ${m.blending === THREE.AdditiveBlending ? '' : '.a'} *= over; }`);
  }
  for (const a of all) { a.light.mesh.renderOrder = -6.5; } // behind the sun and the moon, or they would burn out
  for (const a of all) { a.fox.group.visible = false; group.add(a.light.mesh, a.fox.group); }
  const f = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4();
  let before = -99, strength = 0;
  /** Forward from here to the next moment, and up: always the outside of the arch, whichever way it runs round. */
  const lean = (k: number, row: number, p: Spot) => {
    const a = way(k, row - 0.02) ?? p, b = way(k, row + 0.02) ?? p, right = k === 1 || (k === 0 && row > BURST + 3.8 && row < HOLD) ? -1 : 1;
    f.set(b.x - a.x, b.y - a.y, 0).normalize();
    up.set(f.y * right, -f.x * right, 0);
  };
  const step = (row: number, dt: number) => {
    for (const a of all) {
      const p = way(a.k, row);
      a.light.fade(dt);
      if (!p) { continue; }
      if (a.was && Math.hypot(p.x - a.was.x, p.y - a.was.y, p.z - a.was.z) > 30) a.light.clear(); // it starts again somewhere else
      a.was = p;
      lean(a.k, row, p);
      a.light.push(p.x - f.x * p.size * 0.9 + up.x * p.size * 0.4, p.y - f.y * p.size * 0.9 + up.y * p.size * 0.4, p.z - 2, up.x, up.y, 0, p.up);
    }
  };
  return {
    group,
    draw(row: number, seconds: number, dt: number, soft: boolean) {
      group.visible = row >= BURST && row < RISES + 4;
      if (!group.visible) { if (before > -99) for (const a of all) { a.light.clear(); a.was = null; } before = -99; return; }
      if (row < before || row > before + 0.6) { // entered somewhere in the middle: draw what would be there by now
        for (const a of all) { a.light.clear(); a.was = null; }
        strength = 0;
        for (let r = Math.max(BURST, row - 5); r < row; r += 0.05) step(r, 0.05 * BAR);
      }
      before = row;
      step(row, dt);
      const goal = (row >= RISES ? Math.max(0, 1 - (row - RISES) / 3.6) : row >= LIFTS ? 0.42 : row >= HOLD ? 0.4 : 0.7) * (soft ? 0.6 : 1);
      strength += (goal - strength) * Math.min(1, dt * (goal < strength ? 1.6 : 7));
      for (const a of all) {
        a.light.set({ wild: 1, strength, seconds: seconds + a.k * 9 });
        const p = way(a.k, row);
        a.fox.group.visible = !!p;
        if (!p) continue;
        const leap = row * TAU + a.k * 2.1, hop = Math.max(0, Math.sin(leap)) * 0.22 * p.size;
        lean(a.k, row, p);
        f.negate(); // it looks along minus z
        side.crossVectors(up, f);
        a.fox.group.quaternion.setFromRotationMatrix(m.makeBasis(side, up, f));
        a.fox.group.position.set(p.x + up.x * hop, p.y + up.y * hop, p.z);
        a.fox.group.scale.setScalar(p.size * (row >= LIFTS ? 1.6 : 1.45));
        a.fox.pose(leap + Math.PI / 2, seconds + a.k * 5, 0.22, soft ? 0.8 : 1.15); // gold and white enough to stand out from the sky it paints
      }
    },
  };
}
export type SkyFoxes = ReturnType<typeof makeSkyFoxes>;
