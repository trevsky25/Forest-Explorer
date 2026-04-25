import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TRUNK_BROWN = new THREE.Color(0x5a3a1f);
const TRUNK_BIRCH = new THREE.Color(0xd9d4c4);
const LEAF_OAK = new THREE.Color(0x4a6d33);
const LEAF_PINE = new THREE.Color(0x2f5236);
const LEAF_BIRCH = new THREE.Color(0x7ea15c);
const SHRUB_GREEN = new THREE.Color(0x4f6e3a);

function colorize(geom, color) {
  const count = geom.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

function part(geom, color, opts = {}) {
  if (opts.scale) {
    const s = opts.scale;
    geom.scale(Array.isArray(s) ? s[0] : s, Array.isArray(s) ? s[1] : s, Array.isArray(s) ? s[2] : s);
  }
  if (opts.translate) {
    const [x, y, z] = opts.translate;
    geom.translate(x, y, z);
  }
  const flat = geom.index ? geom.toNonIndexed() : geom;
  return colorize(flat, color);
}

export function createOakGeometry() {
  const parts = [
    part(new THREE.CylinderGeometry(0.22, 0.32, 3.5, 8), TRUNK_BROWN, { translate: [0, 1.75, 0] }),
    part(new THREE.IcosahedronGeometry(1.6, 1), LEAF_OAK, { translate: [0, 4.0, 0] }),
    part(new THREE.IcosahedronGeometry(1.2, 1), LEAF_OAK, { translate: [0.9, 3.6, 0.4] }),
    part(new THREE.IcosahedronGeometry(1.2, 1), LEAF_OAK, { translate: [-0.7, 3.7, -0.6] }),
    part(new THREE.IcosahedronGeometry(1.0, 1), LEAF_OAK, { translate: [0.0, 4.8, 0.0] })
  ];
  return mergeGeometries(parts, false);
}

export function createPineGeometry() {
  const parts = [
    part(new THREE.CylinderGeometry(0.16, 0.24, 4.5, 8), TRUNK_BROWN, { translate: [0, 2.25, 0] }),
    part(new THREE.ConeGeometry(1.6, 2.0, 8), LEAF_PINE, { translate: [0, 3.5, 0] }),
    part(new THREE.ConeGeometry(1.2, 1.6, 8), LEAF_PINE, { translate: [0, 4.6, 0] }),
    part(new THREE.ConeGeometry(0.8, 1.4, 8), LEAF_PINE, { translate: [0, 5.7, 0] })
  ];
  return mergeGeometries(parts, false);
}

export function createBirchGeometry() {
  const parts = [
    part(new THREE.CylinderGeometry(0.14, 0.18, 5.0, 8), TRUNK_BIRCH, { translate: [0, 2.5, 0] }),
    part(new THREE.IcosahedronGeometry(1.1, 1), LEAF_BIRCH, { scale: [1.0, 1.4, 1.0], translate: [0, 4.6, 0] }),
    part(new THREE.IcosahedronGeometry(0.9, 1), LEAF_BIRCH, { scale: [1.0, 1.2, 1.0], translate: [0.5, 5.4, -0.3] }),
    part(new THREE.IcosahedronGeometry(0.8, 1), LEAF_BIRCH, { scale: [1.0, 1.2, 1.0], translate: [-0.4, 5.0, 0.4] })
  ];
  return mergeGeometries(parts, false);
}

export function createShrubGeometry() {
  const parts = [
    part(new THREE.IcosahedronGeometry(0.5, 1), SHRUB_GREEN, { translate: [0, 0.4, 0] }),
    part(new THREE.IcosahedronGeometry(0.4, 1), SHRUB_GREEN, { translate: [0.4, 0.35, 0.2] }),
    part(new THREE.IcosahedronGeometry(0.35, 1), SHRUB_GREEN, { translate: [-0.35, 0.3, -0.25] })
  ];
  return mergeGeometries(parts, false);
}

export function createGrassBladeGeometry() {
  const geom = new THREE.PlaneGeometry(0.08, 0.45, 1, 1);
  geom.translate(0, 0.225, 0);
  return geom;
}

const ROCK_GREY = new THREE.Color(0x6e6a64);
const ROCK_DARK = new THREE.Color(0x4a4640);
const CACTUS_GREEN = new THREE.Color(0x4f7a4a);
const SNOW_WHITE = new THREE.Color(0xf2f4f6);
const MUSHROOM_STEM = new THREE.Color(0xeae0c8);
const MUSHROOM_CAP_RED = new THREE.Color(0xb83a2c);
const MUSHROOM_CAP_BROWN = new THREE.Color(0x7a5236);

const FLOWER_COLORS = [0xff5a82, 0xffd24a, 0xa9c8ff, 0xe8e8e8, 0xc78ad9];

function jitterIcosahedron(geom, seed) {
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const j = ((i * 9301 + seed * 49297) % 233280) / 233280;
    const k = ((i * 4523 + seed * 27361) % 233280) / 233280;
    const m = ((i * 7919 + seed * 11173) % 233280) / 233280;
    const f = 0.85 + j * 0.3;
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * (0.85 + k * 0.3), pos.getZ(i) * (0.85 + m * 0.3));
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

export function createRockGeometry() {
  const parts = [
    part(jitterIcosahedron(new THREE.IcosahedronGeometry(0.5, 0), 11), ROCK_GREY, { translate: [0, 0.35, 0] }),
    part(jitterIcosahedron(new THREE.IcosahedronGeometry(0.35, 0), 17), ROCK_DARK, { translate: [0.45, 0.22, 0.1] }),
    part(jitterIcosahedron(new THREE.IcosahedronGeometry(0.28, 0), 23), ROCK_GREY, { translate: [-0.30, 0.18, -0.32] })
  ];
  return mergeGeometries(parts, false);
}

export function createCactusGeometry() {
  const parts = [
    part(new THREE.CylinderGeometry(0.32, 0.36, 2.4, 8), CACTUS_GREEN, { translate: [0, 1.2, 0] }),
    part(new THREE.SphereGeometry(0.32, 8, 6), CACTUS_GREEN, { translate: [0, 2.4, 0] }),
    part(new THREE.CylinderGeometry(0.18, 0.20, 0.9, 8), CACTUS_GREEN, { translate: [0.45, 1.45, 0] }),
    part(new THREE.SphereGeometry(0.20, 8, 6), CACTUS_GREEN, { translate: [0.45, 1.9, 0] }),
    part(new THREE.CylinderGeometry(0.16, 0.18, 0.7, 8), CACTUS_GREEN, { translate: [-0.40, 1.55, 0] }),
    part(new THREE.SphereGeometry(0.18, 8, 6), CACTUS_GREEN, { translate: [-0.40, 1.90, 0] })
  ];
  return mergeGeometries(parts, false);
}

export function createSnowDriftGeometry() {
  const parts = [
    part(jitterIcosahedron(new THREE.IcosahedronGeometry(0.7, 0), 31), SNOW_WHITE, { scale: [1.0, 0.45, 1.0], translate: [0, 0.18, 0] }),
    part(jitterIcosahedron(new THREE.IcosahedronGeometry(0.5, 0), 37), SNOW_WHITE, { scale: [1.0, 0.4, 1.0], translate: [0.55, 0.12, 0.3] })
  ];
  return mergeGeometries(parts, false);
}

export function createMushroomGeometry(capColor = MUSHROOM_CAP_RED) {
  const parts = [
    part(new THREE.CylinderGeometry(0.06, 0.08, 0.32, 8), MUSHROOM_STEM, { translate: [0, 0.16, 0] }),
    part(new THREE.SphereGeometry(0.18, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), capColor, { translate: [0, 0.32, 0] })
  ];
  return mergeGeometries(parts, false);
}

export function createMushroomVariants() {
  return [
    createMushroomGeometry(MUSHROOM_CAP_RED),
    createMushroomGeometry(MUSHROOM_CAP_BROWN)
  ];
}

export function createFlowerGeometry(colorHex) {
  const c = new THREE.Color(colorHex);
  const stemColor = new THREE.Color(0x6a8a4f);
  const parts = [
    part(new THREE.CylinderGeometry(0.012, 0.018, 0.36, 6), stemColor, { translate: [0, 0.18, 0] }),
    part(new THREE.IcosahedronGeometry(0.07, 0), c, { translate: [0, 0.40, 0] })
  ];
  return mergeGeometries(parts, false);
}

export function createFlowerVariants() {
  return FLOWER_COLORS.map(createFlowerGeometry);
}
