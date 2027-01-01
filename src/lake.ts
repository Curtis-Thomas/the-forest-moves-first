import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAKE, PLACES, STARTS, TAPIO, blend } from '../core/balance.ts';
import type { Scene } from './scene.ts';

// The lake at sunset, painted the way the Finnish painters of the 1890s saw it: fells behind fells, mist, islands with pines and
// a great evening sky. In the 41st poem of the Kalevala the kantele is played and all that lives in the water comes to listen.
// Bar 0 of the scene: the water opens. From 4: a pair of loons swims along with their young. From 9: a goldeneye with her brood, perch and
// dragonflies, and one light after the other on the far shore. 27 to 33: the whole lake sparkles. Then the birds fall behind.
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
  const N = 256, d = new Uint8Array(N * N * 4), SIZES = [16, 32, 64];
  for (let c = 0; c < 4; c++) { const nets = SIZES.map(cells => Float64Array.from({ length: cells * cells }, (_, k) => rnd((k % cells) * 1.7 + Math.floor(k / cells) * 57.3 + c * 911 + cells * 3))); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, a = 0.5;
    for (let n = 0; n < 3; n++) { const cells = SIZES[n], net = nets[n]; const x = i / N * cells, y = j / N * cells, x0 = Math.floor(x), y0 = Math.floor(y), e = (t: number) => t * t * (3 - 2 * t), h = (p: number, q: number) => net[(q % cells) * cells + p % cells], u = e(x - x0), w = e(y - y0); s += a * ((h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u) * (1 - w) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * w); a *= 0.5; }
    d[(j * N + i) * 4 + c] = 255 * s / 0.875;
  } }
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

/** Flat pictures on the water, all in one draw: kind 0 is a ring that spreads, kind 1 the soft wake behind a bird that swims. */
function makeTraces(n: number) {
  const g = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  g.index = flat.index; g.setAttribute('position', flat.attributes.position); g.setAttribute('uv', flat.attributes.uv);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), more = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  g.setAttribute('aPlace', place); g.setAttribute('aMore', more); g.setAttribute('aTint', tint);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aPlace, aMore; attribute vec3 aTint; varying vec2 vUv; varying vec4 vMore; varying vec3 vTint;
      void main() { vUv = uv * 2.0 - 1.0; vMore = aMore; vTint = aTint; float c = cos(aPlace.w), s = sin(aPlace.w); vec2 p = position.xz * aPlace.z * (aMore.x > 0.5 ? vec2(0.8, 1.0) : vec2(1.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(aPlace.x + p.x * c + p.y * s, 0.02, aPlace.y - p.x * s + p.y * c, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vMore; varying vec3 vTint;
      void main() { float a;
        if (vMore.x < 0.5) { float r = length(vUv), wave = 0.5 + 0.5 * cos((r - 0.86) * 26.0); a = wave * wave * smoothstep(0.98, 0.84, r) * smoothstep(0.25, 0.9, r); }
        else { // two long lines that open behind the bird, and small waves between them
          float back = clamp((1.0 - vUv.y) * 0.5, 0.0, 1.0), x = abs(vUv.x), arm = 0.05 + back * 0.80, d = (x - arm) / (0.035 + back * 0.09);
          a = (exp(-d * d) + 0.30 * step(x, arm) * (0.5 + 0.5 * sin(back * 34.0 - vMore.z))) * pow(1.0 - back, 1.6) * smoothstep(0.0, 0.10, back) * smoothstep(1.0, 0.9, x); }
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

/** What people have built on the far shore: a red sauna with smoke from its chimney, a jetty with a rowing boat, and candle lights here and there.
 *  It hangs where the islands of the painting hang, all in one draw. */
const LAMPS: [number, number][] = [[-0.505, -0.028], [0.245, -0.030], [-0.335, -0.039], [0.615, -0.035], [-0.655, -0.052], [0.205, -0.031], [-0.455, -0.028], [0.545, -0.035]];
function makeShoreLife(waves: THREE.Texture) {
  const u = { uWaves: { value: waves }, uTime: { value: 0 }, uShow: { value: 0 }, uGrow: { value: 1 }, uBar: { value: 0 }, uBeat: { value: 0 } };
  const patch = (x0: number, y0: number, x1: number, y1: number, x: number, y: number, kind: number) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), n = Array.from({ length: 4 }, () => [x, y, kind]).flat(); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g.setAttribute('aAt', new THREE.Float32BufferAttribute(n, 3)); };
  const mesh = new THREE.Mesh(mergeGeometries([patch(-9, -7, 14, 7, 0.355, -0.041, 0), patch(-2, 7, 7, 18, 0.355, -0.041, 0), ...LAMPS.map(([x, y], k) => patch(-2, -5, 2, 2.6, x, y, k + 1))])!, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aAt; uniform float uGrow; varying vec2 vP; varying float vKind; void main() { vP = position.xy; vKind = aAt.z; vec2 a = (aAt.xy + position.xy * 0.01) * uGrow; float r = sqrt(1.0 - a.y * a.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + vec3(sin(a.x) * r, a.y, -cos(a.x) * r) * 199.0, 1.0); }`,
    fragmentShader: `uniform sampler2D uWaves; uniform float uTime, uShow, uBar, uBeat; varying vec2 vP; varying float vKind;
      float w; // as wide as one point of the screen
      float box(vec2 p, vec2 a, vec2 b) { vec2 q = smoothstep(a - w, a + w, p) * smoothstep(b + w, b - w, p); return q.x * q.y; }
      vec4 things(vec2 p) {
        vec4 c = vec4(0.0); float a;
        #define LAY(k, much) a = much; c = vec4(mix(c.rgb, k, a), max(c.a, a))
        float land = 0.75 * sqrt(max(0.0, 1.0 - pow((p.x + 1.2) / 7.6, 2.0))) * (0.8 + 0.5 * texture2D(uWaves, vec2(p.x * 0.05, 0.3)).r);
        LAY(vec3(0.055, 0.030, 0.050), smoothstep(land + w, land - w, p.y) * step(abs(p.x + 1.2), 7.6) * step(-0.2, p.y));
        // The jetty on its posts, and the boat beside it
        LAY(vec3(0.10, 0.045, 0.05), box(vec2(mod(p.x, 1.5), p.y), vec2(0.6, -0.2), vec2(0.85, 0.7)) * box(p, vec2(3.4, -1.0), vec2(9.2, 2.0)));
        LAY(mix(vec3(0.20, 0.09, 0.08), vec3(0.62, 0.27, 0.15), smoothstep(0.65, 0.95, p.y)), box(p, vec2(2.6, 0.62), vec2(9.4, 0.98)));
        vec2 b = p - vec2(11.7, 0.10 + 0.06 * sin(uTime * 1.3)); float e = b.x / 2.0, rim = 0.62 + 0.42 * e * e, keel = -0.15 + 0.75 * pow(abs(e), 3.0);
        LAY(mix(vec3(0.16, 0.055, 0.05), vec3(0.72, 0.30, 0.13), smoothstep(rim - 0.30, rim - 0.12, b.y)), step(abs(e), 1.0) * smoothstep(rim + w, rim - w, b.y) * smoothstep(keel - w, keel + w, b.y));
        // The sauna: red logs, white corners, a dark roof
        LAY(vec3(0.17, 0.09, 0.09), box(p, vec2(1.0, 4.6), vec2(1.75, 6.5)));
        LAY(vec3(0.50, 0.050, 0.030) * (0.78 + 0.30 * smoothstep(0.1, 0.4, fract(p.y * 2.2))), box(p, vec2(-3.4, 0.45), vec2(2.7, 3.7)));
        LAY(vec3(0.80, 0.50, 0.38), box(vec2(abs(p.x + 0.35), p.y), vec2(2.78, 0.45), vec2(3.05, 3.7)));
        LAY(vec3(0.80, 0.50, 0.38), box(p, vec2(-2.45, 1.45), vec2(-0.55, 3.0)) + box(p, vec2(0.35, 0.45), vec2(1.75, 3.0)));
        LAY(vec3(1.0, 0.60, 0.17) * (0.92 + 0.10 * uBeat), box(vec2(abs(p.x + 1.5), abs(p.y - 2.22)), vec2(0.08, 0.06), vec2(0.72, 0.58)));
        LAY(vec3(0.24, 0.035, 0.03), box(p, vec2(0.55, 0.45), vec2(1.55, 2.8)));
        float up = (p.y - 3.45) / 1.75, half_ = 3.75 - up * 0.75;
        LAY(mix(vec3(0.085, 0.04, 0.065), vec3(0.42, 0.16, 0.14), smoothstep(0.80, 1.0, up)), smoothstep(half_ + w, half_ - w, abs(p.x + 0.35)) * box(p, vec2(-9.0, 3.45), vec2(9.0, 5.2)));
        return c;
      }
      void main() {
        w = fwidth(vP.x) * 0.6; vec4 c;
        if (vKind < 0.5) {
          vec2 p = vP; float under = step(p.y, 0.0);
          if (under > 0.5) p = vec2(p.x + (texture2D(uWaves, vec2(p.x * 0.03, p.y * 0.21 + uTime * 0.03)).r - 0.5) * (0.5 - p.y * 0.30), -p.y * 1.05);
          c = things(p); c.a *= mix(1.0, 0.62 * smoothstep(6.5, 0.0, p.y), under);
          // Smoke rises straight up in the still evening, and leans a little when it is high
          float h = p.y - 6.4, x = p.x - 1.38 - 0.018 * h * h - (texture2D(uWaves, vec2(0.2, h * 0.018 - uTime * 0.012)).g - 0.5) * h * 0.55, wide = 0.32 + h * 0.13, m = texture2D(uWaves, vec2(x * 0.045, h * 0.03 - uTime * 0.022)).b;
          float s = (1.0 - under) * smoothstep(0.0, 0.5, h) * smoothstep(12.0, 2.0, h) * exp(-x * x / (wide * wide)) * smoothstep(0.15, 0.70, m) * 0.85;
          c = vec4(mix(c.rgb * c.a, vec3(1.0, 0.62, 0.52), s) / max(0.001, mix(c.a, 1.0, s)), mix(c.a, 1.0, s));
          vec2 g = (vP - vec2(-1.5, 2.2)) * vec2(1.0, 1.2); float glow = 0.42 * exp(-dot(g, g) * 0.16) * (0.9 + 0.2 * uBeat);
          c = vec4(mix(c.rgb, vec3(1.0, 0.55, 0.18), glow * 0.6), max(c.a, glow * 0.7));
        } else {
          // A candle, and its long trembling picture in the water
          float on = smoothstep(7.0 + vKind * 1.9, 8.5 + vKind * 1.9, uBar), d = length(vP - vec2(0.0, 0.55)), y = -vP.y, x = vP.x + (texture2D(uWaves, vec2(vKind * 0.3, vP.y * 0.16 + uTime * 0.04)).r - 0.5) * 1.1 * step(0.0, y);
          float a = smoothstep(0.34, 0.16, d) + 0.55 * exp(-d * d * 1.7) + step(0.0, y) * exp(-x * x * 9.0) * exp(-y * 0.55) * 0.75;
          c = vec4(mix(vec3(1.0, 0.50, 0.14), vec3(1.0, 0.86, 0.52), smoothstep(0.5, 0.1, d)), min(1.0, a) * on * (0.88 + 0.10 * sin(uTime * 2.3 + vKind * 5.0) + 0.12 * uBeat) * smoothstep(2.0, 1.5, abs(vP.x)) * smoothstep(5.0, 3.5, y));
        }
        gl_FragColor = vec4(c.rgb, c.a * uShow);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 0.61;
  return { mesh, u };
}

/** Sparks of evening sun on the water. They pass by with the lake. At the high point there are many more, and they rise and dance. */
function makeSparks(n: number) {
  const u = { uTime: { value: 0 }, uDrift: { value: 0 }, uMuch: { value: 0 }, uHigh: { value: 0 }, uBoom: { value: 0 }, uShore: { value: new THREE.Vector2() }, uTall: { value: 720 } }, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => rnd(k * 1.31 + 400)), 3));
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uDrift, uMuch, uHigh, uBoom, uTall; uniform vec2 uShore; varying float vA; varying vec3 vC;
      void main() { vec3 s = position; float own = fract(s.x * 71.0 + s.y * 13.0), z = -84.0 + mod(s.y * 92.0 + uDrift, 92.0), x = (s.x < 0.5 ? -1.0 : 1.0) * (6.5 + pow(abs(s.x * 2.0 - 1.0), 1.25) * 48.0);
        float up = uHigh * own * own * 3.4 * (0.75 + 0.25 * sin(uTime * 1.1 + own * 40.0));
        vec4 e = modelViewMatrix * vec4(x + sin(uTime * 0.7 + own * 30.0) * up * 0.2, 0.10 + up, z, 1.0); gl_Position = projectionMatrix * e;
        float blink = pow(0.5 + 0.5 * sin(uTime * (1.2 + own * 1.6) + own * 90.0), 5.0);
        vA = step(s.z, uMuch) * blink * (0.75 + 0.35 * uBoom) * smoothstep(-84.0, -66.0, z) * smoothstep(uShore.x + 2.0, uShore.x - 8.0, z) * smoothstep(uShore.y + 9.0, uShore.y + 20.0, z);
        vC = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.84, 0.62), own); gl_PointSize = vA < 0.01 ? 0.0 : clamp((0.45 + 0.5 * own) * uTall / -e.z, 4.0, uTall * 0.05); }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main() { vec2 p = abs(gl_PointCoord * 2.0 - 1.0); float d = length(p), a = exp(-d * d * 22.0) + 0.6 * smoothstep(1.0, 0.0, d) * exp(-min(p.x, p.y) * 22.0); gl_FragColor = vec4(vC * a * vA, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 1.1;
  return { mesh, u };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const petals = (x: number, y: number, z: number, s: number) => [0, 1].flatMap(ring => Array.from({ length: 7 - ring * 2 }, (_, k) => new THREE.SphereGeometry(1, 6, 4).scale(s * 0.2, s * 0.09, s * 0.5).translate(0, 0, s * 0.42).rotateX(-0.35 - ring * 0.55).rotateY(k / (7 - ring * 2) * 6.283 + ring).translate(x, y, z)));
const together = (all: THREE.BufferGeometry[]) => mergeGeometries(all.map(g => { const s = g.index ? g.toNonIndexed() : g; s.deleteAttribute('uv'); return s; }))!;
/** A perch that leaps, the fish of every Finnish lake: a high back with dark bars, a spiny fin on it, and red fins below. The head looks to -z. */
function makeLeaper() {
  const c = (x: string) => new THREE.Color(x), back = c('#7f9a52'), side = c('#ecd272'), belly = c('#fff6e0'), bar = c('#40583c'), red = c('#ff7038'), spine = c('#a8b478'), col = c('#000000');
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

// The birds of the lake, the head towards -z and the water at y = 0
type Tone = (x: number, y: number, z: number) => string;
const COL = new THREE.Color();
const tinted = (g: THREE.BufferGeometry, tone: Tone) => { const p = g.attributes.position; return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => COL.set(tone(p.getX(i), p.getY(i), p.getZ(i))).toArray()).flat(), 3)); };
const egg = (rx: number, ry: number, rz: number, y: number, z: number, tone: Tone, fine = 10) => { const g = new THREE.SphereGeometry(1, fine, Math.round(fine * 0.75)).rotateX(Math.PI / 2).scale(rx, ry, rz); return tinted(g.translate(0, y, z), tone); };
/** The body lies low in the water and runs up into a pointed tail. */
const hull = (rx: number, ry: number, rz: number, y: number, tail: number, tone: Tone, fine = 14) => {
  const g = new THREE.SphereGeometry(1, fine, Math.round(fine * 0.75)).rotateX(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), t = Math.max(0, z); p.setXYZ(i, p.getX(i) * rx * (1 - 0.35 * t * t), y + p.getY(i) * ry * (1 - 0.3 * t) + t ** 3 * tail, z * rz * (1 + 0.12 * t)); }
  g.computeVertexNormals();
  return tinted(g, tone);
};
const neck = (pts: number[][], from: number, to: number, tone: Tone) => {
  const line = new THREE.CatmullRomCurve3(pts.map(q => v(q[0], q[1], q[2]))), g = new THREE.TubeGeometry(line, 7, 1, 9), p = g.attributes.position, o = v(0, 0, 0);
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 10) / 7, k = from + (to - from) * t; line.getPointAt(t, o); p.setXYZ(i, o.x + (p.getX(i) - o.x) * k, o.y + (p.getY(i) - o.y) * k, o.z + (p.getZ(i) - o.z) * k); }
  return tinted(g, tone);
};
const bill = (r: number, long: number, y: number, z: number, c: string) => tinted(new THREE.ConeGeometry(r, long, 6).rotateX(-Math.PI / 2 - 0.08).translate(0, y, z - long / 2), () => c);
const eyes = (x: number, y: number, z: number, r: number, c: string) => [-1, 1].flatMap(s => [tinted(new THREE.SphereGeometry(r, 7, 5).translate(s * x, y, z), () => c), tinted(new THREE.SphereGeometry(r * 0.55, 6, 4).translate(s * (x + r * 0.62), y, z - r * 0.2), () => '#120d14')]);
export const LIFE = {
  /** Kuikka, the black throated loon: silver head, black throat, and white windows on a black back. */
  LOON: together([
    hull(0.36, 0.3, 1, 0.1, 0.12, (x, y, z) => (y < 0.12 || z < -0.72 ? '#fff4e6' : y > 0.17 && z > -0.55 && z < 0.42 && Math.abs(x) > 0.13 && Math.sin(z * 24) > 0.25 ? '#fbf3ea' : '#2b2a38'), 20),
    neck([[0, 0.16, -0.72], [0, 0.42, -0.86], [0, 0.7, -0.82], [0, 0.9, -0.86]], 0.2, 0.125, (x, y, z) => (y < 0.34 ? '#fff4e6' : z < -0.88 && y < 0.8 ? '#23202e' : Math.abs(x) > 0.08 && y < 0.62 ? '#efe6e2' : '#a9a6b4')),
    egg(0.135, 0.14, 0.2, 0.95, -0.92, (_, y) => (y < 0.88 ? '#6a6675' : '#bcb8c4')), bill(0.045, 0.34, 0.93, -1.07, '#2c2a36'), ...eyes(0.108, 0.985, -0.99, 0.036, '#c8442c')]),
  /** Telkkä, the common goldeneye, a mother: a round brown head, a white collar, golden eyes. */
  DUCK: together([
    hull(0.36, 0.33, 0.74, 0.14, 0.16, (x, y, z) => (z < -0.5 ? '#efe4dc' : Math.abs(x) > 0.25 && y > 0.1 && y < 0.3 && z > -0.1 && z < 0.4 ? '#fff6ea' : y > 0.34 ? '#75707e' : '#a49ca4')),
    neck([[0, 0.24, -0.46], [0, 0.44, -0.54], [0, 0.6, -0.55]], 0.2, 0.15, (_, y) => (y < 0.46 ? '#fff6ea' : '#8a4d30')),
    egg(0.2, 0.21, 0.235, 0.72, -0.58, (_, y) => (y < 0.62 ? '#7a4128' : '#9c5a38')), bill(0.075, 0.24, 0.67, -0.76, '#4a4048'), ...eyes(0.16, 0.76, -0.68, 0.045, '#ffd23e')]),
  /** A young one in its down. */
  CHICK: together([
    hull(0.24, 0.24, 0.38, 0.1, 0.1, (_, y) => (y < 0.12 ? '#fbeacb' : '#a8805c'), 10), egg(0.165, 0.165, 0.175, 0.42, -0.27, (x, y) => (y < 0.4 && Math.abs(x) > 0.06 ? '#fff2d8' : '#8d6546'), 8), bill(0.045, 0.13, 0.39, -0.41, '#55423c'), ...eyes(0.125, 0.455, -0.36, 0.03, '#1c1418')]),
  /** Sudenkorento, a dragonfly: blue as the evening, with four wings like glass. */
  FLY: together([
    egg(0.075, 0.075, 0.13, 0, -0.16, () => '#3f9fd0', 8), egg(0.032, 0.032, 0.42, 0, 0.32, (_x, _y, z) => (Math.sin(z * 30) > 0.2 ? '#57c4e4' : '#2a6fa8'), 8), egg(0.1, 0.075, 0.07, 0.02, -0.31, () => '#7fe0d0', 8),
    ...[-1, 1].flatMap(s => [-0.2, -0.05].map((z, k) => { const a: [number, number, number][] = [[0, 0.04, z], [s * 0.36, 0.1, z - 0.1 + k * 0.1], [s * 0.72, 0.16, z - 0.09 + k * 0.17], [s * 0.7, 0.15, z + 0.04 + k * 0.17], [s * 0.34, 0.1, z + 0.09 + k * 0.1]], g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3, 0, 3, 4].map(i => v(...a[i]))); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [0, 1, 0]).flat(), 3)); return tinted(g, () => '#ffeedd'); }))]),
};
/** Where a bird is, bar by bar: from far ahead she comes nearer, because she swims more slowly than one walks, and at the end she is passed. */
const along = (keys: number[][], bar: number) => { let k = 1; while (k < keys.length - 1 && bar > keys[k][0]) k++; const [a, y] = keys[k - 1], [b, z] = keys[k]; return y + (z - y) * (bar - a) / (b - a); };
const LOONS = [[3, -88], [13, -38], [31, -20], [34.5, 6]], DUCKS = [[8, -88], [18, -32], [30.5, -19], [34, 7]];

const LILY_PAD = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 1, 0.22, 6.06, false); s.lineTo(0, 0); return new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2); })();
const ROSE = new THREE.Color('#ffb08a'), FISH = ['#2fd6c4', '#59b4ff', '#ffb066', '#c08cff'].map(c => new THREE.Color(c)), LIGHT = ['#ffd9c4', '#9fe8e0', '#d9b8ff', '#ffc6d8'].map(c => new THREE.Color(c));

export function makeLake(): Scene {
  const group = new THREE.Group(), painting = makePainting(), waves = ripples(), behind = hang(painting.far, LOW, HIGH, -9, waves, false), front = hang(painting.near, NEAR_LOW, NEAR_HIGH, 0.6, waves, true), water = makeWater(painting.far, waves), traces = makeTraces(48), shore = makeShoreLife(waves), sparks = makeSparks(360);
  group.add(behind.mesh, front.mesh, water.mesh, traces.mesh, shore.mesh, sparks.mesh);
  behind.mesh.onBeforeRender = r => { if (painting.left()) painting.work(r as THREE.WebGLRenderer, 1); };
  const dummy = new THREE.Object3D(), tone = new THREE.Color();
  dummy.rotation.order = 'YXZ';
  const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, order: number) => { const p = new THREE.InstancedMesh(g, m, n); p.frustumCulled = false; p.renderOrder = order; group.add(p); return p; };
  const PADS = 110, BLOOMS = 28, PERCH = 8, FLIES = 7;
  const pads = many(LILY_PAD, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#0c1f22', transparent: true, depthWrite: false }), PADS, 0.8);
  const blooms = many(together(petals(0, 0.06, 0, 1)), new THREE.MeshLambertMaterial({ color: '#f3b6c6', emissive: '#6a2f48' }), BLOOMS, 1);
  const perch = many(makeLeaper(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4e4038', side: THREE.DoubleSide }), PERCH, 1);
  const feathers = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#33262c' }), loons = many(LIFE.LOON, feathers, 3, 1), ducks = many(LIFE.DUCK, feathers, 4, 1);
  const flies = many(LIFE.FLY, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3a3a44', side: THREE.DoubleSide }), FLIES, 1);
  for (let k = 0; k < PADS; k++) pads.setColorAt(k, tone.set('#2f6a58').lerp(new THREE.Color(k % 5 ? '#4d8f62' : '#a86a58'), rnd(k + 3) * 0.8));
  for (let k = 0; k < PERCH; k++) perch.setColorAt(k, tone.set('#ffffff').lerp(FISH[k % FISH.length], 0.12));

  type Ring = { x: number; far: number; age: number; size: number; light: number; c: THREE.Color };
  let rings: Ring[] = [], drift = 0, before = 0, near = 0, nod = 0, dived = 0, first = true; // near: how much of the lake is under her feet
  const ring = (x: number, z: number, size: number, light: number, c: THREE.Color) => { if (rings.length < 24) rings.push({ x, far: z - drift, age: 0, size, light, c }); };
  const wasUp = Array<number>(PERCH).fill(0);
  return {
    group,
    // The answer to a string opens outside the way, so nothing lies between her and the next notes
    played(lane) { if (group.visible && near > 0.5) { nod = 1; const s = lane === 4 ? (rings.length % 2 ? 1 : -1) : Math.sign(lane - 4); ring(s * (11 + rnd(drift + lane) * 9), -10 - rnd(drift * 1.7) * 22, 9, 0.5, LIGHT[lane % 4]); } },
    draw({ at, seconds, dt, boom, soft, zOf }) {
      const seen = at > FROM - 10 && at < TO + 5, bar = at - FROM;
      group.visible = seen || painting.left() > 0 || first;
      if (!group.visible) return;
      const show = seen ? smooth(-7, 1, bar) * (1 - smooth(BARS - 3, BARS + 2.5, bar)) : 0;
      behind.mesh.visible = true;
      for (const m of [front.mesh, water.mesh, traces.mesh, pads, blooms, perch, shore.mesh, sparks.mesh, loons, ducks, flies]) m.visible = seen || first; // in the very first picture everything is there once, so nothing has to be prepared later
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
      nod = Math.max(0, nod - step * 2.2);
      // The birds swim along in a soft line, the young ones in the wake of the old. behind: how many bars later one comes by
      const swim = (m: THREE.InstancedMesh, n: number, keys: number[][], x0: number, behind: number, aside: number, size: number, seed: number, down = 0) => {
        const way = (b: number) => x0 + Math.sign(x0) * 3.6 * Math.sin(b * 0.62 + seed), b = bar - behind, x = way(b) + aside, z = along(keys, b) + behind * LONG, e = 0.3, turn = Math.atan2(-(way(b + e) - way(b - e)), LONG * 2 * e - (along(keys, b + e) - along(keys, b - e)));
        const on = bar > keys[0][0] && bar < BARS - 1 && z < 9, lively = nod * Math.sin((1 - nod) * Math.PI) * 0.16 * calm;
        dummy.position.set(x, Math.sin(seconds * 1.7 + behind * 9 + seed) * 0.035 * size + lively * size - down * 1.5 * size, z); dummy.rotation.set(Math.sin(seconds * 1.3 + behind * 7) * 0.03 + lively * 0.8 - Math.min(1, down * 3) * 0.7, turn, 0); dummy.scale.setScalar(on ? size : 0.0001); dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix);
        if (on && down < 0.3) { const long = size * 3.6; traces.put(1, x + Math.sin(turn) * long * 0.42, z + Math.cos(turn) * long * 0.42, long, turn, 0.34 * calm * here * smooth(-80, -55, z) * (1 - down * 3), seconds * 4, ROSE); }
        return [x, z];
      };
      // Every eight bars one of the loons dives for a while, and comes up again
      const under = ((bar % 8) + 8) % 8, down = bar > 13 && bar < 27 ? smooth(4, 4.35, under) * (1 - smooth(5.6, 5.95, under)) : 0;
      swim(loons, 0, LOONS, -19.5, 0, 0, 1.75, 0.4);
      const [lx, lz] = swim(loons, 1, LOONS, -19.5, 0.34, -3.4, 1.62, 0.4, down);
      if ((down > 0.5 ? 1 : 0) !== dived) { dived = down > 0.5 ? 1 : 0; if (step) ring(lx, lz, 7, 0.45, ROSE); }
      swim(loons, 2, LOONS, -19.5, 0.5, 2.3, 1.4, 0.4); // in September the young ones are nearly grown
      swim(ducks, 0, DUCKS, 19, 0, 0, 1.75, 2.1);
      for (let k = 1; k < 4; k++) swim(ducks, k, DUCKS, 19, 0.12 + k * 0.2, Math.sin(k * 2.3) * 0.6, 1.36 + (k % 3) * 0.06, 2.1);
      for (const m of [loons, ducks]) m.instanceMatrix.needsUpdate = true;
      loons.visible = bar > 3 && bar < BARS - 1; ducks.visible = bar > 8 && bar < BARS - 1;

      // Dragonflies stand in the air over the lilies, and dart to the next flower on the beat
      flies.visible = alive > 0.01;
      for (let k = 0; k < FLIES && flies.visible; k++) {
        const g = k * 2 + (k % 2), s = g % 2 ? 1 : -1, b = bar * 1.5 + k * 0.37, n = Math.floor(b), t = smooth(0.72, 1, b - n), spot = (i: number) => [(rnd(i * 3.1 + k) - 0.5) * 5, 1 + rnd(i * 5.3 + k) * 1.1, (rnd(i * 7.7 + k) - 0.5) * 6], p = spot(n), q = spot(n + 1);
        const z = -LENGTH + 10 + wrap(rnd(g + 9) * LENGTH + drift) + p[2] + (q[2] - p[2]) * t, x = s * (8.9 + rnd(g + 31) ** 1.5 * 17) + p[0] + (q[0] - p[0]) * t;
        dummy.position.set(x, p[1] + (q[1] - p[1]) * t + Math.sin(seconds * 2.4 + k) * 0.08, z); dummy.rotation.set(0, Math.atan2(p[0] - q[0], p[2] - q[2]), 0); dummy.scale.set(1, 0.8 + 1.1 * Math.sin(seconds * 34 + k * 2), 1).multiplyScalar(Math.max(0.0001, alive * inside(z))); dummy.updateMatrix(); flies.setMatrixAt(k, dummy.matrix);
      }
      flies.instanceMatrix.needsUpdate = true;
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
        const x0 = s * (9.5 + rnd(k + n * 3) * 5), z0 = -9 - rnd(k + n * 5) * 17, tall = 2 + rnd(k + n) * 1.3 + high * 0.9, far = t - 0.5, x = x0 + s * far * 4.4, z = z0 - far * 5, y = Math.sin(t * Math.PI) * tall - 0.25; // outward and away, so one sees its side
        if (!wasUp[k]) { wasUp[k] = 1; ring(x0 - s * 2.2, z0 + 2.5, 5, 0.42, ROSE); }
        if (t > 0.9 && wasUp[k] === 1) { wasUp[k] = 2; ring(x0 + s * 2.2, z0 - 2.5, 7, 0.5, ROSE); }
        dummy.position.set(x, y, z); dummy.rotation.set(Math.atan2(Math.cos(t * Math.PI) * Math.PI * tall, 6.7), s * -0.72, Math.sin(t * 6 + k) * 0.2); dummy.scale.setScalar(0.85 + rnd(k) * 0.35); dummy.updateMatrix(); perch.setMatrixAt(used, dummy.matrix); perch.setColorAt(used++, tone.set('#ffffff').lerp(FISH[k % FISH.length], 0.12));
      }
      perch.count = used; perch.visible = used > 0; perch.instanceMatrix.needsUpdate = true;

      const f = shore.u; f.uTime.value = seconds; f.uShow.value = show; f.uGrow.value = front.u.uGrow.value; f.uBar.value = bar; f.uBeat.value = boom * calm;
      const k = sparks.u; k.uTime.value = seconds; k.uDrift.value = drift; k.uMuch.value = (0.26 * alive + 0.74 * high) * (soft ? 0.6 : 1); k.uHigh.value = high; k.uBoom.value = boom * calm; k.uShore.value.set(zOf(FROM), zOf(TO)); k.uTall.value = innerHeight * Math.min(2, devicePixelRatio);
      traces.done();
    },
  };
}
