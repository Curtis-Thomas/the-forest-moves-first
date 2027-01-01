import * as THREE from 'three';
import { LANES, MIDDLE, REACH, type Level } from '../core/balance.ts';

// The strings of the kantele, laid over the path, and the places where they are plucked. The more strings, the closer they lie.
export const WIDTHS = [1.9, 1.65, 1.25, 1];
export const TONES = ['#ff6f52', '#cdea62', '#ffb04a', '#ff8093', '#fff0bf', '#5fe0c4', '#a596ff', '#5cb0ff', '#ff7fdc'].map(c => new THREE.Color(c));
export function makeStrings(hitZ: number) {
  let many = 5, wide = WIDTHS[1], now = -1;
  const group = new THREE.Group(), long = 78, u = { uAge: { value: Array(LANES).fill(9) }, uTone: { value: TONES }, uTime: { value: 0 }, uShow: { value: 1 }, uFlow: { value: 0 }, uLong: { value: long }, uMany: { value: 5 }, uAt: { value: 0 }, uBar: { value: 17 }, uBed: { value: 0.3 }, uMist: { value: 0 } };
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(1, long).rotateX(-Math.PI / 2).translate(0, 0, 6 - long / 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uAge[${LANES}], uMany, uTime, uShow, uFlow, uLong, uAt, uBar, uBed, uMist; uniform vec3 uTone[${LANES}];
      void main() {
        float s = vUv.x * uMany; int k = int(min(uMany - 1.0, floor(s)) + (${LANES}.0 - uMany) * 0.5); float x = fract(s) - 0.5, z = vUv.y * uLong - 6.0, age = uAge[k];
        float swing = sin(z * 2.2 + uTime * 40.0) * 0.075 * exp(-age * 3.2) * smoothstep(-1.0, 3.0, z);
        float d = abs(x - swing), px = fwidth(s), core = smoothstep(0.012 + px, 0.012, d), halo = exp(-d * 26.0) * 0.22 * (1.0 + 3.0 * exp(-age * 2.5));
        float run = z - age * 60.0, pulse = exp(-run * run * 0.02) * step(0.0, z) * exp(-age * 1.4);
        float a = (core * 0.42 + halo + pulse * exp(-d * 12.0) * 0.9) * smoothstep(-6.0, -2.0, z) * smoothstep(uLong - 8.0, uLong * 0.35, z);
        // Thin lines across, one on every beat, and a stronger one on the boom
        float beat = (uAt + z / uBar) * 2.0, near = abs(beat - floor(beat + 0.5)) * uBar * 0.5, first = step(abs(mod(floor(beat + 0.5), 2.0)), 0.5), wide = fwidth(z);
        float line = smoothstep(0.05 + wide, 0.05, near) * (0.1 + 0.16 * first) * smoothstep(0.4, 1.4, z) * smoothstep(uLong * 0.8, uLong * 0.3, z);
        float bed = uBed * smoothstep(0.0, 0.35, min(s, uMany - s)) * smoothstep(-1.0, 1.0, z) * smoothstep(uLong * 0.95, uLong * 0.45, z);
        a = max(a, line);
        vec3 tone = mix(uTone[k], vec3(1.0, 0.95, 0.82), step(a, line)) * a + vec3(0.30, 0.16, 0.42) * uMist * bed * (1.0 - a); a += bed * (1.0 - a);
        gl_FragColor = vec4(tone / max(a, 0.001) * (0.9 + 0.35 * pulse), min(0.95, a) * uShow);
        #include <colorspace_fragment>
      }`,
  }));
  lines.position.set(0, 0.05, hitZ);
  lines.renderOrder = 3.4; // over the clouds, under the notes
  lines.frustumCulled = false;
  group.add(lines);
  const label = (text: string, tone: THREE.Color) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, css = `#${tone.getHexString()}`;
    c.width = c.height = 192;
    g.fillStyle = 'rgba(24,17,30,.78)'; g.beginPath(); g.arc(96, 96, 84, 0, 7); g.fill();
    g.lineWidth = 11; g.strokeStyle = css; g.beginPath(); g.arc(96, 96, 80, 0, 7); g.stroke();
    g.fillStyle = css; g.font = `800 ${text.length > 1 ? 58 : 118}px 'Alegreya Sans', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 96, 101);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const flat = (r: number) => new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2);
  const plates = TONES.map((tone, k) => {
    const m = new THREE.Mesh(flat(0.74), new THREE.MeshBasicMaterial({ map: label('', tone), transparent: true, depthWrite: false, fog: false }));
    m.position.set(0, 0.07, hitZ);
    m.renderOrder = 6;
    group.add(m);
    return m;
  });
  const glow = TONES.map((tone, k) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.84, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tone, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    m.position.copy(plates[k].position).y = 0.09;
    m.renderOrder = 7;
    group.add(m);
    return m;
  });
  const age = Array(LANES).fill(9) as number[], good = Array(LANES).fill(0) as number[], dull = Array(LANES).fill(0) as number[];
  return {
    group,
    label(words: string[]) { words.forEach((w, k) => { const m = plates[k].material; m.map?.dispose(); m.map = label(w, TONES[k]); m.needsUpdate = true; }); },
    /** How steeply the strings rise, and where in the music they are. */
    slope(rise: number, at: number, bar: number) { lines.rotation.x = Math.atan(rise); u.uAt.value = at; u.uBar.value = bar; },
    /** Three, five, seven or nine of them. */
    use(level: Level) {
      if (now === level) return;
      now = level; many = REACH[level] * 2 + 1; wide = WIDTHS[level];
      u.uMany.value = many; lines.scale.x = many * wide;
      for (let k = 0; k < LANES; k++) { plates[k].position.x = glow[k].position.x = (k - MIDDLE) * wide; plates[k].visible = glow[k].visible = Math.abs(k - MIDDLE) <= REACH[level]; }
    },
    /** How big a ring or a mushroom may be, so that they do not touch each other. */
    size: () => Math.min(1, wide / 1.55),
    /** A calm dark strip under the notes, darkest where the sky is wildest. */
    bed(dark: number, mist: number) { u.uBed.value = dark; u.uMist.value = mist; },
    dark: () => u.uBed.value,
    /** A note that nobody played: the string goes dull for a moment, and does not swing. */
    miss(lane: number) { dull[lane] = 1; },
    /** how: 0 beside the music, 1 good, 2 perfect, 3 bad */
    pluck(lane: number, how: number) { age[lane] = 0; good[lane] = how; },
    draw(seconds: number, dt: number, show: number) {
      group.visible = show > 0.01;
      u.uTime.value = seconds;
      u.uShow.value = show;
      for (let k = 0; k < LANES; k++) {
        age[k] += dt;
        u.uAge.value[k] = good[k] ? age[k] : Math.max(age[k], 0.5 + age[k]);
        const press = Math.exp(-age[k] * 9);
        const size = Math.min(1, wide / 1.55);
        plates[k].scale.setScalar(size * (1 - press * 0.14));
        plates[k].material.opacity = show * (0.86 + press * 0.14) * (1 - dull[k] * 0.65);
        dull[k] = Math.max(0, dull[k] - dt * 2.4);
        glow[k].scale.setScalar(size * (1 + Math.min(1, age[k] * 2.6) * [0, 0.9, 2.1, 0.25][good[k]]));
        glow[k].material.opacity = good[k] ? Math.max(0, 1 - age[k] * 2.8) * show * [0, 0.6, 0.95, 0.3][good[k]] : 0;
      }
    },
  };
}
