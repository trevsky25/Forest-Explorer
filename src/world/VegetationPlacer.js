import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { CHUNK_SIZE } from './Chunk.js';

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

function chunkSeed(seed, cx, cz) {
  const a = ((cx * 73856093) ^ (cz * 19349663) ^ seed) >>> 0;
  return a;
}

const TREES_PER_CHUNK = 28;
const SHRUBS_PER_CHUNK = 18;
const DECOR_PER_CHUNK = 30;

const BIOME_TREE_GROUPS = {
  greenwood: { oak: 'oak', pine: 'pine', birch: 'birch' },
  pineHighlands: { oak: 'oak', pine: 'pine', birch: 'birch' },
  birchmoor: { oak: 'oak', pine: 'pine', birch: 'birch' },
  ashenHollow: { oak: 'oakDead', pine: 'willowDead', birch: 'birchDead' },
  desert: { oak: 'palm', pine: 'palm', birch: 'palm' },
  snow: { oak: 'oakSnow', pine: 'pineSnow', birch: 'birchSnow' },
  rainforest: { oak: 'oak', pine: 'palm', birch: 'willow' },
  meadow: { oak: 'oakAutumn', pine: 'pineAutumn', birch: 'birchAutumn' }
};

const BIOME_SHRUB_GROUPS = {
  greenwood: ['bush', 'bushBerries'],
  pineHighlands: ['bush'],
  birchmoor: ['bush', 'bushBerries'],
  ashenHollow: ['bush'],
  desert: ['cactus'],
  snow: ['bushSnow'],
  rainforest: ['bushBerries', 'plant'],
  meadow: ['bush', 'plant']
};

const BIOME_DECOR_MIX = {
  greenwood: { rockMoss: 0.35, flowers: 0.30, grass: 0.25, stumpMoss: 0.10 },
  pineHighlands: { rock: 0.55, rockMoss: 0.25, stumpMoss: 0.20 },
  birchmoor: { flowers: 0.40, plant: 0.30, rockMoss: 0.20, stumpMoss: 0.10 },
  ashenHollow: { rock: 0.70, stumpPlain: 0.30 },
  desert: { cactusFlower: 0.50, rock: 0.50 },
  snow: { rockSnow: 0.65, stumpSnow: 0.35 },
  rainforest: { plant: 0.45, flowers: 0.25, rockMoss: 0.20, stumpMoss: 0.10 },
  meadow: { flowers: 0.65, grass: 0.30, stumpMoss: 0.05 }
};

export class VegetationPlacer {
  constructor(seed = 1234567, natureAssets = null, exclusionZones = []) {
    this.seed = seed;
    this.assets = natureAssets;
    this.exclusionZones = exclusionZones || [];
    const rand = mulberry32(seed + 99);
    this.densityNoise = createNoise2D(rand);

    this.windMaterials = [];

    this._material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      flatShading: false
    });
  }

  _isExcluded(x, z) {
    for (const zone of this.exclusionZones) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      if (dx * dx + dz * dz < zone.radius * zone.radius) return true;
    }
    return false;
  }

  updateWind() {}

  populateChunk(chunk, terrainGen, biomeManager) {
    const cx = chunk.cx;
    const cz = chunk.cz;
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;
    const seed = chunkSeed(this.seed, cx, cz);
    const rand = mulberry32(seed);

    const tmpObj = new THREE.Object3D();
    const records = [];
    const colliders = [];

    const treeBuckets = new Map();
    const shrubBuckets = new Map();
    const decorBuckets = new Map();

    for (let i = 0; i < TREES_PER_CHUNK; i++) {
      const lx = rand() * CHUNK_SIZE;
      const lz = rand() * CHUNK_SIZE;
      const wx = baseX + lx;
      const wz = baseZ + lz;
      if (this._isExcluded(wx, wz)) continue;

      const biome = biomeManager.biomeAt(wx, wz);
      const density = (this.densityNoise(wx * 0.02, wz * 0.02) * 0.5 + 0.5) * biome.treeDensityMul;
      if (rand() > density) continue;
      if (biome.treeMix.length === 0) continue;

      const wy = terrainGen.height(wx, wz);
      const slope = this._slopeAt(terrainGen, wx, wz);
      if (slope > 0.6) continue;

      const baseSpecies = biomeManager.pickTreeSpecies(biome, rand);
      if (!baseSpecies) continue;
      const groupName = BIOME_TREE_GROUPS[biome.id]?.[baseSpecies] || baseSpecies;
      const variants = this.assets ? this.assets.get(groupName) : [];
      if (!variants || variants.length === 0) continue;
      const variantIdx = Math.floor(rand() * variants.length);
      const geom = variants[variantIdx];

      const rotY = rand() * Math.PI * 2;
      const s = 0.85 + rand() * 0.4;
      tmpObj.position.set(wx, wy, wz);
      tmpObj.rotation.set(0, rotY, 0);
      tmpObj.scale.set(s, s, s);
      tmpObj.updateMatrix();

      const key = `${groupName}_${variantIdx}`;
      let bucket = treeBuckets.get(key);
      if (!bucket) {
        bucket = { geom, matrices: [], baseSpecies };
        treeBuckets.set(key, bucket);
      }
      const indexInBucket = bucket.matrices.length;
      bucket.matrices.push(tmpObj.matrix.clone());

      const collider = { x: wx, z: wz, radius: 0.55 * s, top: wy + 6 * s, active: true, kind: 'tree' };
      colliders.push(collider);
      records.push({
        id: `t_${cx}_${cz}_${baseSpecies}_${key}_${indexInBucket}`,
        chunkId: chunk.id,
        species: baseSpecies,
        bucketKey: key,
        instanceIndex: indexInBucket,
        position: new THREE.Vector3(wx, wy, wz),
        rotY,
        scale: s,
        geom,
        health: 3,
        state: 'standing',
        collider
      });
    }

    for (let i = 0; i < SHRUBS_PER_CHUNK; i++) {
      const lx = rand() * CHUNK_SIZE;
      const lz = rand() * CHUNK_SIZE;
      const wx = baseX + lx;
      const wz = baseZ + lz;
      const biome = biomeManager.biomeAt(wx, wz);
      const density = (this.densityNoise(wx * 0.04, wz * 0.04) * 0.5 + 0.5) * biome.shrubDensityMul;
      if (rand() > density * 0.85) continue;

      const groups = BIOME_SHRUB_GROUPS[biome.id] || ['bush'];
      const groupName = groups[Math.floor(rand() * groups.length)];
      const variants = this.assets ? this.assets.get(groupName) : [];
      if (!variants || variants.length === 0) continue;
      const variantIdx = Math.floor(rand() * variants.length);
      const geom = variants[variantIdx];

      const wy = terrainGen.height(wx, wz);
      tmpObj.position.set(wx, wy, wz);
      tmpObj.rotation.set(0, rand() * Math.PI * 2, 0);
      const s = 0.7 + rand() * 0.7;
      tmpObj.scale.set(s, s, s);
      tmpObj.updateMatrix();

      const key = `${groupName}_${variantIdx}`;
      let bucket = shrubBuckets.get(key);
      if (!bucket) {
        bucket = { geom, matrices: [] };
        shrubBuckets.set(key, bucket);
      }
      bucket.matrices.push(tmpObj.matrix.clone());
    }

    for (let i = 0; i < DECOR_PER_CHUNK; i++) {
      const lx = rand() * CHUNK_SIZE;
      const lz = rand() * CHUNK_SIZE;
      const wx = baseX + lx;
      const wz = baseZ + lz;
      const biome = biomeManager.biomeAt(wx, wz);
      const density = (this.densityNoise(wx * 0.06 + 5, wz * 0.06 + 5) * 0.5 + 0.5) * (biome.decorDensityMul || 0);
      if (rand() > density) continue;

      const mix = BIOME_DECOR_MIX[biome.id];
      if (!mix) continue;
      const entries = Object.entries(mix);
      const r = rand();
      let acc = 0;
      let groupName = entries[0][0];
      for (const [name, weight] of entries) {
        acc += weight;
        if (r < acc) { groupName = name; break; }
      }
      const variants = this.assets ? this.assets.get(groupName) : [];
      if (!variants || variants.length === 0) continue;
      const variantIdx = Math.floor(rand() * variants.length);
      const geom = variants[variantIdx];

      const wy = terrainGen.height(wx, wz);
      const slope = this._slopeAt(terrainGen, wx, wz);
      if (groupName.includes('flower') && slope > 0.4) continue;
      if (groupName.includes('cactus') && slope > 0.3) continue;

      const rotY = rand() * Math.PI * 2;
      const baseScale = 0.85 + rand() * 0.35;
      tmpObj.position.set(wx, wy, wz);
      tmpObj.rotation.set(0, rotY, 0);
      tmpObj.scale.set(baseScale, baseScale, baseScale);
      tmpObj.updateMatrix();

      const key = `${groupName}_${variantIdx}`;
      let bucket = decorBuckets.get(key);
      if (!bucket) {
        bucket = { geom, matrices: [], castShadow: !groupName.includes('flower') && !groupName.includes('grass') };
        decorBuckets.set(key, bucket);
      }
      bucket.matrices.push(tmpObj.matrix.clone());

      let radius = 0;
      let top = wy;
      if (groupName.startsWith('rock')) { radius = 0.7 * baseScale; top = wy + 1.2 * baseScale; }
      else if (groupName.startsWith('stump')) { radius = 0.45 * baseScale; top = wy + 0.7 * baseScale; }
      else if (groupName === 'cactus' || groupName === 'cactusFlower') { radius = 0.4 * baseScale; top = wy + 2.5 * baseScale; }
      if (radius > 0) {
        colliders.push({ x: wx, z: wz, radius, top, active: true, kind: groupName });
      }
    }

    const meshes = [];
    const speciesInstancedMeshes = {};
    for (const [key, bucket] of treeBuckets) {
      const inst = new THREE.InstancedMesh(bucket.geom, this._material, bucket.matrices.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      for (let i = 0; i < bucket.matrices.length; i++) inst.setMatrixAt(i, bucket.matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = true;
      meshes.push(inst);
      speciesInstancedMeshes[key] = inst;
    }
    for (const r of records) {
      r.instancedMesh = speciesInstancedMeshes[r.bucketKey];
    }

    for (const [, bucket] of shrubBuckets) {
      const inst = new THREE.InstancedMesh(bucket.geom, this._material, bucket.matrices.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      for (let i = 0; i < bucket.matrices.length; i++) inst.setMatrixAt(i, bucket.matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      meshes.push(inst);
    }
    for (const [, bucket] of decorBuckets) {
      const inst = new THREE.InstancedMesh(bucket.geom, this._material, bucket.matrices.length);
      inst.castShadow = bucket.castShadow;
      inst.receiveShadow = true;
      for (let i = 0; i < bucket.matrices.length; i++) inst.setMatrixAt(i, bucket.matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      meshes.push(inst);
    }

    return { meshes, records, treeMeshes: speciesInstancedMeshes, colliders };
  }

  hideInstance(record) {
    const m = record.instancedMesh;
    if (!m) return;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    m.setMatrixAt(record.instanceIndex, zero);
    m.instanceMatrix.needsUpdate = true;
  }

  getGeometry(species) {
    const groupName = BIOME_TREE_GROUPS.greenwood[species] || species;
    if (!this.assets) return null;
    const variants = this.assets.get(groupName);
    return variants && variants[0] ? variants[0] : null;
  }

  getTreeMaterial() {
    return this._material;
  }

  _slopeAt(terrainGen, x, z) {
    const e = 0.6;
    const h0 = terrainGen.height(x, z);
    const hx = terrainGen.height(x + e, z) - h0;
    const hz = terrainGen.height(x, z + e) - h0;
    return Math.hypot(hx, hz) / e;
  }
}
