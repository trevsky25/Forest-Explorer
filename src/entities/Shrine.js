import * as THREE from 'three';

const RELIC_COLORS = {
  mossstone: 0x86d99a,
  sunfeather: 0xffcf6a,
  silverleaf: 0xc8d8e8,
  emberseed: 0xff6a3a,
  frostshard: 0x9adcff,
  vinecrown: 0x6dd47a
};

export class Shrine {
  constructor(scene, world, def) {
    this.scene = scene;
    this.world = world;
    this.def = def;
    this.collected = false;

    this.group = new THREE.Group();
    this.group.position.set(def.x, world.getHeightAt(def.x, def.z), def.z);

    this._buildStones();
    this._buildRelic();

    scene.add(this.group);
  }

  _buildStones() {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6e6a64, roughness: 0.95, metalness: 0 });
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const r = 1.6;
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.5 + Math.random() * 0.3, 0),
        stoneMat
      );
      stone.position.set(Math.cos(angle) * r, 0.3, Math.sin(angle) * r);
      stone.rotation.set(Math.random(), Math.random(), Math.random());
      stone.castShadow = true;
      stone.receiveShadow = true;
      this.group.add(stone);
    }

    const center = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.3, 12),
      stoneMat
    );
    center.position.y = 0.15;
    center.castShadow = true;
    center.receiveShadow = true;
    this.group.add(center);
  }

  _buildRelic() {
    const color = RELIC_COLORS[this.def.relic] ?? 0xffd24a;
    const relicMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.4,
      roughness: 0.3,
      metalness: 0.0
    });
    this.relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), relicMat);
    this.relic.position.y = 1.4;
    this.relic.castShadow = false;
    this.group.add(this.relic);

    const haloGeom = new THREE.RingGeometry(1.6, 1.9, 32);
    haloGeom.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.halo = new THREE.Mesh(haloGeom, haloMat);
    this.halo.position.y = 0.05;
    this.group.add(this.halo);

    const beamGeom = new THREE.CylinderGeometry(0.05, 0.4, 12, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.beam = new THREE.Mesh(beamGeom, beamMat);
    this.beam.position.y = 6;
    this.group.add(this.beam);
  }

  update(dt, time) {
    if (this.collected) return;
    this.relic.position.y = 1.4 + Math.sin(time * 1.4) * 0.12;
    this.relic.rotation.y += dt * 0.7;
    this.relic.rotation.x = Math.sin(time * 0.7) * 0.1;
    this.halo.rotation.y += dt * 0.4;
    const pulse = 0.45 + Math.sin(time * 2.2) * 0.15;
    this.halo.material.opacity = pulse;
    this.beam.material.opacity = 0.16 + Math.sin(time * 1.0) * 0.06;
  }

  collect() {
    if (this.collected) return;
    this.collected = true;
    this.scene.remove(this.relic);
    this.scene.remove(this.halo);
    this.scene.remove(this.beam);
    this.group.remove(this.relic);
    this.group.remove(this.halo);
    this.group.remove(this.beam);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
  }
}
