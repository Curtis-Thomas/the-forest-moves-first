import * as THREE from 'three';

/** One big sky: a glow at the horizon, the low sun, fells, stars and the northern lights. */
export function makeSky() {
  const u = {
    uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunHigh: { value: 0.2 },
    uStars: { value: 0 }, uAurora: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 }, uBeat: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vWay; uniform vec3 uTop, uLow, uSun; uniform float uSunHigh, uStars, uAurora, uOpen, uTime, uBeat;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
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
        // Revontulet: slow curtains with soft upright rays, green below and violet above
        for (int k = 0; k < 3; k++) {
          float f = float(k), fold = noise(vec2(side * 2.2 + f * 7.0, uTime * 0.07 + f)) + 0.45 * noise(vec2(side * 6.0 - uTime * 0.05, f * 3.0));
          float base = 0.075 + f * 0.06 + fold * 0.075, up = high - base;
          float rays = 0.6 + 0.4 * noise(vec2(side * 46.0 + f * 20.0, uTime * 0.35));
          float veil = smoothstep(0.0, 0.025, up) * exp(-up * (8.5 - f)) * rays;
          c += uAurora * veil * mix(vec3(0.10, 0.95, 0.55), vec3(0.50, 0.28, 0.95), clamp(up * 4.5, 0.0, 1.0)) * (0.62 + uBeat * 0.16);
        }
        // Fells: the round old hills of the north, in two layers of mist
        float back = 0.052 + 0.03 * noise(vec2(side * 2.6 + 4.0, 1.0)) + 0.008 * noise(vec2(side * 9.0, 3.0));
        float near = 0.022 + 0.03 * noise(vec2(side * 3.8 + 11.0, 6.0)) + 0.006 * noise(vec2(side * 40.0, 9.0));
        c = mix(c, mix(uLow, uTop, 0.55) * 0.82, smoothstep(0.002, -0.002, high - back));
        c = mix(c, mix(uLow, uTop, 0.6) * 0.62, smoothstep(0.002, -0.002, high - near));
        c = mix(uLow * 0.92, c, smoothstep(-0.02, 0.03, high));
        // The sky opens: a himmeli of light, folded eight times like a kaleidoscope, with round petals. It turns very slowly around the end of the path.
        if (uOpen > 0.002) {
          vec2 p = vec2(side * 0.95, high - 0.02); float r = length(p), seg = 0.3926991, a = atan(p.y, p.x) + uTime * 0.025;
          a = abs(mod(a, 2.0 * seg) - seg);
          vec2 q = r * vec2(cos(a), sin(a)) * 3.1; float size = 3.1; vec3 light = vec3(0.0);
          for (int k = 0; k < 5; k++) {
            float f = float(k), turn = 0.55 + f * 0.21 + uTime * 0.012;
            q = abs(q) - vec2(0.44 + 0.07 * sin(uTime * 0.13 + f), 0.2 + 0.05 * cos(uTime * 0.11 + f * 2.0));
            q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q * 1.42; size *= 1.42;
            float straw = min(abs(length(q) - 0.42), abs(q.x)) / size, glow = 0.0055 / (straw + 0.0055);
            vec3 hue = 0.5 + 0.5 * cos(6.2832 * (r * 0.9 + f * 0.16 - uTime * 0.035 + vec3(0.02, 0.28, 0.55)));
            light += glow * glow * mix(hue, vec3(1.0, 0.70, 0.45), 0.5);
          }
          float seen = smoothstep(uOpen * 1.9, uOpen * 1.9 - 0.45, r) * uOpen;
          c = mix(c, c * 0.4 + vec3(0.05, 0.01, 0.10), seen) + light * light * seen * (0.5 + uBeat * 0.1);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return { dome, u };
}
