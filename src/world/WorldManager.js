import * as THREE from 'three';
import { Chunk, CHUNK_SIZE } from './Chunk.js';
import { TerrainGenerator } from './TerrainGenerator.js';
import { VegetationPlacer } from './VegetationPlacer.js';
import { BiomeManager } from './BiomeManager.js';

const VIEW_RADIUS = 2;

export class WorldManager {
  constructor(scene, seed = 1234567) {
    this.scene = scene;
    this.biomes = new BiomeManager(seed);
    this.terrainGen = new TerrainGenerator(seed, this.biomes);
    this.vegetation = null;
    this._pendingSeed = seed;
    this.chunks = new Map();
    this.chunkVegetation = new Map();
    this.chunkTreeRecords = new Map();
    this.chunkColliders = new Map();
    this.staticColliders = [];
    this._chunkLoadHooks = [];

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0
    });

    this._lastCx = null;
    this._lastCz = null;

    this._raycaster = new THREE.Raycaster();
    this._down = new THREE.Vector3(0, -1, 0);
    this._origin = new THREE.Vector3();
  }

  setVegetation(vegetationPlacer) {
    this.vegetation = vegetationPlacer;
  }

  worldToChunk(x, z) {
    return { cx: Math.floor(x / CHUNK_SIZE), cz: Math.floor(z / CHUNK_SIZE) };
  }

  update(playerPos) {
    if (!this.vegetation) return;
    const { cx, cz } = this.worldToChunk(playerPos.x, playerPos.z);
    if (cx === this._lastCx && cz === this._lastCz) return;
    this._lastCx = cx;
    this._lastCz = cz;

    const wanted = new Set();
    for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
      for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
        const id = `${cx + dx}_${cz + dz}`;
        wanted.add(id);
        if (!this.chunks.has(id)) {
          const chunk = new Chunk(cx + dx, cz + dz, this.terrainGen, this.biomes, this.material);
          this.chunks.set(id, chunk);
          this.scene.add(chunk.mesh);

          const veg = this.vegetation.populateChunk(chunk, this.terrainGen, this.biomes);
          for (const m of veg.meshes) this.scene.add(m);
          this.chunkVegetation.set(id, veg.meshes);
          this.chunkTreeRecords.set(id, veg.records);
          this.chunkColliders.set(id, veg.colliders || []);
          const chunkInfo = { id, cx: cx + dx, cz: cz + dz };
          for (const hook of this._chunkLoadHooks) hook(veg.records, chunkInfo);
        }
      }
    }

    for (const [id, chunk] of this.chunks) {
      if (!wanted.has(id)) {
        this.scene.remove(chunk.mesh);
        chunk.dispose();
        this.chunks.delete(id);

        const veg = this.chunkVegetation.get(id);
        if (veg) {
          for (const m of veg) {
            this.scene.remove(m);
            if (m.dispose) m.dispose();
          }
          this.chunkVegetation.delete(id);
        }
        this.chunkTreeRecords.delete(id);
        this.chunkColliders.delete(id);
      }
    }
  }

  getCollidersNear(x, z, range = 3) {
    const out = [];
    for (const list of this.chunkColliders.values()) {
      for (const c of list) {
        if (!c.active) continue;
        const dx = c.x - x;
        const dz = c.z - z;
        const reach = (range + c.radius);
        if (dx * dx + dz * dz <= reach * reach) out.push(c);
      }
    }
    for (const c of this.staticColliders) {
      if (!c.active) continue;
      const dx = c.x - x;
      const dz = c.z - z;
      const reach = (range + c.radius);
      if (dx * dx + dz * dz <= reach * reach) out.push(c);
    }
    return out;
  }

  addStaticColliders(arr) {
    if (!arr) return;
    for (const c of arr) this.staticColliders.push(c);
  }

  *iterTreeRecords() {
    for (const records of this.chunkTreeRecords.values()) {
      for (const r of records) yield r;
    }
  }

  onChunkLoaded(hook) {
    this._chunkLoadHooks.push(hook);
  }

  getHeightAt(x, z) {
    this._origin.set(x, 200, z);
    this._raycaster.set(this._origin, this._down);
    this._raycaster.far = 400;

    const meshes = [];
    for (const c of this.chunks.values()) meshes.push(c.mesh);
    const hits = this._raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) return hits[0].point.y;
    return this.terrainGen.height(x, z);
  }

  updateWind(time) {
    this.vegetation.updateWind(time);
  }
}
