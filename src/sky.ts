import * as THREE from 'three';

const SMALL = 0.55; // how much smaller the open sky is painted
/** One big sky: a glow at the horizon, the low sun, fells, stars and the northern lights.
 *  At the climax the northern lights themselves bloom. uOpen: how much of that is there. uPower: 0.35 a held breath, 1 full, 1.4 the peak.
 *  uBurst: seconds since the explosion that uncovers it. uFlare: seconds since the last great cymbal. */
export function makeSky() {
  const u = {
    uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunHigh: { value: 0.2 },
    uStars: { value: 0 }, uAurora: { value: 0 }, uOpen: { value: 0 }, uFlare: { value: 99 }, uBurst: { value: 99 }, uPower: { value: 1 }, uFlow: { value: 0 }, uTime: { value: 0 }, uBeat: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', // behind everything
    fragmentShader: `
      varying vec3 vWay; uniform vec3 uTop, uLow, uSun; uniform float uSunHigh, uStars, uAurora, uOpen, uTime, uBeat, uFlare, uBurst, uPower, uFlow;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      // The colours of the lights, round and round: green, turquoise, blue, violet, magenta, rose gold
      const vec3 HUES[6] = vec3[6](vec3(0.03, 0.72, 0.30), vec3(0.02, 0.60, 0.62), vec3(0.05, 0.16, 0.85), vec3(0.32, 0.05, 0.82), vec3(0.90, 0.05, 0.50), vec3(1.0, 0.42, 0.12));
      vec3 hues(float t) { float s = fract(t) * 6.0, f = fract(s); int i = int(s) % 6; return mix(HUES[i], HUES[(i + 1) % 6], f * f * (3.0 - 2.0 * f)); }
      // One curtain rolled up into a flower. Like the real lights: a clear lower edge, and fine rays that reach outward from it and fade.
      vec3 curtain(float a, float l, float many, float dense, float flow, float seed, float calm) {
        float petal = cos(a * many), n = noise(vec2(petal * 0.9 + seed, l * 1.3 - flow * 0.35)), m = noise(vec2(petal * 1.7 + n * 1.5 + seed, l * 2.6 - flow * 0.7));
        float way = l * dense - flow - petal * (0.16 + 0.2 * n) + n * 0.9 + m * 0.3, x = fract(way), band = way - x, wide = min(fwidth(way), 0.4);
        float edge = smoothstep(0.0, 0.07 + wide, x) * (exp(-x * 6.5) + 0.22 * exp(-x * 2.4)) * smoothstep(1.0, 0.85, x);
        float ray = noise(vec2(petal * 9.0 + n * 3.0, band * 5.0 + flow * 0.5)), fine = noise(vec2(petal * 26.0 + m * 4.0, band * 9.0 - flow * 0.8));
        float hue = mix(band * 0.167 + seed * 0.13 - flow * 0.02 + m * 0.16 + x * 0.5, 0.36 + m * 0.16 + x * 0.14, calm);
        return hues(hue) * edge * (0.25 + 1.5 * ray * ray + 0.9 * fine * ray) * (0.35 + 1.1 * m);
      }
      void main() {
        vec3 w = normalize(vWay); float side = atan(w.x, -w.z), high = w.y;
        vec3 c = mix(uLow, uTop, pow(clamp(high * 2.6, 0.0, 1.0), 0.7));
        float away = length(vec2(side + 0.22, (high - uSunHigh) * 1.15));
        c += uSun * (smoothstep(0.075, 0.062, away) * 0.6 + exp(-away * 5.5) * 0.28);
        // Long thin evening clouds
        float cloud = smoothstep(0.52, 0.85, noise(vec2(side * 3.0 + uTime * 0.01, high * 26.0))) * smoothstep(0.02, 0.12, high) * smoothstep(0.5, 0.2, high);
        c = mix(c, mix(uLow, vec3(1.0), 0.25), cloud * 0.35 * (1.0 - uStars));
        vec2 cell = vec2(side * 60.0, high * 70.0); float star = hash(floor(cell));
        c += uStars * step(0.975, star) * smoothstep(0.22, 0.03, length(fract(cell) - 0.5)) * (0.55 + 0.45 * sin(uTime * 1.3 + star * 900.0)) * smoothstep(0.04, 0.2, high);
        // Revontulet: slow curtains with soft upright rays, green below and violet above. However they overlap, they never burn out.
        if (uAurora > 0.004) {
          vec3 veils = vec3(0.0);
          for (int k = 0; k < 3; k++) {
            float f = float(k), fold = noise(vec2(side * 1.9 + f * 7.0 + uTime * 0.025, uTime * 0.05 + f)) + 0.4 * noise(vec2(side * 5.2 - uTime * 0.05, f * 3.0 + uTime * 0.03));
            float up = high - 0.055 - f * 0.085 - fold * 0.115;
            if (up < 0.0) continue;
            float near = noise(vec2(side * 24.0 + fold * 14.0 + f * 20.0, uTime * 0.2)), wide = noise(vec2(side * 3.1 - uTime * 0.06, f * 5.0 + uTime * 0.04));
            float veil = smoothstep(0.0, 0.03, up) * exp(-up * (15.0 - 8.0 * near)) * (0.55 + 0.45 * near) * (0.25 + 1.0 * wide);
            veils += veil * mix(vec3(0.01, 0.78, 0.34), vec3(0.36, 0.08, 0.86), smoothstep(0.03, 0.2, up));
          }
          veils *= uAurora * (1.0 + uBeat * 0.02);
          c += veils * 0.95 / (1.0 + 1.1 * max(veils.r, max(veils.g, veils.b)));
        }
        // Fells behind fells, the nearer ones with spruces on them, and mist between, down to where the ground is lost in the same mist
        if (high < -0.052) c = uLow * 0.92; // hidden under the ground
        else if (high < 0.12) {
          vec3 mist = uLow * 0.92, dark = mix(uLow, uTop, 0.62);
          for (int k = 0; k < 4; k++) {
            float f = float(k), n = f / 3.0, ridge = mix(0.056, -0.022, n) + mix(0.040, 0.020, n) * (noise(vec2(side * (2.3 + f * 1.3) + f * 7.0 + 4.0, 1.0 + f)) - 0.3) + mix(0.012, 0.005, n) * noise(vec2(side * (9.0 + f * 5.0), 3.0 + f));
            float sink = smoothstep(0.0, mix(0.060, 0.032, n), ridge - high);
            // Two rows of spruces, tall and small, in groups with gaps between
            if (k > 0) { float tall = (0.0016 + 0.0026 * f) * (0.35 + 0.9 * noise(vec2(side * 17.0, f + 5.0))), u = side * (210.0 - f * 32.0), w = u * 1.37 + 0.4, a = hash(vec2(floor(u), f)), b = hash(vec2(floor(w), f + 9.0));
              ridge += tall * max((0.35 + a) * max(0.0, 1.0 - 2.2 * abs(fract(u) - 0.35 - 0.3 * b)), (0.3 + b) * max(0.0, 1.0 - 2.2 * abs(fract(w) - 0.35 - 0.3 * a))); }
            float over = high - ridge;
            c = mix(c, mix(mix(c, dark * mix(0.92, 0.55, n), mix(0.62, 0.80, n)), mist, sink * 0.92), smoothstep(0.0012, -0.0012, over));
          }
          c = mix(mist, c, smoothstep(-0.052, -0.020, high));
        }
        // The climax: the northern lights bloom, fold upon fold, and stream out of one point towards her. Below the horizon it is still water.
        if (uOpen > 0.002) {
          float water = step(high, 0.0), h = abs(high), s = side + water * (sin(h * 95.0 - uTime * 1.1 + sin(side * 7.0) * 1.5) + 0.6 * sin(h * 210.0 + uTime * 1.7 + side * 12.0)) * 0.005;
          vec2 p = vec2(s * 0.95, h - 0.2);
          float r = length(p), l = log(r + 0.05) + r * 1.1, calm = smoothstep(0.75, 0.35, uPower), a = atan(p.y, p.x) + 0.22 * sin(l * 1.3 - uFlow * 0.12) + uFlow * 0.018;
          float front = 0.05 + uBurst * (1.05 + uBurst * 0.9), seen = smoothstep(front, front - 0.22, r);
          vec3 light = vec3(0.0);
          if (seen > 0.0) {
            light = curtain(a, l, 5.0, 2.1, uFlow * 0.55, 1.7, calm);
            if (uPower > 0.4) light += curtain(a + 0.314, l, 10.0, 1.2, uFlow * 0.33, 6.3, calm) * 0.75 * smoothstep(0.4, 1.0, uPower);
          }
          // A deep glow in the middle, where everything comes from
          light += hues(0.86 - uFlow * 0.03) * exp(-r * 9.0) * 0.35 * uPower;
          float gone = r - uFlare * (0.5 + uFlare * 0.3), rim = (r - front) * 7.0;
          light *= 1.0 + 1.1 * exp(-gone * gone * 26.0) * exp(-uFlare * 0.9);
          light *= 0.62 + 0.75 * min(1.4, max(light.r, max(light.g, light.b)) * 1.6);
          light *= min(uPower, 1.0) * 2.3 * seen * (1.0 - 0.45 * smoothstep(1.0, 1.4, uPower)); // at the peak it steps back behind the new sky, see birth.ts
          light += hues(r * 1.4 - uTime * 0.2) * exp(-rim * rim * 7.0) * exp(-uBurst * 0.55) * 2.2;
          float most = max(light.r, max(light.g, light.b));
          light *= 1.0 / (1.0 + 0.9 * most); // a knee: rich, but never white
          vec3 deep = mix(c * 0.16, vec3(0.012, 0.004, 0.035), 0.5);
          c = mix(c, deep + light * (0.97 + uBeat * 0.05) * (1.0 - 0.5 * smoothstep(0.012, -0.03, high)), uOpen * max(seen, smoothstep(0.0, 0.3, uBurst)));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  // How far the lights have streamed. It is added up here, so a change of power changes the speed and never makes them jump.
  let last = 0;
  const flow = () => {
    const dt = Math.min(0.1, Math.max(0, u.uTime.value - last));
    last = u.uTime.value;
    u.uFlow.value += dt * (0.25 + 0.85 * u.uPower.value ** 1.5);
  };
  dome.onBeforeRender = flow;
  dome.frustumCulled = false;
  dome.name = 'sky';
  dome.renderOrder = 50; // after everything solid, so that only what is seen of it is worked out
  // The open sky of the climax is the most work of all, and soft. It is painted smaller first, and then spread over the picture.
  const small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), sharp = dome.material, alone = new THREE.Scene(), copy = new THREE.Mesh(dome.geometry, sharp), size = new THREE.Vector2();
  copy.frustumCulled = false; copy.onBeforeRender = flow; alone.add(copy);
  const spread = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSky: { value: small.texture }, uSize: { value: size } },
    vertexShader: sharp.vertexShader, fragmentShader: 'uniform sampler2D uSky; uniform vec2 uSize; void main() { gl_FragColor = texture2D(uSky, gl_FragCoord.xy / uSize); }',
  });
  /** Before every picture. */
  function paint(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    const open = u.uOpen.value > 0.3 && dome.visible; // also while it fades: then the sun and the clouds stand before the fells
    dome.material = open ? spread : sharp;
    if (!open) return;
    renderer.getDrawingBufferSize(size);
    const w = Math.ceil(size.x * SMALL), h = Math.ceil(size.y * SMALL);
    if (small.width !== w || small.height !== h) small.setSize(w, h);
    copy.position.copy(dome.position);
    renderer.setRenderTarget(small);
    renderer.render(alone, camera);
  }
  /** So that nothing has to be built when the sky opens. */
  const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget) => {
    for (const [m, s, t] of [[sharp, alone, small], [spread, scene, target]] as const) {
      const was = dome.material;
      dome.material = m;
      renderer.setRenderTarget(t);
      renderer.render(s, camera);
      dome.material = was;
    }
    renderer.setRenderTarget(null);
  };
  return { dome, u, paint, ready };
}
