import * as THREE from 'three';

// The shapes are coloured corner by corner, and most of them ask for the same few colours again and again. Reading a colour from its text
// once instead of half a million times makes the first page ready seconds sooner. Nothing looks different. This file has to be loaded first.
const known = new Map<string, THREE.Color>(), read = THREE.Color.prototype.setStyle;
THREE.Color.prototype.setStyle = function (this: THREE.Color, style: string, space?: THREE.ColorSpace) {
  if (space !== undefined && space !== THREE.SRGBColorSpace) return read.call(this, style, space) as THREE.Color;
  let c = known.get(style);
  if (!c) { c = new THREE.Color(1, 1, 1); read.call(c, style); if (known.size < 4000) known.set(style, c); }
  this.r = c.r; this.g = c.g; this.b = c.b;
  return this;
} as typeof read;
