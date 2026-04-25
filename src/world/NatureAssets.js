import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeVertexColors } from './textureSample.js';

const ROOT = '/nature/FBX';

const TARGET_HEIGHTS = {
  tree: 4.6,
  palm: 5.4,
  willow: 5.0,
  bush: 1.0,
  cactus: 2.6,
  rock: 1.0,
  flower: 0.5,
  grass: 0.4,
  plant: 0.6,
  mushroom: 0.4,
  stump: 0.7,
  log: 0.7
};

export const ASSET_CATALOG = {
  oak: { kind: 'tree', files: ['CommonTree_1.fbx', 'CommonTree_3.fbx', 'CommonTree_5.fbx'] },
  oakAutumn: { kind: 'tree', files: ['CommonTree_Autumn_1.fbx', 'CommonTree_Autumn_3.fbx'] },
  oakDead: { kind: 'tree', files: ['CommonTree_Dead_1.fbx', 'CommonTree_Dead_3.fbx'] },
  oakDeadSnow: { kind: 'tree', files: ['CommonTree_Dead_Snow_1.fbx', 'CommonTree_Dead_Snow_3.fbx'] },
  oakSnow: { kind: 'tree', files: ['CommonTree_Snow_1.fbx', 'CommonTree_Snow_3.fbx'] },
  pine: { kind: 'tree', files: ['PineTree_1.fbx', 'PineTree_3.fbx', 'PineTree_5.fbx'] },
  pineSnow: { kind: 'tree', files: ['PineTree_Snow_1.fbx', 'PineTree_Snow_3.fbx'] },
  pineAutumn: { kind: 'tree', files: ['PineTree_Autumn_1.fbx', 'PineTree_Autumn_3.fbx'] },
  birch: { kind: 'tree', files: ['BirchTree_1.fbx', 'BirchTree_3.fbx', 'BirchTree_5.fbx'] },
  birchSnow: { kind: 'tree', files: ['BirchTree_Snow_1.fbx', 'BirchTree_Snow_3.fbx'] },
  birchAutumn: { kind: 'tree', files: ['BirchTree_Autumn_1.fbx', 'BirchTree_Autumn_3.fbx'] },
  birchDead: { kind: 'tree', files: ['BirchTree_Dead_1.fbx', 'BirchTree_Dead_3.fbx'] },
  birchDeadSnow: { kind: 'tree', files: ['BirchTree_Dead_Snow_1.fbx', 'BirchTree_Dead_Snow_3.fbx'] },
  palm: { kind: 'palm', files: ['PalmTree_1.fbx', 'PalmTree_2.fbx', 'PalmTree_3.fbx'] },
  willow: { kind: 'willow', files: ['Willow_1.fbx', 'Willow_3.fbx'] },
  willowDead: { kind: 'willow', files: ['Willow_Dead_1.fbx', 'Willow_Dead_3.fbx'] },
  willowSnow: { kind: 'willow', files: ['Willow_Snow_1.fbx', 'Willow_Snow_3.fbx'] },

  bush: { kind: 'bush', files: ['Bush_1.fbx', 'Bush_2.fbx'] },
  bushBerries: { kind: 'bush', files: ['BushBerries_1.fbx', 'BushBerries_2.fbx'] },
  bushSnow: { kind: 'bush', files: ['Bush_Snow_1.fbx', 'Bush_Snow_2.fbx'] },

  cactus: { kind: 'cactus', files: ['Cactus_1.fbx', 'Cactus_3.fbx', 'Cactus_5.fbx'] },
  cactusFlower: { kind: 'cactus', files: ['CactusFlower_1.fbx', 'CactusFlowers_2.fbx'] },

  rock: { kind: 'rock', files: ['Rock_1.fbx', 'Rock_3.fbx', 'Rock_5.fbx'] },
  rockMoss: { kind: 'rock', files: ['Rock_Moss_1.fbx', 'Rock_Moss_3.fbx'] },
  rockSnow: { kind: 'rock', files: ['Rock_Snow_1.fbx', 'Rock_Snow_3.fbx'] },

  flowers: { kind: 'flower', files: ['Flowers.fbx'] },
  grass: { kind: 'grass', files: ['Grass.fbx'] },
  plant: { kind: 'plant', files: ['Plant_1.fbx', 'Plant_2.fbx'] },
  stumpPlain: { kind: 'stump', files: ['TreeStump.fbx'] },
  stumpMoss: { kind: 'stump', files: ['TreeStump_Moss.fbx'] },
  stumpSnow: { kind: 'stump', files: ['TreeStump_Snow.fbx'] }
};

export class NatureAssets {
  constructor() {
    this.loader = new FBXLoader();
    this.cache = {};
    this._loaded = false;
  }

  async loadAll(onProgress) {
    const entries = Object.entries(ASSET_CATALOG);
    let total = 0;
    for (const [, def] of entries) total += def.files.length;
    let done = 0;

    for (const [groupName, def] of entries) {
      this.cache[groupName] = [];
      for (const file of def.files) {
        try {
          const geom = await this._loadOne(`${ROOT}/${file}`, def.kind);
          if (geom) this.cache[groupName].push(geom);
        } catch (err) {
          console.warn(`Failed to load ${file}`, err);
        }
        done++;
        if (onProgress) onProgress(done, total);
      }
    }

    this._loaded = true;
  }

  async _loadOne(path, kind) {
    const fbx = await this.loader.loadAsync(path);
    const meshGeoms = [];
    fbx.updateMatrixWorld(true);
    fbx.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      const baked = bakeVertexColors(g, child.material);
      const stripped = new THREE.BufferGeometry();
      stripped.setAttribute('position', baked.attributes.position);
      stripped.setAttribute('normal', baked.attributes.normal || (() => { baked.computeVertexNormals(); return baked.attributes.normal; })());
      stripped.setAttribute('color', baked.attributes.color);
      meshGeoms.push(stripped);
    });

    if (meshGeoms.length === 0) return null;

    let merged;
    try {
      merged = meshGeoms.length === 1 ? meshGeoms[0] : mergeGeometries(meshGeoms, false);
    } catch {
      return null;
    }
    if (!merged) return null;

    const box = new THREE.Box3().setFromBufferAttribute(merged.attributes.position);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = TARGET_HEIGHTS[kind] ?? 1.0;
    const scale = size.y > 0 ? targetH / size.y : 1.0;
    merged.scale(scale, scale, scale);

    box.setFromBufferAttribute(merged.attributes.position);
    merged.translate(0, -box.min.y, 0);

    merged.computeVertexNormals();
    return merged;
  }

  pick(groupName, rand = Math.random) {
    const arr = this.cache[groupName];
    if (!arr || arr.length === 0) return null;
    const i = Math.floor(rand() * arr.length);
    return arr[i] || null;
  }

  get(groupName) {
    return this.cache[groupName] || [];
  }
}
