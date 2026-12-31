import * as THREE from 'three';

// Linnunrata, the path of the birds: that is what the Milky Way is called in Finnish. In the old belief the birds follow it
// to Lintukoto, their home at the edge of the world, where the sky comes down to the earth.
const FAR = -92;

/** The path itself: a river of stars that rises over the horizon and runs through the middle of the sky. */
function makeRiver() {
  const u = { uShine: { value: 0 }, uGrow: { value: 0 }, uSeconds: { value: 0 }, uMiddle: { value: 28 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 170), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uShine, uGrow, uSeconds, uMiddle; varying vec2 vP;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + 1.0), f.x), f.y); }
      void main() {
        vec2 p = vP - vec2(0.0, uMiddle); vec2 q = vec2(p.x * 0.80 + p.y * 0.60, -p.x * 0.60 + p.y * 0.80); // along the river, and across it
        q.y += sin(q.x * 0.022) * 9.0;
        float wide = 11.0 + abs(q.x) * 0.10, y = q.y / wide; if (abs(y) > 2.2) discard;
        float n = soft(vec2(q.x * 0.045 - uSeconds * 0.5, q.y * 0.10)) * 0.6 + soft(vec2(q.x * 0.13 - uSeconds * 0.9, q.y * 0.26)) * 0.4;
        float dark = smoothstep(0.42, 0.66, soft(vec2(q.x * 0.06 - uSeconds * 0.4 + 7.0, q.y * 0.17))) * exp(-y * y * 5.0); // the dark lane in it
        float band = exp(-y * y * 1.5) * (0.30 + 1.0 * n) * (1.0 - 0.65 * dark);
        vec2 s = vec2(q.x - uSeconds * 5.0, q.y) * 0.62, i = floor(s), f = fract(s) - 0.5; float d = dice(i), star = step(0.80, d) * smoothstep(0.34, 0.0, length(f - (vec2(dice(i + 3.1), dice(i + 8.7)) - 0.5) * 0.4)) * exp(-y * y * 0.9) * (0.6 + 0.4 * sin(uSeconds * 4.0 + d * 90.0));
        vec3 c = mix(vec3(0.42, 0.55, 1.0), vec3(1.0, 0.72, 0.50), smoothstep(1.3, 0.0, abs(y))) * band * 0.30 + vec3(1.0, 0.95, 0.85) * star * 0.8;
        gl_FragColor = vec4(c * smoothstep(uGrow, uGrow - 40.0, abs(q.x)) * smoothstep(4.0, 16.0, vP.y) * uShine, 1.0);
      }`,
  }));
  mesh.position.set(0, 86, FAR - 22);
  mesh.frustumCulled = false;
  mesh.renderOrder = -6.8;
  return { mesh, u };
}

/** The birds: they rise on both sides of her, and fly in a wide turn up into the light. */
function makeFlock(many: number) {
  // A bird with a long neck, seen from behind. The third number says how far out on the wing a corner is
  const at: number[] = [], wing: number[] = [], tri = (...c: [number, number, number][]) => c.forEach(([x, z, w]) => { at.push(x, 0, z); wing.push(w); });
  tri([0, -1.5, 0], [0.09, -0.4, 0], [-0.09, -0.4, 0]); tri([0.16, -0.1, 0], [-0.16, -0.1, 0], [0, -0.6, 0]); tri([0.16, -0.1, 0], [0, 0.85, 0], [-0.16, -0.1, 0]);
  for (const s of [-1, 1]) { tri([0, -0.35, 0], [s * 0.95, -0.42, 0.5], [0, 0.32, 0]); tri([s * 0.95, -0.42, 0.5], [s * 0.85, 0.2, 0.45], [0, 0.32, 0]); tri([s * 0.95, -0.42, 0.5], [s * 2.0, 0.12, 1], [s * 0.85, 0.2, 0.45]); }
  const g = new THREE.InstancedBufferGeometry(), who = new Float32Array(many * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  for (let k = 0; k < many; k++) who.set([k / many, (k * 0.618) % 1, (k * 0.377) % 1, k % 2 ? 1 : -1], k * 4);
  g.setAttribute('aWho', new THREE.InstancedBufferAttribute(who, 4));
  g.instanceCount = many;
  const u = { uBars: { value: 0 }, uSeconds: { value: 0 }, uShine: { value: 0 }, uMiddle: { value: 28 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aWho; attribute float aWing; uniform float uBars, uSeconds, uMiddle; varying float vWing, vSeen, vLuck;
      vec3 way(float s) { // s 0: beside her. s 1: in the light. Reckoned as she sees it: a turn round the sun that gets closer and closer
        float d = mix(15.0, 98.0, s * s * 0.6 + s * 0.4), r = mix(0.50 + 0.55 * aWho.y, 0.12 + 0.10 * aWho.y, smoothstep(0.0, 1.0, s)), a = -0.25 + 0.9 * aWho.z + s * (1.5 + 1.0 * aWho.y), high = (uMiddle - 4.7) / 101.0;
        return vec3(aWho.w * cos(a) * r * 1.25 * d, 4.7 + (high + sin(a) * r * 0.62) * d, 9.4 - d); }
      void main() {
        float t = uBars - aWho.x * 6.0, s = fract(t / 6.0), flap = sin(uSeconds * (7.0 + 2.0 * aWho.y) + aWho.x * 60.0);
        vec3 p = way(s), f = normalize(way(s + 0.01) - p), side = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(side, f);
        float size = 0.62 + 0.25 * aWho.z + 2.8 * s;
        vec3 q = side * position.x * (1.0 - 0.18 * abs(flap) * aWing) + up * (aWing * aWing * 0.45 + flap * aWing * 0.6) - f * position.z;
        vWing = aWing; vLuck = aWho.y; vSeen = step(0.0, t) * smoothstep(0.02, 0.10, s) * smoothstep(1.0, 0.82, s);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + q * size, 1.0); }`,
    fragmentShader: 'uniform float uShine; varying float vWing, vSeen, vLuck; void main() { vec3 c = mix(vec3(1.0, 0.97, 0.90), mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.62, 0.72), vLuck), vWing * 0.8); gl_FragColor = vec4(c, vSeen * uShine); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, u };
}

export function makeBirds() {
  const group = new THREE.Group(), river = makeRiver(), flock = makeFlock(26);
  group.add(river.mesh, flock.mesh);
  return {
    group,
    /** bars: since the first birds left the ground. open: 0 to 1, how much of the river can be seen. */
    draw(bars: number, open: number, shine: number, seconds: number, middle: number) {
      group.visible = bars > 0 && shine > 0.004;
      if (!group.visible) return;
      Object.assign(river.u.uShine, { value: shine * Math.min(1, open * 3) }); river.u.uGrow.value = 200 * open; river.u.uSeconds.value = seconds; river.u.uMiddle.value = middle;
      Object.assign(flock.u.uBars, { value: bars }); flock.u.uSeconds.value = seconds; flock.u.uShine.value = shine; flock.u.uMiddle.value = middle;
    },
  };
}
