import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PICKUP_RANGE = 1.4;
const BOB_SPEED = 1.3;
const BOB_AMP = 0.07;

export const ITEM_TYPES = {
  log:       { name: 'Logs',       color: 0xa67a4a, glow: 0xc69a5a, build: null },
  sapling:   { name: 'Saplings',   color: 0x7ba84a, glow: 0xa8d770, build: null },
  stone:     { name: 'Stones',     color: 0x8a8a8a, glow: 0xc8c8c8, build: 'stone' },
  mushroom:  { name: 'Mushrooms',  color: 0xb83a2c, glow: 0xff8a6a, build: 'mushroom' },
  berry:     { name: 'Berries',    color: 0xc02850, glow: 0xff7090, build: 'berry' },
  flower:    { name: 'Flowers',    color: 0xe87aa8, glow: 0xffaad8, build: 'flower' },
  pinecone:  { name: 'Pinecones',  color: 0x7a4a2c, glow: 0xb88a5a, build: 'pinecone' },
  crystal:   { name: 'Crystals',   color: 0x9adcff, glow: 0xc8ecff, build: 'crystal' },
  feather:   { name: 'Feathers',   color: 0xf0e6c4, glow: 0xfff8d8, build: 'feather' }
};

const BIOME_SPAWN = {
  greenwood:     { mushroom: 1.4, berry: 1.0, flower: 0.8, stone: 0.8, feather: 0.2 },
  pineHighlands: { pinecone: 1.6, stone: 1.2, mushroom: 0.6, crystal: 0.3 },
  birchmoor:     { mushroom: 1.4, flower: 0.9, berry: 0.6, stone: 0.5 },
  ashenHollow:   { stone: 1.5, crystal: 0.4, feather: 0.3 },
  desert:        { stone: 1.6, feather: 0.4 },
  snow:          { crystal: 1.0, pinecone: 0.8, stone: 0.6 },
  rainforest:    { mushroom: 1.4, flower: 1.2, berry: 1.0, feather: 0.4 },
  meadow:        { flower: 1.8, berry: 0.6, feather: 0.3 }
};

const COLLECTIBLES_PER_CHUNK = 5;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function buildCollectibleGeometry(kind) {
  const c = new THREE.Color(ITEM_TYPES[kind].color);
  const stem = new THREE.Color(0x6a8a4f);
  if (kind === 'stone') {
    const g = new THREE.IcosahedronGeometry(0.18, 0);
    return colorize(g.toNonIndexed ? g.toNonIndexed() : g, c);
  }
  if (kind === 'mushroom') {
    const stemG = new THREE.CylinderGeometry(0.04, 0.05, 0.2, 8);
    stemG.translate(0, 0.10, 0);
    const capG = new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    capG.translate(0, 0.20, 0);
    const a = colorize((stemG.index ? stemG.toNonIndexed() : stemG), new THREE.Color(0xeae0c8));
    const b = colorize((capG.index ? capG.toNonIndexed() : capG), c);
    return mergeGeometries([a, b], false);
  }
  if (kind === 'berry') {
    const stemG = new THREE.CylinderGeometry(0.01, 0.012, 0.15, 6);
    stemG.translate(0, 0.075, 0);
    const ball1 = new THREE.SphereGeometry(0.05, 8, 6);
    ball1.translate(0, 0.18, 0);
    const ball2 = new THREE.SphereGeometry(0.045, 8, 6);
    ball2.translate(0.05, 0.13, 0);
    const ball3 = new THREE.SphereGeometry(0.045, 8, 6);
    ball3.translate(-0.05, 0.13, 0);
    const a = colorize((stemG.index ? stemG.toNonIndexed() : stemG), stem);
    const b = colorize((ball1.index ? ball1.toNonIndexed() : ball1), c);
    const cG = colorize((ball2.index ? ball2.toNonIndexed() : ball2), c);
    const d = colorize((ball3.index ? ball3.toNonIndexed() : ball3), c);
    return mergeGeometries([a, b, cG, d], false);
  }
  if (kind === 'flower') {
    const stemG = new THREE.CylinderGeometry(0.012, 0.015, 0.28, 6);
    stemG.translate(0, 0.14, 0);
    const petalG = new THREE.IcosahedronGeometry(0.07, 0);
    petalG.translate(0, 0.32, 0);
    const a = colorize((stemG.index ? stemG.toNonIndexed() : stemG), stem);
    const b = colorize((petalG.index ? petalG.toNonIndexed() : petalG), c);
    return mergeGeometries([a, b], false);
  }
  if (kind === 'pinecone') {
    const g = new THREE.ConeGeometry(0.08, 0.22, 8);
    g.translate(0, 0.11, 0);
    return colorize(g.index ? g.toNonIndexed() : g, c);
  }
  if (kind === 'crystal') {
    const g = new THREE.OctahedronGeometry(0.16, 0);
    g.translate(0, 0.16, 0);
    return colorize(g.toNonIndexed ? g.toNonIndexed() : g, c);
  }
  if (kind === 'feather') {
    const g = new THREE.PlaneGeometry(0.06, 0.32);
    g.translate(0, 0.16, 0);
    return colorize(g.toNonIndexed ? g.toNonIndexed() : g, c);
  }
  const fallback = new THREE.IcosahedronGeometry(0.14, 0);
  return colorize(fallback.toNonIndexed ? fallback.toNonIndexed() : fallback, c);
}

function pickFromMix(mix, rand) {
  const entries = Object.entries(mix);
  let total = 0;
  for (const [, w] of entries) total += w;
  let r = rand() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[0][0];
}

export class CollectibleSystem {
  constructor(scene, world, player, hud, toast) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.hud = hud;
    this.toast = toast;

    this.inventory = {
      log: 0, sapling: 12,
      stone: 0, mushroom: 0, berry: 0, flower: 0,
      pinecone: 0, crystal: 0, feather: 0
    };

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.7,
      metalness: 0.0,
      emissive: 0xffffff,
      emissiveIntensity: 0.0
    });

    this._geomCache = {};
    for (const [k, def] of Object.entries(ITEM_TYPES)) {
      if (def.build) this._geomCache[k] = buildCollectibleGeometry(def.build);
    }

    const haloGeom = new THREE.RingGeometry(0.32, 0.42, 18);
    haloGeom.rotateX(-Math.PI / 2);
    this._haloGeom = haloGeom;

    this.active = [];
    this.pickedIds = new Set();
    this.spawnedChunks = new Set();
    this._elapsed = 0;

    this.world.onChunkLoaded((records, chunkInfo) => {
      this._spawnInChunk(chunkInfo);
    });

    this.refreshHud();
  }

  add(kind, n = 1) {
    if (this.inventory[kind] === undefined) return;
    this.inventory[kind] += n;
    this.refreshHud();
  }

  use(kind, n = 1) {
    if (!this.inventory[kind] || this.inventory[kind] < n) return false;
    this.inventory[kind] -= n;
    this.refreshHud();
    return true;
  }

  count(kind) {
    return this.inventory[kind] || 0;
  }

  refreshHud() {
    if (this.hud && this.hud.updateInventory) {
      this.hud.updateInventory(this.inventory);
    }
  }

  _spawnInChunk(chunkInfo) {
    if (!chunkInfo) return;
    const id = chunkInfo.id;
    if (this.spawnedChunks.has(id)) return;
    this.spawnedChunks.add(id);

    const baseX = chunkInfo.cx * 32;
    const baseZ = chunkInfo.cz * 32;
    const seed = ((chunkInfo.cx * 73856093) ^ (chunkInfo.cz * 19349663) ^ 0xc011) >>> 0;
    const rand = mulberry32(seed);

    for (let i = 0; i < COLLECTIBLES_PER_CHUNK; i++) {
      const lx = rand() * 32;
      const lz = rand() * 32;
      const wx = baseX + lx;
      const wz = baseZ + lz;
      const biome = this.world.biomes.biomeAt(wx, wz);
      const mix = BIOME_SPAWN[biome.id];
      if (!mix) continue;
      const kind = pickFromMix(mix, rand);
      if (!kind) continue;
      if (rand() > 0.7) continue;

      const itemId = `${id}_${i}_${kind}`;
      if (this.pickedIds.has(itemId)) continue;

      const wy = this.world.getHeightAt(wx, wz);
      this._spawn(kind, wx, wy, wz, itemId);
    }
  }

  _spawn(kind, x, y, z, itemId) {
    const geom = this._geomCache[kind];
    if (!geom) return;
    const mesh = new THREE.Mesh(geom, this.material);
    mesh.position.set(x, y + 0.25, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    this.scene.add(mesh);

    const def = ITEM_TYPES[kind];
    const haloMat = new THREE.MeshBasicMaterial({
      color: def.glow,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    const halo = new THREE.Mesh(this._haloGeom, haloMat);
    halo.position.set(x, y + 0.04, z);
    halo.renderOrder = 1;
    this.scene.add(halo);

    this.active.push({
      kind, x, y, z,
      mesh, halo,
      baseY: y + 0.25,
      phase: Math.random() * Math.PI * 2,
      itemId
    });
  }

  update(dt) {
    this._elapsed += dt;
    const p = this.player.position;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const c = this.active[i];
      c.mesh.position.y = c.baseY + Math.sin(this._elapsed * BOB_SPEED + c.phase) * BOB_AMP;
      c.mesh.rotation.y += dt * 0.6;
      c.halo.material.opacity = 0.30 + Math.sin(this._elapsed * 2.0 + c.phase) * 0.18;

      const dx = c.x - p.x;
      const dz = c.z - p.z;
      if (dx * dx + dz * dz < PICKUP_RANGE * PICKUP_RANGE) {
        this._pickup(c, i);
      }
    }
  }

  _pickup(c, index) {
    this.scene.remove(c.mesh);
    this.scene.remove(c.halo);
    if (c.halo.material) c.halo.material.dispose();
    this.active.splice(index, 1);
    this.pickedIds.add(c.itemId);
    this.add(c.kind, 1);
    if (this.toast) {
      const def = ITEM_TYPES[c.kind];
      const a = ['a', 'e', 'i', 'o', 'u'].includes(def.name[0].toLowerCase()) ? 'an' : 'a';
      this.toast.show(`+1 ${def.name.slice(0, -1)}`, { duration: 1400, kind: 'event' });
    }
  }

  serialize() {
    return {
      inventory: { ...this.inventory },
      pickedIds: Array.from(this.pickedIds)
    };
  }

  restore(data) {
    if (!data) return;
    if (data.inventory) {
      Object.assign(this.inventory, data.inventory);
      this.refreshHud();
    }
    if (Array.isArray(data.pickedIds)) {
      this.pickedIds = new Set(data.pickedIds);
    }
  }
}
