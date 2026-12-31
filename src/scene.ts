import type * as THREE from 'three';
/** What every scene on top of the forest gets, once per picture. zOf tells where a bar line is: she stands at z = 0, the way ahead is negative. */
export type Now = { at: number; seconds: number; dt: number; boom: number; soft: boolean; moving: boolean; zOf: (bar: number) => number };
export type Scene = { group: THREE.Object3D; draw: (now: Now) => void; played?: (lane: number, x: number) => void };
