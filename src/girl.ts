import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Tint = string | ((x: number, y: number, z: number) => THREE.Color);
export const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
/** Gives a shape its colour, by place. Round things keep their smooth sides. */
export function tint(g: THREE.BufferGeometry, color: Tint) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position, c = new Float32Array(p.count * 3), one = typeof color === 'string' ? new THREE.Color(color) : null;
  s.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) (one ?? (color as (x: number, y: number, z: number) => THREE.Color)(p.getX(i), p.getY(i), p.getZ(i))).toArray(c, i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return s;
}
export const join = (...g: THREE.BufferGeometry[]) => mergeGeometries(g)!;
/** Soft skin: the colour of the shape, a little light of its own, and a gentle glow where it turns away. */
export function softSkin(self: number, rim: string, much: number) {
  const u = { uSelf: { value: self }, uRim: { value: new THREE.Color(rim).multiplyScalar(much) } }, m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uSelf; uniform vec3 uRim;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uSelf + uRim * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);');
  };
  return Object.assign(m, { u });
}
/** The girl's own skin. Every scene lights her anew: a tint for all of her, a rim from the light ahead of her, one from the other side, and light from below. */
function livingSkin() {
  const u = { uSelf: { value: 0.06 }, uAll: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Color('#ffd08a') }, uOther: { value: new THREE.Color(0, 0, 0) }, uUnder: { value: new THREE.Color(0, 0, 0) }, uSide: { value: -0.6 } }, m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uSelf, uSide; uniform vec3 uAll, uRim, uOther, uUnder;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uSelf;')
      .replace('#include <opaque_fragment>', `
        vec3 sideN = normalize(vNormal); float turn = 1.0 - abs(dot(sideN, normalize(vViewPosition)));
        float edge = 0.16 + 1.25 * pow(turn, 1.25), left = smoothstep(-0.35, 0.75, dot(sideN.xy, normalize(vec2(uSide, 0.75)))), right = smoothstep(-0.2, 0.8, dot(sideN.xy, normalize(vec2(-uSide, 0.25))));
        outgoingLight = outgoingLight * uAll + (vColor.rgb * 0.75 + 0.25) * (uRim * edge * left + uOther * edge * right + uUnder * max(0.0, 0.25 - sideN.y) * (0.35 + 0.65 * turn));
        #include <opaque_fragment>`);
  };
  return Object.assign(m, { u });
}
/** A round body from a soft line: [radius, height] from bottom to top. */
export function turned(line: [number, number][], around = 40, steps = 36) {
  const curve = new THREE.SplineCurve(line.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(curve.getPoints(steps).map(p => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), around);
}
export const egg = (rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, n = 24) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(rx, ry, rz).translate(x, y, z);

const RED = '#c8402f', DEEP = '#98281f', CREAM = '#f3e6cb', BLUE = '#2f5486', NAVY = '#223d66', HAIR = '#7a4a28', SKIN = '#efc09a', TROUSERS = '#39415f', BOOT = '#3d5a45';

export function makeGirl() {
  const skin = livingSkin(), group = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const part = (to: THREE.Object3D, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, skin); m.position.set(x, y, z); to.add(m); return m; };
  const joint = (to: THREE.Object3D, x: number, y: number, z: number) => { const j = new THREE.Group(); j.position.set(x, y, z); to.add(j); return j; };
  // The anorak exists twice: red side out, and lining out.
  const reds: THREE.Mesh[] = [], linings: THREE.Mesh[] = [];
  const cloth = (to: THREE.Object3D, make: () => THREE.BufferGeometry, outside: Tint, inside: Tint) => { reds.push(part(to, tint(make(), outside))); linings.push(part(to, tint(make(), inside))); };
  group.add(body);

  // Coat, with an A shape and a pale hem
  const coat = () => turned([[0.001, 0.52], [0.2, 0.5], [0.315, 0.47], [0.345, 0.485], [0.342, 0.53], [0.318, 0.66], [0.282, 0.82], [0.25, 0.96], [0.205, 1.06], [0.12, 1.13], [0.001, 1.15]], 44, 40).scale(1, 1, 0.86);
  cloth(body, coat, (_, y) => (y < 0.545 ? new THREE.Color(CREAM) : mix(DEEP, RED, (y - 0.5) * 2.4)), (x, y) => (y < 0.545 ? new THREE.Color(RED) : mix('#d8bf8e', '#f6e7c4', (y - 0.5) * 1.9).multiplyScalar(Math.abs(x) < 0.012 ? 0.8 : 1)));
  // The hood lies folded on her back
  cloth(body, () => join(egg(0.185, 0.15, 0.1, 0, 1.0, 0.185).toNonIndexed(), new THREE.TorusGeometry(0.15, 0.058, 14, 36).scale(1, 0.95, 1).rotateX(1.25).translate(0, 1.085, 0.075).toNonIndexed()), (_, y) => mix('#a83024', '#d84c39', (y - 0.86) * 4), (_, y) => mix('#e0c896', '#fbeccb', (y - 0.86) * 4));
  // Scarf, with one end hanging down her back
  part(body, join(tint(new THREE.TorusGeometry(0.125, 0.056, 14, 36).rotateX(1.5).translate(0, 1.155, 0.01), (_, y) => mix('#d9c49c', CREAM, (y - 1.1) * 12))));
  // It lies over the edge of the hood first, and only then hangs down, clear of it
  part(body, tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.17, 0.1], [1.205, 0.17], [1.2, 0.25], [1.155, 0.308], [1.1, 0.325]].map(([y, z]) => new THREE.Vector3(0, y, z))), 24, 0.027, 14).scale(1.85, 1, 1).translate(0.02, 0, 0), (_, y) => mix('#e3d0a8', CREAM, (y - 1.05) * 8)));
  const tail = joint(body, 0.02, 1.135, 0.322);
  part(tail, join(tint(new THREE.CapsuleGeometry(0.05, 0.2, 6, 14).scale(1, 1, 0.5).translate(0, -0.13, 0), (_, y) => (y < -0.17 && y > -0.2 ? new THREE.Color(RED) : mix('#e3d0a8', CREAM, 1 + y * 3))), ...[-0.03, -0.01, 0.01, 0.03].map(x => tint(new THREE.CapsuleGeometry(0.008, 0.05, 3, 6).translate(x, -0.29, 0), CREAM))));

  // Head: a little big, as in a picture book
  body.add(head);
  head.position.set(0, 1.17, 0);
  part(head, join(tint(egg(0.225, 0.215, 0.215, 0, 0.19, 0, 32), (x, y, z) => (z < -0.1 && y < 0.18 && Math.abs(Math.abs(x) - 0.12) < 0.05 ? mix(SKIN, '#e8957a', 0.5) : new THREE.Color(SKIN))), tint(egg(0.026, 0.024, 0.03, 0, 0.17, -0.215, 12), '#e8ab84'),
    ...[-0.08, 0.08].map(x => tint(egg(0.022, 0.03, 0.014, x, 0.215, -0.205, 12), '#2a1c18')), ...[-0.222, 0.222].map(x => tint(egg(0.025, 0.045, 0.035, x, 0.17, 0, 12), SKIN)),
    // hair at the back of the head, parted in the middle
    ...[-1, 1].map(s => tint(egg(0.14, 0.185, 0.14, s * 0.085, 0.15, 0.092, 24), (x, y) => mix('#5c3519', '#8f5a32', (y + 0.02) * 3).multiplyScalar(0.92 + 0.12 * Math.sin((x * s + y * 0.3) * 120))))));
  // Beanie with a band of small crosses
  const wool = (x: number, y: number, z: number) => {
    const a = Math.atan2(x, z), band = (y - 0.315) / 0.06, k = Math.abs((((a / (Math.PI * 2)) * 14) % 1 + 1) % 1 - 0.5) * 2;
    if (Math.abs(band) < 1) return Math.abs(band) > 0.78 || Math.abs(k - Math.abs(band)) < 0.24 ? new THREE.Color(BLUE) : new THREE.Color(CREAM);
    return mix(NAVY, '#3f6ca6', (y - 0.2) * 3.4).multiplyScalar(0.94 + 0.08 * Math.sin(a * 34));
  };
  const cuff = new THREE.TorusGeometry(0.224, 0.044, 10, 90).rotateX(Math.PI / 2).scale(1, 1.25, 1), cp = cuff.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i), w = 1 + 0.012 * Math.sin(Math.atan2(x, z) * 30); cp.setXYZ(i, x * w, cp.getY(i), z * w); }
  const hat = joint(head, 0, 0, 0);
  hat.rotation.x = 0.13;
  part(hat, join(tint(new THREE.SphereGeometry(1, 112, 40, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.25, 0.245, 0.25).translate(0, 0.215, 0), wool), tint(cuff.translate(0, 0.225, 0), (x, _, z) => mix(NAVY, '#3a659c', 0.55 + 0.45 * Math.sin(Math.atan2(x, z) * 30)))));
  const pom = joint(hat, 0, 0.45, 0);
  const fluff = new THREE.IcosahedronGeometry(0.082, 7), fp = fluff.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), w = 1 + 0.07 * Math.sin(x * 130) * Math.sin(y * 120 + 1) * Math.sin(z * 125); fp.setXYZ(i, x * w, y * w, z * w); }
  part(pom, tint(fluff.translate(0, 0.045, 0), (_, y) => mix('#d8c6a2', '#fff6e2', (y + 0.02) * 9)));
  // Two short braids
  const braids = [-1, 1].map(s => {
    const j = joint(head, s * 0.145, 0.06, 0.13), beads: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) for (const t of [-1, 1]) beads.push(tint(egg(0.034 - k * 0.0022, 0.038, 0.034 - k * 0.002, 0, 0, 0, 14).rotateZ(t * 0.6).translate(t * 0.018, -0.018 - k * 0.043 - (t > 0 ? 0.021 : 0), 0.018), (_, y) => mix('#643a1c', '#a06a3c', 0.5 + Math.sin(y * 146) * 0.5)));
    beads.push(tint(egg(0.028, 0.017, 0.028, 0, -0.287, 0.018, 14), '#d8483a'), tint(new THREE.SphereGeometry(1, 14, 10).scale(0.029, 0.052, 0.027).translate(0, -0.335, 0.018), HAIR));
    part(j, join(...beads));
    return j;
  });

  // Legs: trousers, and rubber boots
  const legs = [-1, 1].map(s => {
    const hip = joint(group, s * 0.115, 0.58, 0), knee = joint(hip, 0, -0.25, 0);
    part(hip, tint(turned([[0.001, -0.33], [0.07, -0.31], [0.088, -0.22], [0.102, -0.08], [0.11, 0.03], [0.001, 0.1]], 20, 18), (_, y) => mix('#2b3149', TROUSERS, 1 + y * 2)));
    part(knee, join(tint(turned([[0.001, 0.05], [0.07, 0.03], [0.082, -0.03], [0.08, -0.1], [0.001, -0.13]].reverse() as [number, number][], 20, 14), TROUSERS),
      tint(turned([[0.001, -0.31], [0.075, -0.305], [0.082, -0.25], [0.08, -0.16], [0.092, -0.07], [0.001, -0.068]], 24, 20), (_, y) => mix('#2c4434', BOOT, (y + 0.32) * 5)), tint(new THREE.TorusGeometry(0.09, 0.013, 8, 28).rotateX(Math.PI / 2).translate(0, -0.075, 0), '#e2c98f'),
      tint(egg(0.087, 0.067, 0.145, 0, -0.268, -0.055), (_, y) => mix('#2c4434', '#4a6b53', (y + 0.32) * 7)), tint(egg(0.092, 0.022, 0.152, 0, -0.318, -0.052), '#d9bd84')));
    return { hip, knee };
  });
  // Arms, and mittens
  const arms = [-1, 1].map(s => {
    const shoulder = joint(body, s * 0.205, 1.025, 0), elbow = joint(shoulder, 0, -0.2, 0);
    const sleeve = (y: number) => mix(DEEP, '#cf4533', 1 + y * 2), lining = (y: number) => mix('#d8bf8e', '#f6e7c4', 1 + y * 2);
    cloth(shoulder, () => turned([[0.001, -0.27], [0.055, -0.25], [0.074, -0.18], [0.083, -0.07], [0.086, 0.01], [0.05, 0.07], [0.001, 0.085]], 22, 22), (_, y) => sleeve(y), (_, y) => lining(y));
    cloth(elbow, () => turned([[0.001, -0.175], [0.066, -0.17], [0.075, -0.14], [0.073, -0.05], [0.066, 0.02], [0.001, 0.05]], 22, 20), (_, y) => (y < -0.138 ? new THREE.Color(CREAM) : sleeve(y - 0.1)), (_, y) => (y < -0.138 ? new THREE.Color(RED) : lining(y - 0.1)));
    part(elbow, join(tint(egg(0.058, 0.076, 0.062, 0, -0.225, 0), (_, y) => (Math.abs(y + 0.205) < 0.009 ? new THREE.Color(CREAM) : new THREE.Color('#38639a'))), tint(egg(0.022, 0.042, 0.026, -s * 0.045, -0.205, -0.03, 14).rotateX(0), '#38639a')));
    return { shoulder, elbow };
  });

  // The basket of woven birch bark hangs from her right hand
  const swing = joint(arms[1].elbow, 0, -0.235, 0), tub = joint(swing, 0, -0.215, 0);
  const weave = new THREE.CylinderGeometry(0.17, 0.135, 0.19, 30, 10, true).toNonIndexed(), wp = weave.attributes.position, wc = new Float32Array(wp.count * 3);
  for (let f = 0; f < wp.count; f += 3) {
    const cx = (wp.getX(f) + wp.getX(f + 1) + wp.getX(f + 2)) / 3, cy = (wp.getY(f) + wp.getY(f + 1) + wp.getY(f + 2)) / 3, cz = (wp.getZ(f) + wp.getZ(f + 1) + wp.getZ(f + 2)) / 3;
    const col = Math.floor((Math.atan2(cx, cz) / (Math.PI * 2) + 0.5) * 15 + 0.001), row = Math.floor((cy / 0.19 + 0.5) * 5), c = (col + row) % 2 ? mix('#f0cd8c', '#ffe3ac', (cy + 0.1) * 5) : mix('#a8703a', '#cc9350', (cy + 0.1) * 5);
    for (let v = 0; v < 3; v++) c.toArray(wc, (f + v) * 3);
  }
  for (let i = 0; i < wp.count; i++) { const y = wp.getY(i), w = 1 + 0.07 * Math.cos((y / 0.19) * Math.PI); wp.setX(i, wp.getX(i) * w); wp.setZ(i, wp.getZ(i) * w); }
  weave.deleteAttribute('uv');
  weave.setAttribute('color', new THREE.BufferAttribute(wc, 3));
  part(tub, join(weave, tint(new THREE.CircleGeometry(0.16, 28).rotateX(-Math.PI / 2).translate(0, 0.045, 0), '#6b4522'), tint(new THREE.CircleGeometry(0.135, 28).rotateX(Math.PI / 2).translate(0, -0.094, 0), '#8a5a2c'),
    tint(new THREE.TorusGeometry(0.172, 0.017, 10, 40).rotateX(Math.PI / 2).translate(0, 0.095, 0), '#d6a058'), tint(new THREE.TorusGeometry(0.168, 0.0135, 8, 36, Math.PI).scale(1, 0.78, 1).translate(0, 0.095, 0), '#bd8443')));
  const basket = new THREE.Object3D();
  basket.position.set(0, 0.13, 0);
  tub.add(basket);
  // What she has found: a heap that grows, chanterelles and small ceps
  const heap: THREE.BufferGeometry[] = [], spots: [number, number, number][] = [];
  for (let k = 0; k < 22; k++) { const a = k * 2.4, ring = k < 12 ? 0.045 + 0.085 * Math.sqrt((k + 1) / 12) : k < 19 ? 0.075 : 0.025; spots.push([Math.cos(a) * ring, k < 12 ? 0.07 : k < 19 ? 0.115 : 0.15, Math.sin(a) * ring]); }
  spots.forEach(([x, y, z], k) => {
    const cep = k % 3 === 1, tilt = new THREE.Euler(z * 4, k, -x * 4);
    const one = cep ? join(tint(egg(0.045, 0.03, 0.045, 0, 0.02, 0, 16), (_, h) => mix('#7c4722', '#b87440', h * 22)), tint(egg(0.022, 0.032, 0.022, 0, -0.015, 0, 12), '#f3e3c4'))
      : join(tint(turned([[0.001, -0.045], [0.014, -0.04], [0.018, -0.005], [0.046, 0.024], [0.04, 0.03], [0.001, 0.014]], 16, 14), (_, h) => mix('#e08f1e', '#ffc648', (h + 0.03) * 18)));
    one.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(tilt), new THREE.Vector3(1.1, 1.1, 1.1)));
    heap.push(one);
  });
  const ends: number[] = [];
  heap.reduce((n, g) => (ends.push(n + g.attributes.position.count), ends.at(-1)!), 0);
  const found = part(tub, join(...heap));
  found.geometry.setDrawRange(0, 0);
  linings.forEach(m => { m.visible = false; });
  // Her kantele, carved from one piece of wood, with five strings. She holds it only in the story before the run
  const board = new THREE.Shape([[-0.4, -0.05], [0.3, -0.12], [0.36, -0.06], [0.33, 0.1], [0.24, 0.13], [-0.4, 0.05], [-0.44, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const zither = part(body, join(tint(new THREE.ExtrudeGeometry(board, { depth: 0.045, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 3 }).rotateX(-Math.PI / 2), (x, y, z) => (y > 0.05 ? mix('#d99a52', '#f0c27c', 0.5 + 0.5 * Math.sin(z * 90 + Math.sin(x * 9) * 2)) : new THREE.Color('#8a5428'))), tint(new THREE.CircleGeometry(0.036, 20).rotateX(-Math.PI / 2).translate(0.16, 0.0585, 0), '#5a3418'),
    ...[0, 1, 2, 3, 4].flatMap(k => { const a = -0.036 + k * 0.018, b = -0.09 + k * 0.044; return [tint(new THREE.CylinderGeometry(0.0035, 0.0035, 0.64, 6).rotateZ(Math.PI / 2).rotateY(-Math.atan2(b - a, 0.64)).translate(-0.05, 0.075, (a + b) / 2), '#fff0c0'), tint(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).translate(0.27, 0.075, b), '#5a3418')]; })), -0.16, 0.76, -0.37);
  zither.visible = false;

  let last = -1, run = 0, hop = 0;
  const goal = new THREE.Color(), shade = new THREE.Color(), one = { h: 0, s: 0, l: 0 };
  /** The same colour, as bright as asked, and as rich as asked. */
  const rich = (c: THREE.Color, much: number, bright: number) => { c.getHSL(one); return goal.setHSL(one.h, Math.min(1, one.s * much), 0.5).multiplyScalar(bright); };
  return {
    group, basket,
    /** step: where in the run she is, one full round for two steps. lift: 0 on the ground, 1 floating. */
    pose({ step, lift, lean, seconds, moving }: { step: number; lift: number; lean: number; seconds: number; moving: boolean }) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, seconds - last)), breath = Math.sin(seconds * 1.9);
      last = seconds;
      run += ((moving ? 1 : 0) - run) * Math.min(1, dt * 9);
      hop = Math.max(0, hop - dt * 3.6);
      const go = run * (1 - lift), air = lift, sin = Math.sin(step), bounce = Math.abs(sin);
      body.position.y = go * (bounce * 0.05 - 0.012) + (1 - run) * breath * 0.004;
      group.rotation.set(-0.05 * go - 0.16 * air, 0, lean);
      body.rotation.set(-0.09 * go - 0.06 * air, sin * 0.13 * go, -sin * 0.025 * go);
      head.rotation.set(0.07 * go + 0.16 * air + breath * 0.008, -sin * 0.1 * go, sin * 0.03 * go - lean * 0.5);
      legs.forEach((l, k) => {
        const p = step + k * Math.PI, float = Math.sin(seconds * 1.3 + k * 1.7);
        l.hip.position.y = 0.58 + go * bounce * 0.035;
        l.hip.rotation.set(go * (Math.sin(p) * 0.82 + 0.1) + air * (-0.42 - k * 0.2 + float * 0.07), 0, 0);
        l.knee.rotation.x = -(go * (0.18 + 1.25 * Math.max(0, Math.cos(p))) + air * (0.55 + k * 0.25 + float * 0.08));
      });
      const [left, right] = arms;
      left.shoulder.rotation.set(go * (-sin * 0.95 + 0.1) - air * 0.2, 0, -(0.2 + go * 0.1 + air * (0.85 + breath * 0.06)));
      left.elbow.rotation.set(go * (0.95 - sin * 0.3) + 0.12 + air * 0.1, 0, 0);
      // The right arm keeps the basket away from her legs
      const out = 0.62 + air * 0.35, down = -0.12 - air * 0.1, sway = sin * 0.22 * go;
      right.shoulder.rotation.set(sway, 0, out);
      right.elbow.rotation.set(0.12 + go * 0.12, 0, down);
      const jolt = Math.sin(hop * Math.PI) * hop;
      swing.rotation.set(-(sway + 0.12 + go * 0.12) + Math.sin(step - 0.9) * 0.16 * go - body.rotation.x, 0, -(out + down) - lean + Math.sin(step * 2 - 0.6) * 0.05 * go + breath * 0.02 * air);
      tub.scale.set(1 + jolt * 0.16, 1 - jolt * 0.2, 1 + jolt * 0.16);
      tub.position.y = -0.215 - jolt * 0.035;
      // What is loose follows a little later
      const late = Math.sin(step * 2 - 1.3);
      braids.forEach((b, k) => b.rotation.set(-(0.12 + go * (0.42 + late * 0.26) + air * (0.55 + 0.12 * Math.sin(seconds * 1.6 + k))), 0, (k ? 1 : -1) * (0.1 + go * 0.1 + air * 0.25) - sin * 0.16 * go - lean * 0.8));
      tail.rotation.set(-(0.05 + go * (0.35 + late * 0.22) + air * 0.5), 0, sin * 0.12 * go);
      pom.rotation.set(-go * (0.1 + late * 0.22), 0, -sin * 0.16 * go - lean * 0.6);
    },
    /** After pose: she holds her kantele before her, and her free hand plucks it. hold and pluck: 0 to 1. */
    kantele(hold: number, pluck: number) {
      zither.visible = hold > 0.01;
      if (!zither.visible) return;
      zither.position.y = 0.76 - (1 - hold) * 0.1; zither.rotation.set(0.5, 0.35, 0.12); zither.scale.setScalar(0.6 + 0.4 * hold);
      const { shoulder, elbow } = arms[0], turn = (r: THREE.Euler, x: number, z: number) => { r.x += (x - r.x) * hold; r.z += (z - r.z) * hold; };
      turn(shoulder.rotation, 0.62 + pluck * 0.16, -0.24); turn(elbow.rotation, 1.12 - pluck * 0.3, 0.3);
      head.rotation.x -= hold * 0.1 * (1 - pluck);
    },
    night(v: number) { skin.u.uSelf.value = 0.06 + v * 0.2; },
    /** The light of the scene. low sun: warm from ahead on the left. night: dim and blue green, with the northern lights on her edges. power: the climax. */
    light(l: { sky: THREE.Color; low: THREE.Color; lamp: THREE.Color; sun: number; night: number; power: number; hue: THREE.Color }, dt: number) {
      const t = Math.min(1, dt * 2.5), day = Math.max(0, Math.min(1, (l.sun - 0.8) / 2.1)), wild = Math.min(1, l.power), u = skin.u, dusk = day * (1 - day) * 4 * (1 - l.night), cloud = Math.max(0, 1 - Math.abs(l.night - 0.35) / 0.2) * (1 - wild);
      // All of her takes on the colour of the air
      shade.copy(l.sky).lerp(l.low, 0.25); shade.multiplyScalar(1 / Math.max(0.02, shade.r * 0.3 + shade.g * 0.5 + shade.b * 0.2));
      goal.setRGB(1, 1, 1).lerp(shade, 0.1 + 0.55 * dusk + 0.62 * l.night * (1 - 0.5 * wild)).multiplyScalar(0.74 + 0.3 * day - 0.12 * dusk - 0.3 * l.night + 0.34 * wild);
      goal.r = Math.min(1.25, goal.r); goal.g = Math.min(1.25, goal.g); goal.b = Math.min(1.35, goal.b);
      u.uAll.value.lerp(goal, t);
      shade.copy(l.lamp).lerp(l.low, 0.35 * dusk);
      rich(shade, 1.3, 1.6 + 0.5 * dusk + 0.9 * l.night);
      if (wild > 0) goal.lerp(shade.copy(l.hue).multiplyScalar(2.4), wild);
      u.uRim.value.lerp(goal, t);
      // The far side: violet at dusk, faint blue by night, and in the climax the next colour of the sky
      goal.copy(l.sky).multiplyScalar(0.2 + 2.6 * dusk + 3 * l.night);
      if (wild > 0) goal.lerp(shade.setRGB(l.hue.b, l.hue.r, l.hue.g).multiplyScalar(2), wild);
      u.uOther.value.lerp(goal, t);
      u.uUnder.value.lerp(goal.set('#ff9ec4').multiplyScalar(1.3 * cloud), t);
      if (wild > 0.05) u.uUnder.value.lerp(goal.copy(l.hue).multiplyScalar(0.35), t * wild);
    },
    lining(on: boolean) { reds.forEach(m => { m.visible = !on; }); linings.forEach(m => { m.visible = on; }); },
    /** How full the basket is, 0 to 1. */
    fill(part: number) { const n = Math.round(Math.max(0, Math.min(1, part)) * ends.length); found.geometry.setDrawRange(0, n ? ends[n - 1] : 0); },
    bump() { hop = 1; },
  };
}
