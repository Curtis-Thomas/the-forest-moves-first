import * as THREE from 'three';

/** The same soft random pattern was worked out again for every point of the ground, the clouds and the old spruces, in every picture.
 *  Now the graphics card works out its corners once, at the start, and then only looks them up. What is seen stays the same. */
function bake(renderer: THREE.WebGLRenderer, wide: number, high: number, left: number, round: boolean) {
  const t = new THREE.WebGLRenderTarget(wide, high, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping });
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `void main() { vec2 p = floor(gl_FragCoord.xy) + vec2(${left.toFixed(1)}, 0.0); gl_FragColor = vec4(fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85), 0.0, 0.0, 1.0); }`,
  });
  const g = new THREE.PlaneGeometry(2, 2), sheet = new THREE.Mesh(g, m), scene = new THREE.Scene(), before = renderer.getRenderTarget();
  sheet.frustumCulled = false;
  scene.add(sheet);
  renderer.setRenderTarget(t);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(before);
  g.dispose(); m.dispose();
  return t.texture;
}
/** round: repeats every 289 steps, for the ground and the clouds. trunk: wide to both sides and not high, for the spruces. */
export const ROUND = { value: null as THREE.Texture | null }, TRUNK = { value: null as THREE.Texture | null };
const SIDE = 300, WIDE = 2 * SIDE, HIGH = 170;
export function bakeNoise(renderer: THREE.WebGLRenderer) {
  ROUND.value = bake(renderer, 289, 289, 0, true);
  TRUNK.value = bake(renderer, WIDE, HIGH, -SIDE, false);
}
const look = (name: string, map: string, at: string) => `uniform sampler2D ${map}; float ${name}(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return texture2D(${map}, ${at}).r; }`;
export const roundNoise = (name: string) => look(name, 'uRound', '(mod(i, 289.0) + f + 0.5) / 289.0');
export const trunkNoise = (name: string) => look(name, 'uTrunk', `(i + f + vec2(${SIDE}.5, 0.5)) / vec2(${WIDE}.0, ${HIGH}.0)`);
