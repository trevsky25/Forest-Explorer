import * as THREE from 'three';

export const CHUNK_SIZE = 32;
export const CHUNK_SEGMENTS = 32;

export class Chunk {
  constructor(cx, cz, terrainGen, biomeManager, material) {
    this.cx = cx;
    this.cz = cz;
    this.id = `${cx}_${cz}`;

    const seg = CHUNK_SEGMENTS;
    const size = CHUNK_SIZE;
    const geom = new THREE.PlaneGeometry(size, size, seg, seg);
    geom.rotateX(-Math.PI / 2);

    const positions = geom.attributes.position;
    const colorAttr = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);

    const baseX = cx * size;
    const baseZ = cz * size;

    const heights = new Float32Array(positions.count);

    for (let i = 0; i < positions.count; i++) {
      const lx = positions.getX(i);
      const lz = positions.getZ(i);
      const wx = baseX + lx;
      const wz = baseZ + lz;
      const h = terrainGen.height(wx, wz);
      positions.setY(i, h);
      heights[i] = h;
    }

    geom.computeVertexNormals();

    const tmp = new THREE.Color();
    const grass = new THREE.Color();
    const dirt = new THREE.Color();
    const rock = new THREE.Color();
    const normals = geom.attributes.normal;
    for (let i = 0; i < positions.count; i++) {
      const lx = positions.getX(i);
      const lz = positions.getZ(i);
      const wx = baseX + lx;
      const wz = baseZ + lz;
      const biome = biomeManager.biomeAt(wx, wz);
      grass.setHex(biome.grass);
      dirt.setHex(biome.dirt);
      rock.setHex(biome.rock);

      const ny = normals.getY(i);
      const slope = 1 - Math.max(0, Math.min(1, ny));
      let c;
      if (slope < 0.25) {
        c = tmp.copy(grass);
      } else if (slope < 0.55) {
        const t = (slope - 0.25) / 0.30;
        c = tmp.copy(grass).lerp(dirt, t);
      } else {
        const t = Math.min(1, (slope - 0.55) / 0.35);
        c = tmp.copy(dirt).lerp(rock, t);
      }
      colorAttr.setXYZ(i, c.r, c.g, c.b);
    }
    geom.setAttribute('color', colorAttr);

    this.mesh = new THREE.Mesh(geom, material);
    this.mesh.position.set(baseX, 0, baseZ);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;

    this.heights = heights;
  }

  dispose() {
    this.mesh.geometry.dispose();
  }
}
