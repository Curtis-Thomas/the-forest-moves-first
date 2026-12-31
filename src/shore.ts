import * as THREE from 'three';

// What one walks on over the lake: pitkospuut, the old grey duckboards of a Finnish mire, and the reeds that stand beside them.
const dice = (seed: number) => () => { const v = Math.sin(seed++ * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
const tone = (c: string) => new THREE.Color(c), col = new THREE.Color();
type P = [number, number, number];
/** Collects faces. Every corner has its own colour, and the light can fall on it from where we like. */
function build() {
  const p: number[] = [], n: number[] = [], c: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
  const face = (q: P[], colors: THREE.Color[], up?: P) => {
    a.set(...q[1]).sub(v.set(...q[0])); b.set(...q[2]).sub(v); a.cross(b).normalize();
    q.forEach((k, i) => { p.push(...k); n.push(...(up ?? [a.x, a.y, a.z])); colors[i].toArray(c, c.length); });
  };
  return {
    face, quad(q: P[], k: THREE.Color[], up?: P) { face([q[0], q[1], q[2]], [k[0], k[1], k[2]], up); face([q[0], q[2], q[3]], [k[0], k[2], k[3]], up); },
    done: () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3)),
  };
}

/** One board across the way, 8.6 wide and 0.95 deep, its top at 0.035, so that it stays clear of the water at 0.012. The water has made it silver grey, and its edges are worn. 38 triangles. */
export const PLANK = (() => {
  const g = build(), r = dice(5), N = 5, W = 4.3, D = 0.475, grey = ['#7f7577', '#918586', '#756c70', '#887c7e'].map(tone), worn = tone('#ab9c96'), dark = tone('#4a3b3c'), wet = tone('#2c2530');
  const rows = Array.from({ length: N + 1 }, (_, i) => {
    const x = -W + i / N * W * 2, end = i === 0 || i === N, w = () => (r() - 0.5) * 0.05, y = 0.036 - (end ? 0.004 : 0) - r() * 0.005;
    return { x, back: [x + (end ? w() * 2 : 0), y - 0.003, -D + 0.02 + w() * 0.6] as P, mid: [x + (end ? w() : 0), y, (r() - 0.5) * 0.2] as P, front: [x + (end ? w() * 2 : 0), y - 0.003, D - 0.02 + w() * 0.6] as P, a: col.copy(grey[i % 4]).lerp(dark, 0.18 + r() * 0.12).clone(), b: grey[(i * 3 + 1) % 4].clone(), c: col.copy(grey[(i + 2) % 4]).lerp(worn, 0.55).clone() };
  });
  const low = (q: P): P => [q[0], -0.12, q[2]];
  for (let i = 0; i < N; i++) {
    const s = rows[i], t = rows[i + 1];
    g.quad([s.mid, t.mid, t.back, s.back], [s.b, t.b, t.a, s.a], [0, 1, 0]);
    g.quad([s.front, t.front, t.mid, s.mid], [s.c, t.c, t.b, s.b], [0, 0.98, 0.2]);
    g.quad([low(s.front), low(t.front), t.front, s.front], [wet, wet, dark, dark], [0, 0.3, 0.95]);
  }
  const [s, t] = [rows[0], rows[N]];
  g.quad([low(s.back), low(s.front), s.front, s.back], [wet, wet, dark, dark]);
  g.quad([low(t.front), low(t.back), t.back, t.front], [wet, wet, dark, dark]);
  for (const x of [-3.7, 3.7]) g.quad([[x - 0.05, 0.041, 0.05], [x + 0.05, 0.041, 0.05], [x + 0.05, 0.041, -0.05], [x - 0.05, 0.041, -0.05]], [wet, wet, wet, wet], [0, 1, 0]); // the nails
  return g.done();
})();

/** Two short round posts beside the boards, and the beam between them that carries the boards. The tops of the posts are cut and pale. */
export const POSTS = (() => {
  const g = build(), bark = tone('#6d5850'), pale = tone('#a08a7c'), wet = tone('#2a222e'), cut = tone('#dcc3a2'), core = tone('#b08c68'), up: P = [0, 1, 0];
  for (const s of [-1, 1]) {
    const x = s * 4.52, high = s < 0 ? 0.46 : 0.39, N = 7, at = (k: number, r: number, y: number): P => [x + Math.cos(k / N * 6.2832) * r + s * y * 0.05, y, Math.sin(k / N * 6.2832) * r];
    for (let k = 0; k < N; k++) {
      const a = k / N * 6.2832 + 0.45, light: P = [Math.cos(a), 0.25, Math.sin(a)], top = k % 2 ? pale : bark;
      g.quad([at(k + 1, 0.17, -0.4), at(k, 0.17, -0.4), at(k, 0.145, high), at(k + 1, 0.145, high)], [wet, wet, top, top], light);
      g.face([[x + s * high * 0.05, high + 0.012, 0], at(k + 1, 0.145, high), at(k, 0.145, high)], [core, cut, cut], up);
    }
  }
  const B = 4.95, [t, b, d] = [-0.05, -0.2, 0.13];
  g.quad([[-B, t, d], [B, t, d], [B, t, -d], [-B, t, -d]], [pale, pale, bark, bark], up);
  g.quad([[-B, b, d], [B, b, d], [B, t, d], [-B, t, d]], [wet, wet, bark, bark]);
  for (const s of [-1, 1]) g.quad([[s * B, b, s * d], [s * B, b, -s * d], [s * B, t, -s * d], [s * B, t, s * d]], [wet, wet, cut, cut]);
  return g.done();
})();

/** Järviruoko, the common reed: a thick clump, 1.8 wide and 3.4 high. Stalks with brown plumes that nod to one side, and long blades. Under 700 triangles. */
export const REEDBED = (() => {
  const g = build(), r = dice(17), deep = tone('#33402c'), stems = ['#a89a4c', '#c0a552', '#8d9448', '#b3a04a'].map(tone), blades = ['#7f9444', '#98a34a', '#b5a548', '#6d8740'].map(tone), plume = ['#7a4f3c', '#8f6046', '#6b4438'].map(tone), pale = tone('#c99a72');
  const N = 40, light = (x: number, z: number): P => { const l = Math.hypot(x * 0.35, 0.75, z * 0.6 + 0.35); return [x * 0.35 / l, 0.75 / l, (z * 0.6 + 0.35) / l]; };
  for (let k = 0; k < N; k++) {
    const x = ((k + 0.5) / N - 0.5) * 1.66 + (r() - 0.5) * 0.06, z = ((k * 0.618) % 1 - 0.5) * 0.7, tall = 2.35 + r() * 0.72 - Math.abs(x) * 0.18, lean = (r() - 0.5) * 0.26 + 0.05, back = (r() - 0.5) * 0.2, own = stems[k % 4], up = light(x, z), w = 0.024;
    const at = (t: number): P => [x + lean * t * t, tall * t, z + back * t * t], foot = [0, 1, 2].map((i): P => [x + Math.sin(i * 2.0944) * w, -0.1, z + Math.cos(i * 2.0944) * w]), top = at(1);
    for (let i = 0; i < 3; i++) g.face([foot[i], foot[(i + 1) % 3], top], [deep, deep, own], up);
    // The plume: slim, and heavier on the side of the wind
    const h = 0.36 + r() * 0.14, q = plume[k % 3], tip: P = [top[0] + 0.13 + lean * 0.4, top[1] + h, top[2] + back * 0.2], fat = 0.038 + r() * 0.018, belly = [0, 1, 2].map((i): P => [top[0] + 0.05 + Math.sin(i * 2.0944) * fat, top[1] + h * 0.36, top[2] + Math.cos(i * 2.0944) * fat]);
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; g.face([top, belly[j], belly[i]], [q, q, q], up); g.face([belly[i], belly[j], tip], [q, q, pale], up); }
  }
  // Blades grow out of the stalks, rise and bend over. Seen from both sides
  for (let k = 0; k < 54; k++) {
    const x = ((k * 0.618) % 1 - 0.5) * 1.55, z = (r() - 0.5) * 0.7, y = k < 22 ? -0.05 : 0.5 + r() * 1.6, s = r() < 0.5 ? -1 : 1, long = k < 22 ? 1.5 + r() * 0.7 : 0.75 + r() * 0.45, w = k < 22 ? 0.075 : 0.05, out = s * (0.12 + r() * 0.2), own = blades[k % 4], up = light(x, z), low = col.copy(own).lerp(deep, Math.max(0, 0.95 - y * 0.6)).clone(), high = col.copy(own).lerp(stems[1], 0.35).clone();
    const a: P[] = [[x - w * 0.5, y, z], [x + w * 0.5, y, z], [x + out * 0.6 + w * 0.6, y + long * 0.62, z + 0.03], [x + out * 0.6 - w * 0.6, y + long * 0.62, z + 0.03]], tip: P = [x + out * 1.9, y + long * (0.82 + r() * 0.2), z + 0.08];
    g.quad(a, [low, low, own, own], up); g.face([a[3], a[2], tip], [own, own, high], up);
    g.quad([a[1], a[0], a[3], a[2]], [low, low, own, own], up); g.face([a[2], a[3], tip], [own, own, high], up);
  }
  return g.done();
})();
