import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeVertexColors } from './textureSample.js';

const BUILD_ROOT = '/village/Buildings/FBX';
const PROPS_ROOT = '/village/Props/FBX';
const RUIN_ROOT = '/retrofantasy/Models/fbx';

const BUILDINGS = {
  house1: { path: `${BUILD_ROOT}/House_1.fbx`, radius: 3.6, center: 'base' },
  house2: { path: `${BUILD_ROOT}/House_2.fbx`, radius: 3.6, center: 'base' },
  house3: { path: `${BUILD_ROOT}/House_3.fbx`, radius: 3.6, center: 'base' },
  house4: { path: `${BUILD_ROOT}/House_4.fbx`, radius: 3.6, center: 'base' },
  inn: { path: `${BUILD_ROOT}/Inn.fbx`, radius: 4.5, center: 'base' },
  blacksmith: { path: `${BUILD_ROOT}/Blacksmith.fbx`, radius: 4.0, center: 'base' },
  mill: { path: `${BUILD_ROOT}/Mill.fbx`, radius: 4.0, center: 'base' },
  sawmill: { path: `${BUILD_ROOT}/Sawmill.fbx`, radius: 4.0, center: 'base' },
  stable: { path: `${BUILD_ROOT}/Stable.fbx`, radius: 4.0, center: 'base' },
  bellTower: { path: `${BUILD_ROOT}/Bell_Tower.fbx`, radius: 2.4, center: 'base' }
};

const PROPS = {
  well: { path: `${PROPS_ROOT}/Well.fbx`, radius: 1.2 },
  gazebo: { path: `${PROPS_ROOT}/Gazebo.fbx`, radius: 2.5 },
  bonfireLit: { path: `${PROPS_ROOT}/Bonfire_Lit.fbx`, radius: 1.0 },
  bench1: { path: `${PROPS_ROOT}/Bench_1.fbx`, radius: 0.7 },
  bench2: { path: `${PROPS_ROOT}/Bench_2.fbx`, radius: 0.7 },
  marketStand1: { path: `${PROPS_ROOT}/MarketStand_1.fbx`, radius: 1.6 },
  marketStand2: { path: `${PROPS_ROOT}/MarketStand_2.fbx`, radius: 1.6 },
  cart: { path: `${PROPS_ROOT}/Cart.fbx`, radius: 1.4 },
  barrel: { path: `${PROPS_ROOT}/Barrel.fbx`, radius: 0.4 },
  crate: { path: `${PROPS_ROOT}/Crate.fbx`, radius: 0.5 },
  hay: { path: `${PROPS_ROOT}/Hay.fbx`, radius: 0.9 },
  bags: { path: `${PROPS_ROOT}/Bags.fbx`, radius: 0.5 },
  fence: { path: `${PROPS_ROOT}/Fence.fbx`, radius: 0.4 },
  pathStraight: { path: `${PROPS_ROOT}/Path_Straight.fbx`, radius: 0, walkable: true },
  pathSquare: { path: `${PROPS_ROOT}/Path_Square.fbx`, radius: 0, walkable: true }
};

const RUINS = {
  tower: { path: `${RUIN_ROOT}/tower.fbx`, radius: 1.8 },
  towerBase: { path: `${RUIN_ROOT}/tower-base.fbx`, radius: 2.0 },
  towerPaint: { path: `${RUIN_ROOT}/tower-paint.fbx`, radius: 1.8 },
  column: { path: `${RUIN_ROOT}/column.fbx`, radius: 0.6 },
  columnDamaged: { path: `${RUIN_ROOT}/column-damaged.fbx`, radius: 0.6 },
  wallFortified: { path: `${RUIN_ROOT}/wall-fortified.fbx`, radius: 1.5 },
  wallFortifiedGate: { path: `${RUIN_ROOT}/wall-fortified-gate.fbx`, radius: 1.5 },
  battlement: { path: `${RUIN_ROOT}/battlement.fbx`, radius: 1.2 }
};

export class VillageAssets {
  constructor() {
    this.loader = new FBXLoader();
    this.cache = {};
    this.props = {};
    this.ruins = {};
  }

  async loadAll(onProgress) {
    const allEntries = [
      ...Object.entries(BUILDINGS).map(([k, v]) => ['building', k, v]),
      ...Object.entries(PROPS).map(([k, v]) => ['prop', k, v]),
      ...Object.entries(RUINS).map(([k, v]) => ['ruin', k, v])
    ];
    let done = 0;
    const total = allEntries.length;

    for (const [kind, name, def] of allEntries) {
      try {
        const { geometry } = await this._loadOne(def.path);
        const target = kind === 'building' ? this.cache : kind === 'prop' ? this.props : this.ruins;
        target[name] = { geometry, def };
      } catch (err) {
        console.warn(`Failed to load asset ${name}`, err);
      }
      done++;
      if (onProgress) onProgress(done, total);
    }
  }

  async _loadOne(path) {
    const fbx = await this.loader.loadAsync(path);
    fbx.updateMatrixWorld(true);
    const geoms = [];
    fbx.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      const baked = bakeVertexColors(g, child.material);
      const stripped = new THREE.BufferGeometry();
      stripped.setAttribute('position', baked.attributes.position);
      stripped.setAttribute('normal', baked.attributes.normal || (() => { baked.computeVertexNormals(); return baked.attributes.normal; })());
      stripped.setAttribute('color', baked.attributes.color);
      geoms.push(stripped);
    });
    if (geoms.length === 0) throw new Error('No mesh in FBX');
    let merged = geoms.length === 1 ? geoms[0] : mergeGeometries(geoms, false);
    if (!merged) throw new Error('Merge failed');

    const box = new THREE.Box3().setFromBufferAttribute(merged.attributes.position);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = this._targetHeight(path, size.y);
    const scale = size.y > 0 ? targetH / size.y : 1.0;
    merged.scale(scale, scale, scale);

    const scaledBox = new THREE.Box3().setFromBufferAttribute(merged.attributes.position);
    merged.translate(0, -scaledBox.min.y, 0);

    return { geometry: merged, baseY: 0 };
  }

  _targetHeight(path, currentH) {
    const f = path.toLowerCase();
    if (f.includes('bell_tower')) return 8.5;
    if (f.includes('inn')) return 6.0;
    if (f.includes('blacksmith')) return 5.5;
    if (f.includes('mill') || f.includes('sawmill')) return 6.5;
    if (f.includes('stable')) return 5.0;
    if (f.includes('house')) return 5.0;
    if (f.includes('gazebo')) return 4.0;
    if (f.includes('well')) return 1.6;
    if (f.includes('bonfire')) return 1.6;
    if (f.includes('marketstand')) return 2.6;
    if (f.includes('cart')) return 1.6;
    if (f.includes('hay')) return 1.2;
    if (f.includes('bench')) return 1.0;
    if (f.includes('barrel')) return 1.1;
    if (f.includes('crate')) return 0.9;
    if (f.includes('bags') || f.includes('bag')) return 0.8;
    if (f.includes('fence')) return 1.0;
    if (f.includes('path')) return 0.05;
    if (f.includes('retrofantasy')) {
      if (f.includes('tower-base')) return 4.0;
      if (f.includes('tower')) return 7.5;
      if (f.includes('column')) return 3.5;
      if (f.includes('wall-fortified-gate')) return 4.0;
      if (f.includes('wall-fortified')) return 3.0;
      if (f.includes('battlement')) return 2.2;
    }
    return currentH;
  }

  getBuilding(name) { return this.cache[name] || null; }
  getProp(name) { return this.props[name] || null; }
  getRuin(name) { return this.ruins[name] || null; }
}

export const BUILDING_NAMES = Object.keys(BUILDINGS);
export const PROP_NAMES = Object.keys(PROPS);
