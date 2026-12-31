import * as THREE from 'three';
import { BURST, FADES, HEAVEN, HOLD, LIFTS, RISES, SKY } from '../core/balance.ts';
import { makeBirds } from './birds.ts';
import type { Now, Scene } from './scene.ts';

// The climax as the Kalevala tells it. The sun and the moon came down into the trees to hear the kantele, and Louhi hid them in a
// mountain (poem 47). Here they break free (49). Then the oldest story of all (1): an egg breaks, its lower half becomes the earth,
// its upper half the sky, the yolk the sun, the white the moon, what is mottled the stars, and what is dark the clouds.
const EYE = 4.7, FAR = -96; // the height of the camera, where the horizon is, and how far away it all happens
const ramp = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const out = (t: number) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Old patterns from Finnish and Karelian cloths, belts and wood: the looped square, the eight pointed star, diamonds, teeth and dots.
// q runs from -0.5 to 0.5 over one field, w is the width of a line, e the size of a pixel.
const ORNAMENT = `
  float line(float d, float w, float e) { return smoothstep(w + e, w - e, abs(d)) * min(1.0, w * 2.0 / e); }
  float fill(float d, float e) { return smoothstep(e, -e, d); }
  float looped(vec2 q, float w, float e) { // hannunvaakuna
    vec2 a = abs(q); float b = max(a.x, a.y) - 0.21, c = length(a - 0.29) - 0.115;
    float straight = line(b, w, e) * step(min(a.x, a.y), 0.21 + w), loops = line(c, w, e) * (1.0 - step(a.x, 0.21) * step(a.y, 0.21));
    return max(straight, loops);
  }
  float star8(vec2 q, float w, float e) { // kahdeksankanta
    vec2 a = abs(q), b = abs(vec2(q.x + q.y, q.x - q.y)) * 0.7071; float d = min(max(a.x, a.y), max(b.x, b.y)) - 0.27, i = max(a.x + a.y, 0.0) - 0.2;
    return max(line(d, w, e), max(fill(i, e) * 0.85, line(max(a.x, a.y) - 0.44, w * 0.5, e) * 0.5));
  }
  float diamond(vec2 q, float w, float e) {
    vec2 a = abs(q); float d = (a.x + a.y - 0.46) * 0.7071, i = (a.x + a.y - 0.27) * 0.7071;
    return max(max(line(d, w, e), line(i, w * 0.8, e)), max(fill(a.x + a.y - 0.1, e), fill(length(a - 0.42) - 0.045, e)));
  }
  float teeth(vec2 q, float w, float e) { float x = abs(fract(q.x * 2.0) - 0.5) * 2.0, d = (q.y + 0.34 - 0.62 * x) * 0.62; return max(line(d, w, e), fill(d + 0.13, e) * step(-0.34, q.y) * 0.75); }
  vec3 hue(float t) { vec3 c = 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.36, 0.64))); return c * c; }
`;

/** A heavenly light: a round piece of jewellery with rays. 0 the sun, 1 the moon. */
function makeLight(kind: 0 | 1, hits: { value: number[] }) {
  const u = { uSeconds: { value: 0 }, uShine: { value: 0 }, uFree: { value: 0 }, uRays: { value: 1 }, uHits: hits, uMirror: { value: 1 } };
  const material = (mirror: number) => new THREE.ShaderMaterial({
    uniforms: { ...u, uMirror: { value: mirror } }, transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: { KIND: kind, EYE: EYE.toFixed(1) },
    vertexShader: 'varying vec2 vP; varying float vHigh; void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vHigh = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uSeconds, uShine, uFree, uRays, uMirror; uniform float uHits[4]; varying vec2 vP; varying float vHigh; ${ORNAMENT}
      // One field out of a ring of n
      vec2 field(float a, float r, float n, float from, float to) { return vec2(fract(a * n / 6.2832) - 0.5, (r - from) / (to - from) - 0.5); }
      void main() {
        if ((vHigh - EYE) * (uMirror - 0.5) < 0.0) discard; // one above the water, one in it
        vec2 p = vP; if (uMirror < 0.5) p.x += sin(p.y * 26.0 + uSeconds * 1.8) * 0.045;
        float r = length(p); if (r > 2.7) discard;
        float px = fwidth(vP.y) * 0.9, a = atan(p.y, p.x), t = uSeconds * 0.09, lace = 0.0, deep = 0.0;
        if (r < 1.0) {
          if (r < 0.36) { // a rose in the middle
            float b = a + t, leaf = 0.34 * pow(abs(cos(b * 4.0)), 0.55), d = r - leaf; lace = max(line(d, 0.008, px), max(fill(r - leaf * 0.62, px) * 0.8, fill(r - 0.06, px))); deep = fill(d, px) * 0.5;
          } else if (r < 0.42) { vec2 q = field(a - t, r, 32.0, 0.36, 0.42); lace = fill(length(q * vec2(1.25, 1.0)) - 0.26, px * 17.0); }
          else if (r < 0.66) { vec2 q = field(a + t * 0.8, r, 14.0, 0.42, 0.66); lace = KIND == 0 ? looped(q, 0.034, px * 4.2) : star8(q, 0.03, px * 4.2); deep = 0.25; }
          else if (r < 0.75) { vec2 q = field(a - t * 0.7, r, 24.0, 0.66, 0.75); lace = teeth(q, 0.05, px * 11.0); }
          else if (r < 0.93) { vec2 q = field(a - t * 0.5, r, 28.0, 0.75, 0.93); lace = KIND == 0 ? diamond(q, 0.036, px * 5.5) : looped(q, 0.04, px * 5.5); deep = 0.2; }
          for (int k = 0; k < 6; k++) lace = max(lace, line(r - float[6](0.36, 0.42, 0.66, 0.75, 0.93, 0.985)[k], 0.006, px));
        }
        float round = sqrt(max(0.0, 1.0 - r * r * 0.96)), lit = 0.62 + 0.3 * dot(normalize(vec3(p, round + 0.35)), normalize(vec3(KIND == 0 ? 0.5 : -0.5, 0.7, 0.8)));
        vec3 body, thread, ray;
        if (KIND == 0) { body = mix(vec3(0.80, 0.22, 0.015), vec3(0.34, 0.03, 0.03), smoothstep(0.1, 1.0, r)); thread = vec3(1.0, 0.78, 0.33); ray = vec3(1.0, 0.50, 0.10); }
        else { body = mix(vec3(0.10, 0.20, 0.52), vec3(0.03, 0.04, 0.24), smoothstep(0.1, 1.0, r)); thread = vec3(0.62, 0.78, 1.0); ray = vec3(0.36, 0.60, 1.0);
          float full = smoothstep(-0.03, 0.03, length(p - vec2(0.34, 0.12)) - 0.80); body = mix(body, vec3(0.34, 0.46, 0.76), full * 0.8); thread = mix(thread, vec3(1.0, 0.76, 0.36), full * 0.85); } // the crescent, with threads of gold
        float glow = 0.0;
        for (int k = 0; k < 4; k++) { float d = r - uHits[k] * 2.2; glow += exp(-d * d * 22.0) * exp(-uHits[k] * 1.4); }
        glow = min(glow, 1.2);
        float disc = fill(r - 1.0, px);
        vec3 c = (body * lit * (1.0 - deep * 0.55) * (1.0 + glow * 0.5) + thread * lace * (0.62 + 0.3 * lit) * (0.85 + glow * 0.5)) * disc;
        float cover = disc * 0.96;
        // Rays: carved points, long and short, then threads of light with a bead at the end
        if (r > 0.98) {
          float n = KIND == 0 ? 24.0 : 20.0, b = a * n / 6.2832 + t * 1.5, id = floor(b), x = abs(fract(b) - 0.5), tall = mod(id, 2.0) < 0.5 ? 0.5 : 0.27, open = smoothstep(0.0, 0.5, uFree);
          float d = (x * 6.2832 / n * r) - 0.105 * (1.0 - (r - 1.02) / (tall * open + 0.001));
          float spike = fill(d, px) * step(1.02, r) * step(r, 1.02 + tall * open);
          c += spike * mix(ray, thread, 0.35 + 0.4 * step(-0.03, d)) * 0.85; cover = max(cover, spike * 0.9);
          float m = KIND == 0 ? 72.0 : 40.0, f = a * m / 6.2832 - t, fi = floor(f), fx = abs(fract(f) - 0.5) * 6.2832 / m * r, reach = 1.25 + (0.55 + 0.75 * fract(sin(fi * 12.9) * 437.5)) * open;
          float fine = line(fx, 0.0045, px) * step(r, reach) * smoothstep(1.02, 1.3, r) * smoothstep(reach + 0.3, 1.2, r), bead = fill(length(vec2(fx, r - reach)) - 0.022, px);
          c += (thread * fine * 0.75 + thread * bead * 0.8) * (1.0 + glow) * uRays;
          float fan = 0.55 + 0.45 * sin(a * n * 0.5 + sin(a * 3.0 + t * 4.0) * 1.5);
          float halo = exp(-(r - 1.0) * 2.3) * smoothstep(2.65, 1.2, r); c += ray * halo * (0.22 + 0.24 * fan) * (1.0 + glow * 0.8) * uRays; cover = max(cover, halo * 0.8); // it dims the sky behind it, so it never burns out
        }
        float seen = uShine * (uMirror < 0.5 ? 0.8 : 1.0);
        c = c * uShine; c /= 1.0 + 0.22 * max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * (uMirror < 0.5 ? 0.8 : 1.0), cover * seen);
      }`,
  });
  const plane = new THREE.PlaneGeometry(5.4, 5.4), group = new THREE.Group(), up = new THREE.Mesh(plane, material(1)), down = new THREE.Mesh(plane, material(0)); // down: in the water
  for (const m of [up, down]) { m.frustumCulled = false; group.add(m); }
  (down.material as THREE.ShaderMaterial).side = THREE.DoubleSide;
  up.renderOrder = -4; down.renderOrder = -5;
  return {
    group, u,
    put(x: number, y: number, z: number, size: number, shine: number, free: number) {
      group.visible = shine > 0.004 && size > 0.05;
      up.position.set(x, y, z); up.scale.setScalar(size);
      down.position.set(x, 2 * EYE - y, z); down.scale.set(size, -size, size);
      u.uShine.value = shine; u.uFree.value = free;
    },
  };
}

/** The new sky: old patterns, field upon field, that stream out of one point and over her head. All of it is one drawing. */
function makeVault(hits: { value: number[] }) {
  const u = { uFront: { value: 0 }, uSecond: { value: 0 }, uFlow: { value: 0 }, uShine: { value: 0 }, uAway: { value: 0 }, uHits: hits, uMiddle: { value: 28 }, uSeconds: { value: 0 }, uGlory: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 300), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uFront, uSecond, uFlow, uShine, uAway, uMiddle, uSeconds, uGlory; uniform float uHits[4]; varying vec3 vW; ${ORNAMENT}
      const float N = 20.0;
      void main() {
        float h = vW.y - ${EYE.toFixed(1)}, water = step(h, 0.0);
        vec2 p = vec2(vW.x + water * (sin(h * 1.1 + uSeconds * 1.2) + sin(h * 2.6 - uSeconds)) * 0.7, abs(h) - uMiddle + ${EYE.toFixed(1)});
        float r = length(p), px = fwidth(vW.y);
        if (r > uFront + 8.0) discard;
        float a = atan(p.y, p.x), l = log(r) * N / 6.2832 - uFlow, ring = floor(l), turn = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 q = vec2(fract(a * N / 6.2832 + turn * uSeconds * 0.05 + mod(ring, 2.0) * 0.5) - 0.5, fract(l) - 0.5);
        float e = px / r * N / 6.2832 * 0.75, which = mod(ring, 5.0), w = 0.03;
        float lace = which < 1.0 ? looped(q, w, e) : which < 2.0 ? teeth(q, w, e) : which < 3.0 ? star8(q, w, e) : which < 4.0 ? diamond(q, w, e) : max(fill(length(vec2(abs(q.x) - 0.25, q.y)) - 0.13, e), line(length(vec2(abs(q.x) - 0.25, q.y)) - 0.2, w * 0.7, e));
        float border = line(0.5 - abs(q.y), 0.022, e);
        // It opens from the middle, and at the second great cymbal every line gets its colours
        float open = smoothstep(uFront, uFront * 0.82 - 3.0, r), rim = exp(-pow((r - uFront * 0.95) / (3.0 + uFront * 0.06), 2.0)), rich = smoothstep(uSecond, uSecond * 0.8 - 3.0, r) * step(0.01, uSecond), rim2 = exp(-pow((r - uSecond) / (4.0 + uSecond * 0.08), 2.0)) * step(0.01, uSecond);
        float lit = 0.0;
        for (int k = 0; k < 4; k++) { float d = (r - 6.0 - uHits[k] * 85.0) / 9.0; lit += exp(-d * d) * exp(-uHits[k] * 1.1); }
        lit = min(1.2, lit);
        vec3 gold = vec3(1.0, 0.62, 0.17), color = mix(gold, mix(hue(ring * 0.13 + 0.92 + a * 0.159 * 2.0), gold, 0.38), 0.25 + 0.65 * rich);
        color = mix(color, vec3(1.0, 0.86, 0.60), 0.38 * uGlory); // in heaven everything turns to light
        float near = smoothstep(9.0, 22.0, r), far = 1.0 - 0.45 * smoothstep(60.0, 150.0, r);
        float wash = 0.5 + 0.5 * sin(a * 10.0 + sin(l * 2.0) * 0.8);
        vec3 cloth = mix(vec3(0.030, 0.006, 0.075), mod(ring, 2.0) < 0.5 ? vec3(0.13, 0.010, 0.075) : vec3(0.008, 0.045, 0.14), 0.35 + 0.65 * rich); // the ground the pattern is woven on
        cloth = mix(cloth, mix(vec3(0.42, 0.17, 0.20), vec3(0.10, 0.10, 0.34), smoothstep(15.0, 95.0, r)), 0.5 * uGlory);
        lace *= 1.0 - 0.32 * uGlory;
        vec3 c = cloth * (0.7 + 0.6 * wash) * (1.0 + 2.2 * lit) + color * (lace * (0.95 + 0.5 * lit) + border * 0.8) * far + color * 0.16 * lit;
        c += gold * rim * 0.45 + mix(gold, vec3(1.0, 0.25, 0.6), 0.5) * rim2 * 0.38;
        float gone = 1.0 - uAway;
        float cover = max(0.66 + 0.1 * rich, lace) * (0.75 + 0.25 * far) * open * near;
        c /= 1.0 + 0.3 * max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * max(open * near, rim * step(3.0, uFront)) * uShine * gone, cover * uShine * gone);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -7;
  mesh.position.set(0, EYE, -118);
  return { mesh, u };
}

/** The egg: a golden shell of many pieces. crack 0 to 1: how far it has broken open. blown: bars since it burst. */
function makeEgg() {
  const PIECES = 64, seeds = Array.from({ length: PIECES }, (_, k) => { const y = 1 - (k + 0.5) * 2 / PIECES, r = Math.sqrt(1 - y * y), a = k * 2.39996 + Math.sin(k * 7.1) * 0.35; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const g = new THREE.IcosahedronGeometry(1, 11), p = g.attributes.position, n = p.count, piece = new Float32Array(n * 3), luck = new Float32Array(n), edge = new Float32Array(n), v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let f = 0; f < n; f += 3) {
    m.set(0, 0, 0);
    for (let k = 0; k < 3; k++) m.add(v.fromBufferAttribute(p, f + k));
    m.normalize();
    m.x += Math.sin(m.y * 23 + m.z * 9) * 0.035; m.y += Math.sin(m.x * 21 + m.z * 17) * 0.035; // broken, not cut
    let best = 0, far = 9;
    seeds.forEach((s, k) => { const d = s.distanceToSquared(m); if (d < far) { far = d; best = k; } });
    for (let k = 0; k < 3; k++) {
      piece.set(seeds[best].toArray(), (f + k) * 3); luck[f + k] = (Math.sin(best * 91.7) * 43758.5) % 1;
      v.fromBufferAttribute(p, f + k);
      const ds = seeds.map(s => s.distanceTo(v)).sort((a, b) => a - b); edge[f + k] = ds[1] - ds[0];
    }
  }
  g.setAttribute('aPiece', new THREE.BufferAttribute(piece, 3)); g.setAttribute('aLuck', new THREE.BufferAttribute(luck, 1)); g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  const u = { uCrack: { value: 0 }, uBlown: { value: 0 }, uSeconds: { value: 0 }, uShine: { value: 1 }, uBeat: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, transparent: true, fog: false,
    vertexShader: `
      attribute vec3 aPiece; attribute float aLuck, aEdge; uniform float uCrack, uBlown, uSeconds; varying vec3 vP, vN, vE; varying float vOpen, vEdge;
      vec3 egg(vec3 p) { float t = 1.0 - 0.17 * p.y; return vec3(p.x * t, p.y * 1.32, p.z * t); }
      vec3 spin(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }
      void main() {
        float luck = abs(aLuck), order = 0.12 + 0.62 * (1.0 - aPiece.y) * 0.5 + 0.2 * luck; vOpen = smoothstep(order, order + 0.12, uCrack);
        vec3 c = egg(aPiece), p = egg(position), k = normalize(vec3(luck - 0.4, aLuck, 0.6 - luck)); vP = position; vEdge = aEdge;
        float t = uBlown, go = 1.0 - exp(-t * 1.1), ang = t * (1.2 + luck * 2.2);
        vec3 l = (p - c) * (1.0 - 0.07 * vOpen) , n = normalize(vec3(position.x, position.y * 0.8, position.z));
        l = spin(l, k, ang); n = spin(n, k, ang);
        float upper = step(0.0, aPiece.y);
        vec3 way = normalize(vec3(aPiece.x * 1.5, aPiece.y * 0.9 + 0.12 * upper, 0.0) + vec3(0.0, 0.0, 0.1 + 0.3 * luck));
        l *= 1.0 - 0.55 * smoothstep(0.3, 2.6, t);
        p = c + l + aPiece * 0.045 * vOpen + way * go * (3.8 + 3.4 * luck) + vec3(0.0, upper > 0.5 ? 0.0 : -0.35 * t * t, 0.0);
        vN = normalize(normalMatrix * n); vec4 e = modelViewMatrix * vec4(p, 1.0); vE = -e.xyz; gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `
      uniform float uSeconds, uShine, uBlown, uBeat, uCrack; varying vec3 vP, vN, vE; varying float vOpen, vEdge; ${ORNAMENT}
      void main() {
        vec3 n = normalize(vN), e = normalize(vE); float face = gl_FrontFacing ? 1.0 : -1.0, a = atan(vP.z, vP.x) + uSeconds * 0.0, y = asin(clamp(vP.y, -1.0, 1.0)), around = max(0.25, cos(y));
        float px = fwidth(y) * 1.1, band = y * 3.2 + 0.5, id = floor(band), q1 = fract(band) - 0.5, many = max(4.0, floor(20.0 * cos((id) / 3.2) + 0.5));
        vec2 q = vec2(fract(a * many / 6.2832 + id * 0.5) - 0.5, q1); float pe = px * 3.2, which = mod(id + 6.0, 3.0);
        float lace = which < 1.0 ? star8(q, 0.034, pe) : which < 2.0 ? diamond(q, 0.036, pe) : looped(q, 0.036, pe); lace = max(lace, line(0.5 - abs(q1), 0.03, pe));
        if (abs(y) > 1.15) lace = 0.0;
        // mottled, as the poem says, and veins of light that wander through the shell
        float spots = sin(vP.x * 9.0 + sin(vP.y * 7.0) * 2.0) * sin(vP.y * 8.0 + sin(vP.z * 9.0) * 2.0), vein = abs(sin(vP.x * 5.0 + sin(vP.y * 6.0 + uSeconds * 0.5) * 1.3 + vP.z * 4.0) + 0.5 * sin(vP.y * 11.0 - vP.x * 7.0));
        float round = max(0.0, dot(n * face, e)), sun = 0.5 + 0.5 * dot(n * face, normalize(vec3(-0.5, 0.75, 0.5)));
        vec3 shell = mix(vec3(0.20, 0.02, 0.09), vec3(0.72, 0.24, 0.03), sun) * (0.80 + 0.22 * spots);
        vec3 c = shell * (0.35 + 0.5 * round) + vec3(1.0, 0.80, 0.40) * lace * (0.22 + 0.55 * sun) + vec3(1.0, 0.26, 0.42) * pow(1.0 - round, 2.5) * 0.7;
        c += vec3(1.0, 0.72, 0.35) * smoothstep(0.10, 0.0, vein) * (0.10 + 0.22 * uCrack) * (1.0 - lace);
        c += vec3(1.0, 0.80, 0.50) * smoothstep(0.11, 0.0, vEdge) * vOpen * 0.95 + vec3(1.0, 0.45, 0.3) * smoothstep(0.35, 0.0, vEdge) * vOpen * 0.4; // light at the broken edges
        if (!gl_FrontFacing) c = mix(vec3(0.62, 0.06, 0.20), vec3(1.0, 0.50, 0.14), round * round) * (0.7 + 0.3 * lace) + vec3(1.0, 0.75, 0.4) * smoothstep(0.08, 0.0, vEdge) * 0.6;
        c *= 0.84; c /= 1.0 + 0.4 * max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, uShine);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return { mesh, u };
}

/** Streaks of light that shoot out of one point, once. For the moments when something breaks. */
function makeShards(many: number) {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1), way = new Float32Array(many * 4);
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  for (let k = 0; k < many; k++) way.set([k * 2.39996, 0.35 + ((k * 0.618) % 1) * 0.65, (k * 0.377) % 1, (k * 0.731) % 1], k * 4);
  g.setAttribute('aWay', new THREE.InstancedBufferAttribute(way, 4));
  g.instanceCount = many;
  const u = { uT: { value: 9 }, uShine: { value: 1 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aWay; uniform float uT; varying vec2 vP; varying float vHue, vGone;
      void main() { float t = uT * (0.7 + 0.6 * aWay.w), far = (1.0 - exp(-t * 1.5)) * 150.0 * aWay.y, len = (2.0 + 30.0 * exp(-t * 1.7)) * (0.5 + aWay.z), wide = 0.35 + 1.1 * aWay.w;
        vec2 d = vec2(cos(aWay.x), sin(aWay.x)), s = vec2(-d.y, d.x), p = d * (far + position.y * len) + s * position.x * wide * (0.5 - position.y);
        vP = position.xy; vHue = aWay.z; vGone = smoothstep(2.4, 0.5, t) * smoothstep(0.0, 0.06, uT);
        vec4 w = modelMatrix * vec4(p, 0.0, 1.0); vGone *= step(0.0, w.y); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uShine; varying vec2 vP; varying float vHue, vGone;
      void main() { vec3 c = vHue < 0.4 ? vec3(1.0, 0.62, 0.18) : vHue < 0.7 ? vec3(0.6, 0.78, 1.0) : vec3(1.0, 0.42, 0.62); gl_FragColor = vec4(c * smoothstep(0.5, 0.0, abs(vP.x)) * smoothstep(-0.5, 0.35, vP.y) * vGone * uShine * 0.8, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return { mesh, u };
}

/** The mottled parts of the egg become the stars. They fly out and stay. */
function makeStars(many: number) {
  const g = new THREE.BufferGeometry(), to = new Float32Array(many * 3), luck = new Float32Array(many);
  for (let k = 0; k < many; k++) { const a = k * 2.39996, r = 24 + 110 * Math.sqrt(((k * 0.618) % 1)); to.set([Math.cos(a) * r * 1.25, 9 + Math.abs(17 + Math.sin(a) * r * 0.75), FAR + 4 + ((k * 0.377) % 1) * 26], k * 3); luck[k] = (k * 0.731) % 1; }
  g.setAttribute('position', new THREE.BufferAttribute(to, 3)); g.setAttribute('aLuck', new THREE.BufferAttribute(luck, 1));
  const u = { uT: { value: 0 }, uShine: { value: 0 }, uSeconds: { value: 0 }, uTall: { value: 720 }, uMiddle: { value: 28 } };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aLuck; uniform float uT, uSeconds, uTall, uMiddle; varying float vL, vS; void main() {
      float t = 1.0 - exp(-uT * (0.7 + aLuck)); vec3 p = mix(vec3(0.0, uMiddle, position.z), position, t); vL = aLuck; vS = 0.7 + 0.3 * sin(uSeconds * (0.8 + aLuck) + aLuck * 40.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); gl_PointSize = uTall * (0.012 + 0.03 * aLuck * aLuck * aLuck) * vS; }`,
    fragmentShader: `uniform float uShine; varying float vL, vS; void main() { vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float s = max(0.0, 1.0 - (q.x + q.y + 7.0 * q.x * q.y)); // four long points
      gl_FragColor = vec4(mix(vec3(1.0, 0.80, 0.48), vec3(0.75, 0.86, 1.0), step(0.5, fract(vL * 7.0))) * s * s * 1.1 * uShine * vS, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh, u };
}

/** What she plays runs up as a string of light, from her to the middle of the sky. */
function makeThreads() {
  const N = 40, all = Array.from({ length: 6 }, () => {
    const g = new THREE.BufferGeometry(), p = new Float32Array((N + 1) * 6), s = new Float32Array((N + 1) * 4), index: number[] = [];
    for (let i = 0; i <= N; i++) { s.set([i / N, -1, i / N, 1], i * 4); if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aAt', new THREE.BufferAttribute(s, 2)); g.setIndex(index);
    const u = { uT: { value: 9 }, uShine: { value: 1 }, uColor: { value: new THREE.Color('#ffcf7a') } };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 aAt; varying vec2 vA; void main() { vA = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT, uShine; uniform vec3 uColor; varying vec2 vA; void main() { float head = uT * 2.4, d = head - vA.x, y = abs(vA.y), s = smoothstep(0.0, 0.03, d) * exp(-max(0.0, d) * 3.2) * (smoothstep(0.35, 0.1, y) + 0.45 * smoothstep(1.0, 0.0, y)); gl_FragColor = vec4(uColor * s * smoothstep(1.3, 0.4, uT) * uShine * 0.95, 1.0); }',
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
    return { mesh, u };
  });
  let turn = 0;
  const COLORS = ['#ffb347', '#ff8fb8', '#8dffd0', '#8fc4ff', '#c9a0ff'];
  return {
    all,
    send(lane: number, x: number, tx: number, ty: number) {
      const s = all[turn++ % all.length], p = s.mesh.geometry.attributes.position as THREE.BufferAttribute, bow = (lane - 2) * 9 + (turn % 2 ? 3 : -3);
      for (let i = 0; i <= N; i++) {
        const t = i / N, e = t * t, cx = x + (tx - x) * e + Math.sin(t * Math.PI) * bow, cy = 1 + (ty - 1) * t ** 1.6 + Math.sin(t * Math.PI) * 5, cz = -0.6 + (FAR + 6) * t ** 1.5, w = 0.16 + t * 1.5;
        p.setXYZ(i * 2, cx - w, cy, cz); p.setXYZ(i * 2 + 1, cx + w, cy, cz);
      }
      p.needsUpdate = true;
      s.u.uT.value = 0; s.u.uColor.value.set(COLORS[((lane % 5) + 5) % 5]);
    },
  };
}

export function makeBirth(): Scene {
  const group = new THREE.Group(), hits = { value: [9, 9, 9, 9] }, sun = makeLight(0, hits), moon = makeLight(1, hits), vault = makeVault(hits), egg = makeEgg(), shards = makeShards(150), stars = makeStars(420), threads = makeThreads(), birds = makeBirds();
  const night = new THREE.Mesh(new THREE.PlaneGeometry(420, 260), new THREE.ShaderMaterial({ // Louhi's darkness, coming out of the mountain ahead
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uT; varying vec2 vP; void main() { float r = length(vP * vec2(0.62, 1.0)); gl_FragColor = vec4(0.004, 0.003, 0.014, smoothstep(uT * 170.0, uT * 60.0 - 20.0, r) * min(0.86, uT * 1.3)); }',
  }));
  night.position.set(0, EYE, -110);
  night.renderOrder = -6;
  night.frustumCulled = false;
  group.add(vault.mesh, night, sun.group, moon.group, egg.mesh, shards.mesh, stars.mesh, birds.group, ...threads.all.map(t => t.mesh));
  let turn = 0, flow = 0, narrow = 1;
  const middle = { x: 0, y: 28 };
  vault.mesh.onBeforeRender = sun.group.children[0].onBeforeRender = (r, _s, camera) => { narrow = Math.min(1, (camera as THREE.PerspectiveCamera).aspect / 1.6); stars.u.uTall.value = r.getDrawingBufferSize(new THREE.Vector2()).y; };
  return {
    group,
    played(lane, x) { hits.value[turn++ % 4] = 0; threads.send(lane, x, middle.x, middle.y); },
    draw({ at, seconds, dt, boom, soft }: Now) {
      group.visible = at > SKY - 12 && at < FADES + 5;
      hits.value = hits.value.map(h => Math.min(9, h + dt));
      if (!group.visible) return;
      const calm = soft ? 0.62 : 1, big = 0.55 + 0.45 * narrow, side = narrow, pulse = soft ? 0 : boom;
      const free = at - BURST, hold = at - HOLD, life = at - LIFTS, climb = at - RISES, holy = at - HEAVEN, gone = ramp(FADES, FADES + 3, at);
      const drawn = holy < 0 ? ramp(0, 3.9, climb) : 0, glory = holy < 0 ? 0 : out(holy / 1.2); // the second climb: the whole sky is drawn back into the sun, and then given back as light
      for (const l of [sun, moon]) { l.u.uSeconds.value = seconds * (soft ? 0.5 : 1); l.u.uRays.value = soft ? 0.6 : 1; }

      // Before the dark: they came down to listen. Then something swallows them.
      night.visible = at < SKY;
      const steal = ramp(SKY - 6, SKY - 0.4, at);
      night.material.uniforms.uT.value = steal;
      if (at < BURST) {
        const come = ramp(SKY - 12, SKY - 7, at) * calm, sink = steal * steal;
        sun.put(-30 * side * (1 - sink * 0.85), lerp(31, -4, sink), FAR, 6.5 * (1 - sink * 0.45), come * (1 - ramp(SKY - 2.2, SKY - 0.5, at)) * 0.85, 0.35 * (1 - steal));
        moon.put(30 * side * (1 - sink * 0.85), lerp(34, -4, sink), FAR, 5.5 * (1 - sink * 0.45), come * (1 - ramp(SKY - 2.6, SKY - 0.9, at)) * 0.85, 0.35 * (1 - steal));
      } else if (life < 0) {
        // Free: out of the mountain, up to the left and to the right. While the world climbs they are drawn into the egg.
        const leap = out(free / 1.05), rise = free / 8, pull = ramp(1.6, 3.8, hold), swell = 1 + 0.035 * pulse, size = lerp(8, 21, leap) * big * swell * (1 + 0.1 * ramp(4, 5, free)) * (1 - pull * 0.72);
        const a = 0.62 - 0.22 * Math.sin(rise * Math.PI), shine = calm * Math.min(1, free * 5) * (1 - ramp(3.3, 3.95, hold));
        middle.y = 28;
        sun.put(lerp(-Math.cos(a) * 66 * side * leap, 0, pull), lerp(lerp(2, 30 + 7 * rise, leap), middle.y, pull), FAR, size, shine, leap);
        moon.put(lerp(Math.cos(a) * 66 * side * leap, 0, pull), lerp(lerp(2, 33 + 7 * rise, leap), middle.y, pull), FAR - 2, size * 0.84, shine, leap);
      } else {
        middle.y = 28 + 4 * ramp(0, 4, climb);
        // The yolk is the sun, and it stands in the middle of the new sky. The white becomes the moon, which comes round it.
        const grow = out(life / 1.4), peak = ramp(4, 4.7, life), a = 2.5 - life * 0.3, far = 40 * out(life / 2.4);
        sun.put(0, middle.y, FAR, (lerp(9, 15.5, grow) + 3.5 * peak - 8 * drawn + 5 * glory) * big * (1 + (0.04 + 0.05 * drawn) * pulse), calm * (1 - gone), grow);
        moon.put(Math.cos(a) * far * 1.35 * side * (1 - drawn), middle.y + 2 + Math.sin(a) * far * 0.62 * (1 - drawn), FAR + 3, (5 + 3.5 * grow) * big, calm * ramp(0.1, 1, life) * (1 - gone) * (1 - ramp(0.8, 1, drawn)) * (holy < 0 ? 1 : ramp(0.2, 1.2, holy)), grow);
      }

      // The egg rises out of the horizon and grows with every bar, and with every bar it breaks a little more.
      egg.mesh.visible = hold >= 0 && life < 3.2;
      if (egg.mesh.visible) {
        const bar = Math.floor(Math.min(3.99, hold)), step = bar + out((Math.min(3.999, hold) - bar) * 2.2), up = out(hold / 1.5), size = (4.5 + step * 2.9) * big;
        egg.mesh.position.set(0, lerp(-14, middle.y, up), FAR + 14);
        egg.mesh.scale.setScalar(size * (1 + 0.03 * pulse));
        egg.mesh.rotation.y = hold * 0.32;
        egg.u.uCrack.value = life >= 0 ? 1 : Math.max(0, (step - 1) / 3);
        egg.u.uBlown.value = Math.max(0, life) * 1.15;
        egg.u.uShine.value = 1 - ramp(1.6, 3, life);
        egg.u.uSeconds.value = seconds;
      }
      const since = holy >= 0 ? (holy < 4 ? holy : holy < 8 ? holy - 4 : holy - 8) : climb >= 0 ? 9 : life >= 4 && life < 8 ? life - 4 : life >= 0 ? life : free;
      shards.mesh.visible = free >= 0 && since < 3.2;
      shards.u.uT.value = since; shards.u.uShine.value = calm;
      shards.mesh.position.set(0, free >= 0 && life < 0 ? 5 : middle.y, FAR + 8);

      // The upper half becomes the sky.
      vault.mesh.visible = life >= 0 && gone < 1;
      flow += dt * (soft ? 0.1 : 0.16 + 0.12 * ramp(4, 5, life) + 0.14 * glory - 0.5 * ramp(0, 0.2, drawn) * (1 - glory));
      vault.u.uFront.value = 6 + 210 * ramp(0, 1, out((holy < 0 ? life : holy) / 2.6)) * Math.min(1, 0.35 + (holy < 0 ? life : holy) * 0.4) * (1 - 0.9 * drawn);
      vault.u.uGlory.value = glory;
      vault.u.uSecond.value = climb >= 0 ? 210 : life < 4 ? 0 : 210 * out((life - 4) / 2.8);
      vault.u.uFlow.value = flow; vault.u.uSeconds.value = seconds; vault.u.uShine.value = calm * Math.min(1, life * 6); vault.u.uAway.value = gone; vault.u.uMiddle.value = middle.y;
      stars.mesh.visible = life >= 0;
      stars.u.uT.value = Math.max(0, life); stars.u.uShine.value = calm * ramp(0, 0.6, life) * (1 - gone); stars.u.uSeconds.value = seconds;
      birds.draw(climb - 1.5, holy < 0 ? 0 : out(holy / 3), calm * (1 - gone), seconds * (soft ? 0.6 : 1), middle.y);
      for (const t of threads.all) { t.u.uT.value += dt; t.mesh.visible = t.u.uT.value < 1.3; t.u.uShine.value = calm; }
    },
  };
}
