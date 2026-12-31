import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAKE, PLACES, STARTS, TAPIO, blend } from '../core/balance.ts';
import type { Scene } from './scene.ts';

// The lake at sunset, painted the way the Finnish painters of the 1890s saw it: fells behind fells, mist, islands with pines and
// a great evening sky. In the 41st poem of the Kalevala the kantele is played and the water comes to listen: the fish lift
// their heads, and Ahto's people rise from the deep. Here they are made of nothing but mist and light.
// Bar 0 of the scene: the water opens. From 9: shoals of light. From 17: the water people rise. 27 to 33: all of it. Then it sinks.
const LONG = 8.6, FROM = STARTS[LAKE], TO = STARTS[TAPIO], BARS = PLACES[LAKE].strips;
const clamp = (n: number) => Math.max(0, Math.min(1, n)), smooth = (a: number, b: number, n: number) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// The painting is made once, piece by piece in the first pictures of the game, while the first page is open. After that it is only looked at.
// It is a part of the round sky: from left to right the angle, from low to high the height of the view.
const WIDE = 1.15, LOW = -0.07, HIGH = 0.45, NEAR_LOW = -0.15, NEAR_HIGH = 0.19, SHORE = -0.02;
const PAINT = `
  varying vec2 vUv; uniform float uNear;
  float hash(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
  const vec2 SUN = vec2(-0.22, 0.082);
  
  // Great banks of cloud with round heads. How dense they are here.
  float bank(vec2 p) {
    vec2 q = p * vec2(5.2, 9.0); q += (vec2(fbm(q * 0.7 + 4.0), fbm(q * 0.7 + 21.0)) - 0.5) * 1.1;
    float puff = fbm(q * 1.25 + 2.0), small = fbm(q * 4.2 + 9.0);
    float right = 0.075 + 0.185 * smoothstep(-0.02, 0.50, p.x) * smoothstep(1.35, 0.7, p.x), left = 0.20 * smoothstep(-0.38, -0.80, p.x);
    float top = max(right, left) + (puff - 0.5) * 0.20 + (small - 0.5) * 0.05, foot = 0.055 + (fbm(vec2(p.x * 5.0, 3.0)) - 0.5) * 0.05;
    return smoothstep(-0.012, 0.045, top - p.y) * smoothstep(foot - 0.02, foot + 0.05, p.y);
  }
  // Long feathers of cloud, high up, that all run towards the sun
  float feather(vec2 p) {
    float d = p.y + 0.09; vec2 q = vec2((p.x + 0.22) / d * 0.62, 1.0 / d * 0.55); q.x += (fbm(q * 0.9) - 0.5) * 1.6;
    float f = fbm(q * vec2(0.9, 2.3) + 5.0) * 0.65 + fbm(q * vec2(2.6, 6.5) + 1.0) * 0.38;
    return smoothstep(0.47, 0.80, f) * smoothstep(0.07, 0.20, p.y);
  }
  // The round heads inside a bank catch the light one by one
  float heads(vec2 p) { vec2 q = p * vec2(10.0, 17.0); q += (vec2(fbm(q * 0.6), fbm(q * 0.6 + 8.0)) - 0.5) * 1.6; return fbm(q) * 0.82 + fbm(q * 2.7 + 5.0) * 0.18; }
  float relief(vec2 p, vec2 to) { float h = heads(p); return (h - heads(p + to * 0.55)) * 2.0 + (h - heads(p + to * 1.4)) * 1.3; }
  vec3 sky(vec2 p) {
    float h = p.y, sun = length((p - SUN) * vec2(1.0, 1.12)), warm = exp(-sun * 2.6);
    vec3 c = mix(vec3(0.98, 0.40, 0.14), vec3(0.86, 0.22, 0.19), smoothstep(-0.02, 0.13, h));
    c = mix(c, vec3(0.42, 0.11, 0.27), smoothstep(0.09, 0.25, h));
    c = mix(c, vec3(0.105, 0.065, 0.26), smoothstep(0.20, 0.44, h));
    c = mix(c, vec3(0.40, 0.13, 0.27), 0.45 * smoothstep(0.25, 1.1, abs(p.x + 0.22)) * smoothstep(0.2, 0.0, h));
    c += vec3(0.95, 0.42, 0.10) * warm * 0.55 + vec3(0.9, 0.55, 0.2) * exp(-sun * 9.0) * 0.38;
    // Rays stand out of the sun, up between the clouds
    vec2 w = p - SUN; float a = atan(w.x, w.y), ray = smoothstep(0.42, 0.78, noise(vec2(a * 7.0, 1.0)) * 0.6 + noise(vec2(a * 19.0, 5.0)) * 0.4);
    c += vec3(0.80, 0.33, 0.13) * ray * exp(-sun * 3.0) * smoothstep(0.03, 0.16, sun) * smoothstep(1.9, 1.1, abs(a)) * 0.42;
    vec2 to = normalize(SUN - p) * 0.016;
    float f = feather(p), fl = clamp((f - feather(p + to)) * 1.6 + 0.42, 0.0, 1.0);
    vec3 fc = mix(vec3(0.30, 0.085, 0.27), mix(vec3(0.98, 0.32, 0.24), vec3(1.0, 0.56, 0.24), warm), fl);
    c = mix(c, fc, f * 0.78);
    float d = bank(p);
    if (d > 0.003) {
      float d1 = bank(p + to), d2 = bank(p + to * 2.6), lit = clamp((d - d1) * 1.1 + (d - d2) * 0.75 + relief(p, to) + 0.24, 0.0, 1.0), edge = d * (1.0 - d) * 4.0;
      vec3 shade = mix(vec3(0.17, 0.075, 0.24), vec3(0.62, 0.17, 0.21), smoothstep(0.24, 0.03, h) * 0.75), gold = mix(vec3(0.98, 0.36, 0.25), vec3(1.0, 0.62, 0.30), exp(-sun * 1.6));
      vec3 b = mix(shade, gold, smoothstep(-0.05, 0.80, lit)) + gold * edge * 0.20 * exp(-sun * 1.2);
      c = mix(c, b, smoothstep(0.0, 0.55, d) * 0.96);
    }
    // The sun itself, soft at its edge, behind a thin veil
    float disc = smoothstep(0.056, 0.049, sun);
    c = mix(c, mix(vec3(1.0, 0.50, 0.16), vec3(1.0, 0.80, 0.42), smoothstep(SUN.y - 0.05, SUN.y + 0.04, h)), disc * (1.0 - 0.55 * smoothstep(0.4, 0.9, noise(vec2(p.x * 9.0, h * 95.0)))));
    c += vec3(1.0, 0.45, 0.12) * exp(-max(0.0, sun - 0.05) * 26.0) * 0.32 * (1.0 - disc);
    return min(c, vec3(1.0, 0.86, 0.62));
  }
  // One row of trees against the light: spruces with ragged sides. y above their ground, tall: the highest. True inside a tree.
  float spruces(float x, float y, float tall, float seed) {
    float in_ = 0.0;
    for (int k = 0; k < 3; k++) {
      float s = 2.6 / tall * (1.0 + float(k) * 0.23), u = x * s + seed + float(k) * 7.7, id = floor(u), r = hash(vec2(id, seed + float(k))), h = tall * (0.35 + 0.65 * r) * (0.55 + 0.45 * noise(vec2(x * 0.16 * s, seed))), t = y / h;
      float half_ = (1.0 - t) * (0.40 + 0.10 * r) * (0.62 + 0.38 * fract(t * 7.0 + r)) + 0.02;
      in_ = max(in_, step(t, 1.0) * step(abs(fract(u) - 0.5 + (r - 0.5) * 0.3), half_));
    }
    return max(in_, step(y, tall * 0.13));
  }
  // A pine: a bare leaning trunk and flat dark crowns
  float pine(vec2 q, float r) {
    q.x -= sin(q.y * 1.6) * (r - 0.5) * 0.22; float in_ = step(abs(q.x), 0.017 - q.y * 0.008) * step(q.y, 0.93) * step(-0.02, q.y);
    for (int k = 0; k < 6; k++) { float f = float(k), a = hash(vec2(f, r * 91.0)), b = hash(vec2(f + 9.0, r * 57.0)); vec2 e = (q - vec2((a - 0.5) * 0.40 * (1.15 - f * 0.12), 0.56 + f * 0.078)) / vec2(0.21 - f * 0.018 + b * 0.05, 0.052 + b * 0.02);
      in_ = max(in_, step(length(e) + (noise(q * 38.0 + r * 50.0) - 0.5) * 0.75, 1.0)); }
    return in_;
  }
  vec3 far(vec2 p) {
    vec3 c = sky(p);
    float x = p.x, y = p.y, sunny = exp(-abs(x - SUN.x) * 2.2);
    vec3 mist = mix(vec3(0.60, 0.20, 0.23), vec3(1.0, 0.40, 0.15), sunny);
    for (int k = 0; k < 7; k++) {
      float f = float(k), n = f / 6.0, seed = f * 13.7 + 3.0;
      // Koli: the farthest fells stand high on the right, the nearer ones are long and low
      float g = mix(0.056, -0.013, pow(n, 0.8)) + mix(0.075, 0.018, n) * (fbm(vec2(x * mix(1.7, 5.5, n) + seed, seed)) - 0.42) + (k < 3 ? 0.052 * exp(-pow((x - 0.44 - f * 0.17) * (3.3 + f), 2.0)) + 0.034 * exp(-pow((x + 0.78 - f * 0.12) * 3.4, 2.0)) : 0.0);
      float tall = mix(0.0018, 0.0155, n * n), in_ = k < 1 ? step(y, g) : spruces(x, y - g, tall, seed);
      if (in_ < 0.5) continue;
      vec3 body = mix(mix(vec3(0.42, 0.135, 0.27), vec3(0.80, 0.25, 0.20), sunny * 0.8), mix(vec3(0.050, 0.032, 0.085), vec3(0.15, 0.045, 0.06), sunny), pow(n, 0.75));
      body *= 0.9 + 0.25 * noise(vec2(x * 60.0, y * 220.0)) * (1.0 - n * 0.5);
      if (k < 6) { float sink = smoothstep(0.004, mix(0.052, 0.022, n), g - y + (fbm(vec2(x * 7.0 + seed, y * 34.0)) - 0.5) * 0.03); body = mix(body, mist, sink * mix(0.80, 0.72, n)); }
      c = mix(c, body, 0.97);
    }
    // Below the farthest shore there is only light on far water
    float shore = SHORE_LINE + (noise(vec2(x * 9.0, 2.0)) - 0.5) * 0.004;
    c = mix(c, mix(vec3(0.55, 0.17, 0.20), vec3(1.0, 0.44, 0.17), sunny), smoothstep(shore + 0.004, shore - 0.002, y));
    return c;
  }
  // Islands and headlands in front, with their own mirror picture in the water. The last number is how solid they are.
  vec4 near(vec2 p) {
    vec4 out_ = vec4(0.0);
    for (int k = 0; k < 8; k++) {
      float f = float(k); vec4 i = k == 0 ? vec4(-0.52, -0.029, 0.13, 0.022) : k == 1 ? vec4(0.30, -0.031, 0.10, 0.026) : k == 2 ? vec4(0.62, -0.036, 0.17, 0.034) : k == 3 ? vec4(-0.33, -0.040, 0.055, 0.044) : k == 4 ? vec4(0.44, -0.050, 0.050, 0.062) : k == 5 ? vec4(-0.74, -0.054, 0.17, 0.070) : k == 6 ? vec4(0.90, -0.062, 0.22, 0.090) : vec4(-1.10, -0.072, 0.24, 0.115);
      float x = p.x - i.x, under = step(p.y, i.y), y = abs(p.y - i.y) * mix(1.0, 1.12, under), depth = f / 7.0;
      if (under > 0.5) x += (noise(vec2(p.x * 40.0, p.y * 420.0)) - 0.5) * 0.012 * (0.3 + y * 14.0);
      float u = x / i.z; if (abs(u) > 1.12) continue;
      float land = i.w * 0.30 * sqrt(max(0.0, 1.0 - u * u)) * (0.7 + 0.6 * noise(vec2(x * 60.0, f)));
      float in_ = step(y, land) * step(abs(u), 1.0);
      if (abs(u) < 0.94) { in_ = max(in_, step(land * 0.5, y) * spruces(x + f, y - land * 0.75, i.w * (0.95 * (1.0 - 0.6 * u * u)), f * 3.1 + 2.0) * step(y, i.w)); }
      for (int j = 0; j < 6; j++) { float a = hash(vec2(float(j) + 3.0, f * 5.0)), b = hash(vec2(float(j) + 31.0, f * 7.0)), px = (float(j) + a) / 6.0 * 1.7 - 0.85; vec2 q = vec2(x - px * i.z, y - land * 0.6) / (i.w * (1.05 + 0.6 * b)); if (abs(q.x) < 0.5 && q.y < 1.12) in_ = max(in_, pine(q, a)); }
      if (in_ < 0.5) continue;
      float sunny = exp(-abs(p.x - SUN.x) * 2.0), s = sign(SUN.x - p.x);
      vec3 body = mix(mix(vec3(0.22, 0.07, 0.15), vec3(0.42, 0.12, 0.12), sunny), vec3(0.030, 0.026, 0.062), smoothstep(0.0, 0.8, depth));
      body += vec3(0.42, 0.14, 0.05) * smoothstep(0.55, 0.9, noise(vec2(p.x * 260.0, p.y * 420.0))) * sunny * 0.35 + vec3(0.30, 0.10, 0.07) * smoothstep(i.w * 0.10, 0.0, y) * (1.0 - under) * 0.6;
      float haze = smoothstep(i.w * 0.55, 0.0, y) * mix(0.38, 0.16, depth) * (1.0 - under);
      body = mix(body, mix(vec3(0.60, 0.20, 0.23), vec3(1.0, 0.40, 0.15), sunny), haze);
      float a = under > 0.5 ? 0.62 * smoothstep(i.w * 1.15, i.w * 0.1, y) : 1.0;
      out_ = vec4(mix(out_.rgb * out_.a, body, a) / max(0.001, mix(out_.a, 1.0, a)), mix(out_.a, 1.0, a));
    }
    return out_;
  }
  void main() {
    vec4 sum = vec4(0.0);
    for (int k = 0; k < 4; k++) {
      vec2 uv = vUv + (vec2(float(k % 2), float(k / 2)) - 0.5) * 0.5 * fwidth(vUv);
      vec4 c = uNear > 0.5 ? near(vec2((uv.x * 2.0 - 1.0) * X_WIDE, mix(N_LOW, N_HIGH, uv.y))) : vec4(far(vec2((uv.x * 2.0 - 1.0) * X_WIDE, mix(Y_LOW, Y_HIGH, uv.y))), 1.0);
      sum += vec4(c.rgb * c.a, c.a);
    }
    sum *= 0.25;
    gl_FragColor = vec4(sqrt(clamp(sum.rgb / max(sum.a, 0.001), 0.0, 1.0)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, sum.a);
  }`.replace(/SHORE_LINE/g, SHORE.toFixed(4)).replace(/X_WIDE/g, WIDE.toFixed(3)).replace(/N_LOW/g, NEAR_LOW.toFixed(3)).replace(/N_HIGH/g, NEAR_HIGH.toFixed(3)).replace(/Y_LOW/g, LOW.toFixed(3)).replace(/Y_HIGH/g, HIGH.toFixed(3));

/** Paints both pictures, a few tiles at a time, so that nothing ever stops. */
function makePainting() {
  const target = (h: number) => { const t = new THREE.WebGLRenderTarget(2560, h, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); t.scissorTest = true; return t; };
  const far = target(576), near = target(384), COLS = 8, all = [far, near].flatMap((t, k) => Array.from({ length: COLS * 2 }, (_, i) => ({ t, k, x: (i % COLS) / COLS, y: Math.floor(i / COLS) / 2 })));
  const paint = new THREE.ShaderMaterial({ uniforms: { uNear: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: PAINT });
  const scene = new THREE.Scene(), camera = new THREE.Camera(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint);
  sheet.frustumCulled = false;
  scene.add(sheet);
  return {
    far: far.texture, near: near.texture, left: () => all.length,
    work(r: THREE.WebGLRenderer, many: number) {
      const before = r.getRenderTarget(), clear = r.autoClear;
      r.autoClear = false;
      for (; many > 0 && all.length; many--) { const { t, k, x, y } = all.shift()!; paint.uniforms.uNear.value = k; t.scissor.set(x * t.width, y * t.height, t.width / COLS, t.height / 2); r.setRenderTarget(t); r.render(scene, camera); }
      r.autoClear = clear;
      r.setRenderTarget(before);
      if (!all.length) paint.dispose();
    },
  };
}
/** Soft noise that repeats, four kinds in one picture, so that the water needs only a few looks at it. */
function ripples() {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, a = 0.5;
    for (const cells of [16, 32, 64]) { const x = i / N * cells, y = j / N * cells, x0 = Math.floor(x), y0 = Math.floor(y), e = (t: number) => t * t * (3 - 2 * t), h = (p: number, q: number) => rnd((p % cells) * 1.7 + (q % cells) * 57.3 + c * 911 + cells * 3), u = e(x - x0), w = e(y - y0); s += a * ((h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u) * (1 - w) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * w); a *= 0.5; }
    d[(j * N + i) * 4 + c] = 255 * s / 0.875;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** The painting, hung up around her. grow: what is near comes nearer while she runs. */
function hang(map: THREE.Texture, low: number, high: number, order: number, waves: THREE.Texture, front: boolean) {
  const u = { uMap: { value: map }, uWaves: { value: waves }, uShow: { value: 0 }, uTime: { value: 0 }, uGrow: { value: 1 } }, g = new THREE.PlaneGeometry(1, 1, 40, 4);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uGrow; varying vec2 vUv; varying float vHigh, vSide; void main() { vUv = uv; float side = position.x * ${(WIDE * 2).toFixed(3)} * uGrow, h = mix(${low.toFixed(3)}, ${high.toFixed(3)}, uv.y) * uGrow, r = sqrt(1.0 - h * h); vHigh = h; vSide = side;
      gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + vec3(sin(side) * r, h, -cos(side) * r) * 200.0, 1.0); }`,
    fragmentShader: `uniform sampler2D uMap, uWaves; uniform float uShow, uTime; varying vec2 vUv; varying float vHigh, vSide;
      void main() {
        vec4 c = texture2D(uMap, vUv); c.rgb *= c.rgb;
        ${front ? 'if (c.a < 0.01) discard;' : `
        // Mist moves slowly between the fells
        float m = texture2D(uWaves, vec2(vSide * 0.20 + uTime * 0.0016, vHigh * 0.9)).r * texture2D(uWaves, vec2(vSide * 0.11 - uTime * 0.0011, vHigh * 1.7 + 0.4)).g;
        c.rgb = mix(c.rgb, mix(vec3(0.62, 0.21, 0.24), vec3(1.0, 0.42, 0.17), exp(-abs(vSide + 0.22) * 2.2)), smoothstep(0.20, 0.42, m) * smoothstep(0.075, 0.015, vHigh) * 0.62);`}
        gl_FragColor = vec4(c.rgb, c.a * uShow);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return { mesh, u };
}

/** The water itself. It mirrors the painting, and near her one looks down into the deep. */
function makeWater(map: THREE.Texture, waves: THREE.Texture) {
  const u = { uMap: { value: map }, uWaves: { value: waves }, uTime: { value: 0 }, uDrift: { value: 0 }, uShore: { value: new THREE.Vector2() }, uAlive: { value: 0 }, uBoom: { value: 0 }, uSoft: { value: 1 }, uShow: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 300, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.012, -136), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D uMap, uWaves; uniform float uTime, uDrift, uAlive, uBoom, uSoft, uShow; uniform vec2 uShore; varying vec3 vP;
      void main() {
        vec2 q = vec2(vP.x, vP.z - uDrift);
        vec4 wide = texture2D(uWaves, q * 0.0105);
        float edge = (wide.r - 0.5) * 24.0 + (wide.g - 0.5) * 7.0; // the shore is a soft, uneven line
        float there = smoothstep(uShore.x + 9.0, uShore.x - 5.0, vP.z + edge) * smoothstep(uShore.y - 17.0, uShore.y + 17.0, vP.z + edge * 0.5);
        vec3 look = vP - cameraPosition; float far = length(look);
        there = max(there, smoothstep(48.0, 88.0, far + edge) * uShow); // far away there is always the great lake
        if (there < 0.004) discard;
        float calm = 1.0 / (1.0 + far * 0.03); look /= far;
        // Long slow swell, and small ripples that lie flat towards the horizon
        vec4 a = texture2D(uWaves, q * vec2(0.017, 0.034) + vec2(uTime * 0.007, uTime * 0.011)), b = texture2D(uWaves, q * vec2(0.055, 0.125) + vec2(-uTime * 0.013, uTime * 0.021));
        vec2 tilt = (a.xy - 0.5) * 0.14 * (0.22 + 0.78 * calm) + (b.xy - 0.5) * 0.24 * calm * smoothstep(110.0, 25.0, far);
        vec3 way = reflect(look, normalize(vec3(tilt.x, 1.0, tilt.y * 1.5))); way.y = abs(way.y);
        float side = atan(way.x, -way.z), mirror = 0.13 + 0.87 * pow(1.0 - clamp(dot(-look, normalize(vec3(tilt.x, 1.0, tilt.y))), 0.0, 1.0), 2.4);
        // The painting upside down: fells, clouds and the sun lie in the water
        float high = way.y - 0.038;
        vec3 sky = texture2D(uMap, vec2(side / ${(WIDE * 2).toFixed(3)} + 0.5, (min(high, 0.44) - (${LOW.toFixed(3)})) / ${(HIGH - LOW).toFixed(3)}), 2.2).rgb; sky *= sky; sky = mix(sky, vec3(0.075, 0.06, 0.24), smoothstep(0.30, 0.75, high)); sky *= 0.94;
        // The deep: indigo, with a green light that breathes in it
        float veins = 1.0 - abs(a.b * b.b * 4.0 - 1.0); veins = pow(max(0.0, veins), 7.0) * smoothstep(5.0, 10.0, abs(vP.x));
        vec3 deep = mix(vec3(0.016, 0.022, 0.095), vec3(0.030, 0.095, 0.19), wide.b) + vec3(0.02, 0.26, 0.28) * veins * (0.25 + 0.6 * uAlive) * (0.8 + 0.3 * uBoom);
        vec3 c = mix(deep, sky, mirror);
        // The road of the sun, broad and broken into thousands of small lights
        float ray = atan(look.x, -look.z) + 0.22 + tilt.x * 1.2, road = exp(-ray * ray * mix(70.0, 26.0, calm)), quiet = smoothstep(3.0, 9.0, abs(vP.x) + far * 0.10);
        float fine = texture2D(uWaves, q * vec2(0.10, 0.33) + vec2(uTime * 0.03, uTime * 0.05)).a, glint = smoothstep(0.52, 0.72, fine * 0.72 + b.a * 0.34);
        c += vec3(1.0, 0.44, 0.13) * road * (0.16 + 1.05 * glint * uSoft) * (0.30 + 0.70 * mirror) * (0.35 + 0.65 * quiet);
        // Far away the water is only light under mist
        float sunny = exp(-abs(atan(look.x, -look.z) + 0.22) * 2.2);
        c = mix(c, mix(vec3(0.55, 0.17, 0.20), vec3(1.0, 0.44, 0.17), sunny), smoothstep(70.0, 270.0, far) * 0.72);
        c = min(c, vec3(1.0, 0.74, 0.46));
        gl_FragColor = vec4(c, there);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 0.5;
  mesh.frustumCulled = false;
  return { mesh, u };
}

/** Flat pictures on the water, all in one draw: kind 0 is a ring that spreads, kind 1 a fish of light under the surface. */
function makeTraces(n: number) {
  const g = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  g.index = flat.index; g.setAttribute('position', flat.attributes.position); g.setAttribute('uv', flat.attributes.uv);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), more = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  g.setAttribute('aPlace', place); g.setAttribute('aMore', more); g.setAttribute('aTint', tint);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aPlace, aMore; attribute vec3 aTint; varying vec2 vUv; varying vec4 vMore; varying vec3 vTint;
      void main() { vUv = uv * 2.0 - 1.0; vMore = aMore; vTint = aTint; float c = cos(aPlace.w), s = sin(aPlace.w); vec2 p = position.xz * aPlace.z * (aMore.x > 0.5 ? vec2(0.55, 1.0) : vec2(1.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(aPlace.x + p.x * c + p.y * s, 0.02, aPlace.y - p.x * s + p.y * c, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vMore; varying vec3 vTint;
      void main() { float a;
        if (vMore.x < 0.5) { float r = length(vUv), wave = 0.5 + 0.5 * cos((r - 0.86) * 26.0); a = wave * wave * smoothstep(0.98, 0.84, r) * smoothstep(0.25, 0.9, r); }
        else { // the head is at the far end, the tail beats
          float y = vUv.y, x = vUv.x - sin(y * 2.6 - vMore.z) * 0.16 * (0.75 - y) * 0.6, half_ = 0.30 * sqrt(max(0.0, 1.0 - pow((y - 0.22) / 0.62, 2.0)));
          float body = smoothstep(0.10, -0.12, abs(x) - half_), tail = smoothstep(0.08, -0.05, abs(x) - (-0.36 - y) * 0.75) * step(y, -0.34) * smoothstep(-0.86, -0.7, y);
          a = max(body, tail * 0.7) * 0.8 + exp(-dot(vUv * vec2(1.5, 1.0), vUv * vec2(1.5, 1.0)) * 4.0) * 0.3; a *= smoothstep(1.0, 0.8, length(vUv)); }
        gl_FragColor = vec4(vTint * a * vMore.y, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.7;
  let used = 0;
  return {
    mesh, clear() { used = 0; },
    put(kind: number, x: number, z: number, size: number, turn: number, light: number, beat: number, c: THREE.Color) { if (used >= n) return; place.setXYZW(used, x, z, size, turn); more.setXYZW(used, kind, light, beat, 0); tint.setXYZ(used++, c.r, c.g, c.b); },
    done() { g.instanceCount = used; place.needsUpdate = more.needsUpdate = tint.needsUpdate = true; mesh.visible = used > 0; },
  };
}

/** One of the water people, drawn with some thousand fine threads of light that fade out at their ends: a long robe that runs
 *  into the water, hair and veil in the evening wind, the head bowed to listen. No face and no arms: they are mist. */
function figure(seed: number, bow: number) {
  const W = 512, H = 768, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W; c.height = H;
  let n = seed;
  const r = () => rnd(n++ * 0.731 + seed), X = (x: number) => W * (0.64 + x * 1.4), Y = (y: number) => H * (0.985 - y * 0.95);
  g.globalCompositeOperation = 'lighter';
  /** A thread through points: it begins softly and is gone before its end. */
  const flow = (p: [number, number][], wide: number, light: number, end = 1) => {
    const q = p[p.length - 1], s = g.createLinearGradient(X(p[0][0]), Y(p[0][1]), X(q[0]), Y(q[1]));
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.07, `rgba(255,255,255,${light})`); s.addColorStop(0.45 * end, `rgba(255,255,255,${light * 0.7})`); s.addColorStop(end, 'rgba(255,255,255,0)');
    g.strokeStyle = s; g.lineWidth = wide; g.beginPath(); g.moveTo(X(p[0][0]), Y(p[0][1]));
    for (let k = 1; k < p.length - 1; k++) { const e = k === p.length - 2 ? p[k + 1] : [(p[k][0] + p[k + 1][0]) / 2, (p[k][1] + p[k + 1][1]) / 2]; g.quadraticCurveTo(X(p[k][0]), Y(p[k][1]), X(e[0]), Y(e[1])); }
    g.stroke();
  };
  const glow = (x: number, y: number, rx: number, ry: number, turn: number, light: number) => { g.save(); g.translate(X(x), Y(y)); g.rotate(turn); g.scale(rx * H, ry * H); const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, `rgba(255,255,255,${light})`); s.addColorStop(0.55, `rgba(255,255,255,${light * 0.7})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  const hx = 0.012 + bow * 0.026, hy = 0.884 - bow * 0.016;
  glow(-0.01, 0.62, 0.075, 0.26, 0.04, 0.10); // a breath of mist inside the robe
  // The robe falls in folds: many threads lie close together, with air between
  for (let k = 0; k < 520; k++) {
    const fold = Math.floor(r() * 15) / 14, t = clamp(fold + (r() - 0.5) * 0.075), b = (1 - t) ** 2, w = (r() - 0.5) * 0.02;
    flow([[-0.026 + t * 0.040, 0.835], [-0.052 + t * 0.082, 0.785], [-0.046 + t * 0.078, 0.66], [-0.056 + t * 0.098, 0.50], [-0.090 - b * 0.05 + t * 0.165 + w, 0.28], [-0.135 - b * 0.17 + t * 0.225 + w, 0.10], [-0.17 - b * 0.25 + t * 0.30 + w, 0.0]], 0.7 + r() * 1.2, 0.010 + r() ** 5 * 0.16, 0.6 + r() * 0.4);
  }
  glow(hx, hy, 0.024, 0.034, 0.25 + bow * 0.35, 0.55);
  for (let k = 0; k < 40; k++) { const t = r(); flow([[hx - 0.012 + t * 0.018, hy], [-0.010 + t * 0.018, 0.84], [-0.030 + t * 0.050, 0.79], [-0.04 + t * 0.07, 0.70]], 1.3, 0.09); }
  // Hair and veil: from the crown over the back, and far away with the wind
  for (let k = 0; k < 520; k++) {
    const t = r(), s = Math.floor(r() * 11) / 10 + (r() - 0.5) * 0.06, w = (r() - 0.5) * 0.016, wave = Math.sin(s * 9 + seed) * 0.018;
    flow([[hx + 0.016 - t * 0.026, hy + 0.030 - t * 0.003], [hx - 0.024 - t * 0.010, hy + 0.027 - t * 0.02], [hx - 0.044 - s * 0.016, hy - 0.045], [-0.066 - s * 0.045 + w, 0.745 - (1 - s) * 0.05], [-0.105 - s * 0.10 + w, 0.62 + s * 0.05 + wave], [-0.150 - s * 0.16 + w, 0.50 + s * 0.13 - wave], [-0.175 - s * 0.24, 0.36 + s * 0.27 + wave]], 0.6 + r() * 1.0, 0.010 + r() ** 5 * 0.17, 0.35 + r() * 0.65);
  }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}
function makePeople(waves: THREE.Texture) {
  const u = { uTime: { value: 0 }, uLight: { value: 0 }, uWaves: { value: waves } }, looks = [figure(3, 0.5), figure(71, 1)];
  const both = mergeGeometries([new THREE.PlaneGeometry(0.667, 1).translate(0, 0.5, 0), new THREE.PlaneGeometry(0.667, 1).scale(1, -0.8, 1).translate(0, -0.4, 0)])!; // and her mirror picture
  const near = [[0, -23, -52, 21, 17], [1, 24, -54, 23, 18.5], [1, -36, -70, 18, 20.5], [0, 38, -72, 19, 21.5], [0, -14.5, -78, 13, 23], [1, 17, -80, 13, 24]].map(([look, x, z, tall, comes], k) => {
    const m = new THREE.Mesh(both, new THREE.ShaderMaterial({
      uniforms: { ...u, uMap: { value: looks[look] }, uUp: { value: 0 }, uSeed: { value: k * 3.7 }, uFar: { value: clamp((-z - 50) / 40) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying float vY; void main() { vUv = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap, uWaves; uniform float uTime, uLight, uUp, uSeed, uFar; varying vec2 vUv; varying float vY;
        void main() {
          float under = step(vY, 0.0), loose = smoothstep(0.75, 0.0, vUv.y); vec2 p = vUv;
          p.x += sin(vUv.y * 9.0 - uTime * 0.8 + uSeed) * 0.010 * loose + under * sin(vUv.y * 120.0 + uTime * 2.0) * 0.006;
          float grown = 1.0 - uUp; p.y += grown * 0.55; if (p.y > 0.995) discard;
          float a = texture2D(uMap, p).r, run = texture2D(uWaves, vec2(p.x * 0.9 + uSeed, p.y * 0.35 + uTime * 0.022)).r;
          if (a < 0.01) discard;
          a = 1.0 - exp(-a * 1.6);
          vec3 c = mix(vec3(0.16, 0.62, 0.70), vec3(0.78, 0.46, 0.66), smoothstep(0.10, 0.62, p.y + (run - 0.5) * 0.3)); // sea green below, rose where the evening touches her, gold on the hair
          c = mix(c, vec3(1.0, 0.72, 0.46), smoothstep(0.66, 0.94, p.y) * 0.75) * (0.60 + 0.50 * a) * (0.72 + 0.5 * smoothstep(0.4, 0.7, run) + 0.16 * uLight);
          c = mix(min(c, vec3(0.98, 0.86, 0.80)), vec3(0.95, 0.42, 0.28), uFar * 0.35);
          a *= smoothstep(0.0, 0.10, vUv.y + under * 0.06) * smoothstep(0.0, 0.6, uUp) * mix(1.0, 0.30 * smoothstep(0.8, 0.1, vUv.y), under) * (0.92 - 0.22 * uFar);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }));
    m.position.set(x, 0, z); m.scale.set(x < 0 ? tall : -tall, tall, tall); m.renderOrder = 0.65 - k * 0.001; m.frustumCulled = false;
    return { m, x, z, tall, comes };
  });
  return { near, u };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const petals = (x: number, y: number, z: number, s: number) => [0, 1].flatMap(ring => Array.from({ length: 7 - ring * 2 }, (_, k) => new THREE.SphereGeometry(1, 6, 4).scale(s * 0.2, s * 0.09, s * 0.5).translate(0, 0, s * 0.42).rotateX(-0.35 - ring * 0.55).rotateY(k / (7 - ring * 2) * 6.283 + ring).translate(x, y, z)));
const together = (all: THREE.BufferGeometry[]) => mergeGeometries(all.map(g => { const s = g.index ? g.toNonIndexed() : g; s.deleteAttribute('uv'); return s; }))!;
/** A perch that leaps, the fish of every Finnish lake: a high back with dark bars, a spiny fin on it, and red fins below. The head looks to -z. */
function makeLeaper() {
  const c = (x: string) => new THREE.Color(x), back = c('#4f6a3c'), side = c('#c9b45a'), belly = c('#fbeed2'), bar = c('#26382c'), red = c('#f0602c'), spine = c('#7d8a5c'), col = c('#000000');
  const body = new THREE.SphereGeometry(1, 12, 24).rotateX(Math.PI / 2), p = body.attributes.position, tint = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), slim = z > 0 ? 1 - 0.3 * z : 1 - 0.3 * z * z, up = y > 0 ? 0.37 - 0.05 * z : 0.27; // highest just behind the head
    p.setXYZ(i, x * 0.17 * slim, y * up * slim, z);
    col.copy(side).lerp(y > 0 ? back : belly, Math.min(1, Math.abs(y) / Math.max(0.05, Math.hypot(x, y)) * 1.15)).lerp(bar, z > -0.5 && z < 0.85 && y > -0.25 ? Math.max(0, Math.sin(z * 15 + 1)) * 0.7 : 0).toArray(tint, i * 3);
  }
  body.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  body.computeVertexNormals();
  const fin = (tone: THREE.Color, pts: number[][]) => { const g = new THREE.BufferGeometry().setFromPoints(pts.map(q => v(q[0], q[1], q[2]))); g.computeVertexNormals(); return g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(() => tone.toArray()), 3)); };
  const crest = [0.3, 0.36, 0.35, 0.29, 0.2].flatMap((h, k) => [[0, 0.2, -0.46 + k * 0.13], [0, 0.3 + h, -0.36 + k * 0.14], [0, 0.2, -0.24 + k * 0.13]]); // spine by spine
  const pair = (s: number) => [fin(red, [[s * 0.06, -0.2, -0.3], [s * 0.2, -0.48, -0.02], [s * 0.05, -0.22, -0.08]]), fin(c('#e0a050'), [[s * 0.15, -0.04, -0.44], [s * 0.34, -0.14, -0.12], [s * 0.15, -0.14, -0.36]]), new THREE.OctahedronGeometry(0.045).translate(s * 0.105, 0.07, -0.76)];
  return together([body, fin(spine, crest), fin(spine, [[0, 0.17, 0.3], [0, 0.42, 0.44], [0, 0.1, 0.68]]), fin(red, [[0, -0.14, 0.32], [0, -0.42, 0.56], [0, -0.08, 0.66]]),
    fin(red, [[0, 0.05, 0.86], [0, 0.31, 1.32], [0, 0, 1.16], [0, -0.05, 0.86], [0, 0.05, 0.86], [0, 0, 1.16], [0, -0.05, 0.86], [0, 0, 1.16], [0, -0.31, 1.3]]), ...[-1, 1].flatMap(pair).map(g => g.attributes.color ? g : g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.012), 3)))]);
}

const LILY_PAD = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 1, 0.22, 6.06, false); s.lineTo(0, 0); return new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2); })();
const ROSE = new THREE.Color('#ffb08a'), FISH = ['#2fd6c4', '#59b4ff', '#ffb066', '#c08cff'].map(c => new THREE.Color(c)), LIGHT = ['#ffd9c4', '#9fe8e0', '#d9b8ff', '#ffc6d8'].map(c => new THREE.Color(c));

export function makeLake(): Scene {
  const group = new THREE.Group(), painting = makePainting(), waves = ripples(), behind = hang(painting.far, LOW, HIGH, -9, waves, false), front = hang(painting.near, NEAR_LOW, NEAR_HIGH, 0.6, waves, true), water = makeWater(painting.far, waves), traces = makeTraces(80), people = makePeople(waves);
  group.add(behind.mesh, front.mesh, water.mesh, traces.mesh, ...people.near.map(p => p.m));
  behind.mesh.onBeforeRender = r => { if (painting.left()) painting.work(r as THREE.WebGLRenderer, 1); };
  const dummy = new THREE.Object3D(), tone = new THREE.Color();
  dummy.rotation.order = 'YXZ';
  const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, order: number) => { const p = new THREE.InstancedMesh(g, m, n); p.frustumCulled = false; p.renderOrder = order; group.add(p); return p; };
  const PADS = 110, BLOOMS = 28, PERCH = 8;
  const pads = many(LILY_PAD, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#0c1f22', transparent: true, depthWrite: false }), PADS, 0.8);
  const blooms = many(together(petals(0, 0.06, 0, 1)), new THREE.MeshLambertMaterial({ color: '#f3b6c6', emissive: '#6a2f48' }), BLOOMS, 1);
  const perch = many(makeLeaper(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2c2436', side: THREE.DoubleSide }), PERCH, 1);
  for (let k = 0; k < PADS; k++) pads.setColorAt(k, tone.set('#2f6a58').lerp(new THREE.Color(k % 5 ? '#4d8f62' : '#a86a58'), rnd(k + 3) * 0.8));
  for (let k = 0; k < PERCH; k++) perch.setColorAt(k, tone.set('#ffffff').lerp(FISH[k % FISH.length], 0.12));

  type Ring = { x: number; far: number; age: number; size: number; light: number; c: THREE.Color };
  let rings: Ring[] = [], drift = 0, before = 0, near = 0, first = true; // near: how much of the lake is under her feet
  const ring = (x: number, z: number, size: number, light: number, c: THREE.Color) => { if (rings.length < 24) rings.push({ x, far: z - drift, age: 0, size, light, c }); };
  const wasUp = Array<number>(PERCH).fill(0);
  return {
    group,
    // The answer to a string opens outside the way, so nothing lies between her and the next notes
    played(lane) { if (group.visible && near > 0.5) { const s = lane === 2 ? (rings.length % 2 ? 1 : -1) : Math.sign(lane - 2); ring(s * (11 + rnd(drift + lane) * 9), -10 - rnd(drift * 1.7) * 22, 9, 0.5, LIGHT[lane % 4]); } },
    draw({ at, seconds, dt, boom, soft, zOf }) {
      const seen = at > FROM - 10 && at < TO + 5, bar = at - FROM;
      group.visible = seen || painting.left() > 0 || first;
      if (!group.visible) return;
      const show = seen ? smooth(-7, 1, bar) * (1 - smooth(BARS - 3, BARS + 2.5, bar)) : 0;
      behind.mesh.visible = true;
      for (const m of [front.mesh, water.mesh, traces.mesh, pads, blooms, perch, ...people.near.map(p => p.m)]) m.visible = seen || first; // in the very first picture everything is there once, so nothing has to be prepared later
      first = false;
      behind.u.uShow.value = front.u.uShow.value = show; behind.u.uTime.value = seconds;
      behind.u.uGrow.value = 1; front.u.uGrow.value = 0.94 + 0.30 * smooth(-8, BARS + 4, bar);
      if (!seen) return;
      const w = blend(at), here = (w.from === LAKE ? 1 - w.t : 0) + (w.to === LAKE ? w.t : 0), alive = smooth(6, 16, bar) * here, high = smooth(26, 29, bar) * (1 - smooth(BARS - 2, BARS + 1.5, bar)), calm = soft ? 0.5 : 1;
      near = here;
      drift = at * LONG;
      const step = Math.abs(at - before) > 1 ? 0 : dt;
      before = at;
      water.u.uShow.value = show; water.u.uTime.value = seconds; water.u.uDrift.value = drift; water.u.uShore.value.set(zOf(FROM), zOf(TO)); water.u.uAlive.value = alive; water.u.uBoom.value = boom; water.u.uSoft.value = calm;

      // Pads and flowers lie in groups left and right of the way
      const LENGTH = 104, wrap = (n: number) => ((n % LENGTH) + LENGTH) % LENGTH, inside = (z: number) => { const b = at - z / LONG; return smooth(FROM - 0.5, FROM + 1.5, b) * (1 - smooth(TO - 3, TO - 1, b)); };
      let used = 0;
      for (let k = 0; k < PADS; k++) {
        const g = Math.floor(k / 6), s = g % 2 ? 1 : -1, a = rnd(k) * 6.283, r = Math.sqrt(rnd(k + 60)) * 3, z = -LENGTH + 10 + wrap(rnd(g + 9) * LENGTH + Math.sin(a) * r * 1.4 + drift), x = s * (8.4 + rnd(g + 31) ** 1.5 * 17 + Math.cos(a) * r), t = inside(z) * smooth(-94, -70, z), n = (0.4 + rnd(k + 5) * 0.55) * t;
        dummy.position.set(x, 0.03 + Math.sin(seconds * 0.8 + k) * 0.004, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(Math.max(0.0001, n)); dummy.updateMatrix(); pads.setMatrixAt(k, dummy.matrix);
        if (k % 4 === 0 && used < BLOOMS) { dummy.position.y = 0.07; dummy.scale.setScalar(Math.max(0.0001, n * 0.62 * (0.75 + 0.25 * alive + boom * 0.05))); dummy.updateMatrix(); blooms.setMatrixAt(used++, dummy.matrix); }
      }
      blooms.count = used;
      pads.instanceMatrix.needsUpdate = blooms.instanceMatrix.needsUpdate = true;

      traces.clear();
      // Shoals of light swim with her under the surface
      for (let k = 0; k < 48 && alive > 0.01; k++) {
        const shoal = k % 6, s = shoal % 2 ? 1 : -1, a = rnd(k + 200) * 6.283, t = seconds * (0.1 + shoal * 0.013) + shoal * 1.9, x = s * (10.4 + shoal * 1.6 + Math.sin(t) * 2.8) + Math.cos(a) * 1.7, z = -7 - shoal * 5.5 + Math.sin(t * 1.7) * 5 + Math.sin(a) * 3.4, turn = -Math.cos(t) * s * 0.55 + Math.sin(seconds + k) * 0.08;
        traces.put(1, x, z, 1.25 + rnd(k + 7) * 0.8, turn, (0.26 + 0.16 * high) * alive * calm * inside(z), seconds * (6 + rnd(k) * 3) + k, FISH[shoal % 4]);
      }
      rings = rings.filter(r => {
        r.age += step / 2.4;
        const z = r.far + drift;
        if (r.age < 1 && z < 9) traces.put(0, r.x, z, r.size * (0.15 + 1.1 * Math.sqrt(r.age)), 0, r.light * (1 - r.age) ** 1.6 * calm * here, 0, r.c);
        return r.age < 1 && z < 9;
      });

      // Perch leap in short arcs beside the path: first one by one, at the height of it all of them, on the beat
      used = 0;
      for (let k = 0; k < PERCH; k++) {
        const every = high > 0.5 ? 2 : 4, begin = k / PERCH * every, turn = bar - begin, t = (((turn % every) + every) % every) / 1.15, s = k % 2 ? 1 : -1, on = bar > 9 && bar < BARS - 1 && (high > 0.5 || (k < 4 && bar > 9 + k * 2)), n = Math.floor(turn / every);
        if (!on || t >= 1) { wasUp[k] = 0; continue; }
        const x0 = s * (9.5 + rnd(k + n * 3) * 7), z0 = -9 - rnd(k + n * 5) * 17, tall = 2 + rnd(k + n) * 1.3 + high * 0.9, far = t - 0.5, x = x0 + s * far * 4.4, z = z0 - far * 5, y = Math.sin(t * Math.PI) * tall - 0.25; // outward and away, so one sees its side
        if (!wasUp[k]) { wasUp[k] = 1; ring(x0 - s * 2.2, z0 + 2.5, 5, 0.42, ROSE); }
        if (t > 0.9 && wasUp[k] === 1) { wasUp[k] = 2; ring(x0 + s * 2.2, z0 - 2.5, 7, 0.5, ROSE); }
        dummy.position.set(x, y, z); dummy.rotation.set(Math.atan2(Math.cos(t * Math.PI) * Math.PI * tall, 6.7), s * -0.72, Math.sin(t * 6 + k) * 0.2); dummy.scale.setScalar(0.85 + rnd(k) * 0.35); dummy.updateMatrix(); perch.setMatrixAt(used, dummy.matrix); perch.setColorAt(used++, tone.set('#ffffff').lerp(FISH[k % FISH.length], 0.12));
      }
      perch.count = used; perch.visible = used > 0; perch.instanceMatrix.needsUpdate = true;

      // The water people: they grow out of the lake as mist does, and sink back into it
      people.u.uTime.value = seconds; people.u.uLight.value = (0.4 + 0.6 * high) * calm;
      people.near.forEach(({ m, comes }, k) => {
        const up = smooth(comes, comes + 7, bar) * (1 - smooth(BARS - 3 + (k % 3) * 0.4, BARS + 0.6, bar));
        m.visible = up > 0.005;
        m.material.uniforms.uUp.value = up;
      });
      traces.done();
    },
  };
}
