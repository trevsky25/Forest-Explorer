import * as THREE from 'three';

const TARGET_RANGE = 3.0;
const FOV_COS = 0.4;
const CHOP_DURATION = 0.7;
const FALL_DURATION = 1.5;
const LOG_PICKUP_RANGE = 1.4;
const SAPLING_GROW_TIME = 30.0;
const SAPLING_START_SCALE = 0.1;
const SAPLING_TARGET_SCALE = 1.0;
const STARTING_SAPLINGS = 12;

function easeOutCubic(t) {
  const u = 1 - t;
  return 1 - u * u * u;
}

export class InteractionSystem {
  constructor(scene, world, player, animController, hud, particles, goal, collectibles) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.animController = animController;
    this.hud = hud;
    this.particles = particles;
    this.goal = goal;
    this.collectibles = collectibles;

    this.targeted = null;
    this.chopTimer = 0;
    this.pendingDamage = null;

    this.fallingTrees = [];
    this.logs = [];
    this.saplings = [];

    this.felledIds = new Set();

    this.world.onChunkLoaded((records) => {
      for (const r of records) {
        if (this.felledIds.has(r.id) && r.state === 'standing') {
          this.world.vegetation.hideInstance(r);
          r.state = 'fallen';
          if (r.collider) r.collider.active = false;
        }
      }
    });

    const ringGeom = new THREE.RingGeometry(0.7, 0.85, 24);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    this.targetRing = new THREE.Mesh(ringGeom, ringMat);
    this.targetRing.visible = false;
    this.targetRing.renderOrder = 2;
    this.scene.add(this.targetRing);

    this.logGeometry = new THREE.CylinderGeometry(0.18, 0.18, 1.6, 10);
    this.logGeometry.rotateZ(Math.PI / 2);
    this.logMaterial = new THREE.MeshStandardMaterial({
      color: 0x6b4226,
      roughness: 0.9,
      metalness: 0.0
    });

    this.refreshHud();
  }

  triggerChop() {
    if (this.animController.isMovementLocked()) return;
    if (!this.targeted) return;
    this.animController.playOneShot('chop');
    this.chopTimer = CHOP_DURATION;
    this.pendingDamage = this.targeted;
  }

  triggerPlant() {
    if (!this.collectibles || this.collectibles.count('sapling') <= 0) return;
    if (!this.collectibles.use('sapling', 1)) return;
    const p = this.player.position;
    const groundY = this.world.getHeightAt(p.x, p.z);
    const sapling = this._spawnSapling(p.x, groundY, p.z);
    this.saplings.push(sapling);
    if (this.goal) this.goal.reportSaplingPlanted();
  }

  _spawnSapling(x, y, z) {
    const species = ['oak', 'pine', 'birch'][Math.floor(Math.random() * 3)];
    const geom = this.world.vegetation.getGeometry(species);
    const mat = this.world.vegetation.getTreeMaterial();
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.scale.setScalar(SAPLING_START_SCALE);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return { mesh, species, age: 0, x, y, z };
  }

  update(dt, aimYaw) {
    this._updateTarget(aimYaw);
    this._updateChop(dt);
    this._updateFalling(dt);
    this._updateLogs(dt);
    this._updateSaplings(dt);
  }

  _updateTarget(aimYaw) {
    if (this.animController.isMovementLocked()) {
      this.targetRing.visible = false;
      if (this.hud) this.hud.setReticleHot(false);
      return;
    }
    const playerPos = this.player.position;
    const yaw = aimYaw !== undefined ? aimYaw : this.player.facing;
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);

    let best = null;
    let bestDist = TARGET_RANGE;
    for (const r of this.world.iterTreeRecords()) {
      if (r.state !== 'standing') continue;
      const dx = r.position.x - playerPos.x;
      const dz = r.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > TARGET_RANGE || dist < 0.001) continue;
      const ndx = dx / dist;
      const ndz = dz / dist;
      const dot = ndx * dirX + ndz * dirZ;
      if (dot < FOV_COS) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = r;
      }
    }

    this.targeted = best;
    if (best) {
      this.targetRing.visible = true;
      this.targetRing.position.set(best.position.x, best.position.y + 0.05, best.position.z);
    } else {
      this.targetRing.visible = false;
    }
    if (this.hud) this.hud.setReticleHot(!!best);
  }

  _updateChop(dt) {
    if (this.chopTimer <= 0) return;
    this.chopTimer -= dt;
    if (this.chopTimer <= CHOP_DURATION * 0.4 && this.pendingDamage) {
      this._applyDamage(this.pendingDamage);
      this.pendingDamage = null;
    }
    if (this.chopTimer <= 0) {
      this.chopTimer = 0;
      this.pendingDamage = null;
    }
  }

  _applyDamage(record) {
    if (record.state !== 'standing') return;
    record.health--;
    if (this.particles) {
      const chipColor = record.species === 'birch' ? 0xd9d4c4 : 0x6b4226;
      this.particles.burst(record.position, chipColor, 6, 1.6, 0.8);
    }
    if (record.health <= 0) {
      this._fellTree(record);
      if (this.collectibles) this.collectibles.add('sapling', 1);
    }
  }

  _fellTree(record) {
    record.state = 'falling';
    this.felledIds.add(record.id);
    if (record.collider) record.collider.active = false;

    let mesh;
    if (record.standaloneMesh) {
      mesh = record.standaloneMesh;
      record.standaloneMesh = null;
    } else {
      this.world.vegetation.hideInstance(record);
      const geom = this.world.vegetation.getGeometry(record.species);
      const mat = this.world.vegetation.getTreeMaterial();
      mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(record.position);
      mesh.rotation.y = record.rotY;
      mesh.scale.setScalar(record.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    const fallAxis = new THREE.Vector3(
      Math.cos(this.player.facing),
      0,
      -Math.sin(this.player.facing)
    ).normalize();

    this.fallingTrees.push({
      mesh,
      record,
      timer: 0,
      duration: FALL_DURATION,
      axis: fallAxis,
      basePos: record.position.clone()
    });
  }

  _updateFalling(dt) {
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const f = this.fallingTrees[i];
      f.timer += dt;
      const t = Math.min(1, f.timer / f.duration);
      const angle = easeOutCubic(t) * (Math.PI / 2);

      f.mesh.position.copy(f.basePos);
      f.mesh.quaternion.identity();
      const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.record.rotY);
      const fallQuat = new THREE.Quaternion().setFromAxisAngle(f.axis, angle);
      f.mesh.quaternion.multiplyQuaternions(fallQuat, yawQuat);

      if (t >= 1) {
        this.scene.remove(f.mesh);
        if (this.particles) {
          const leafColor = f.record.species === 'pine' ? 0x2f5236 : (f.record.species === 'birch' ? 0x7ea15c : 0x4a6d33);
          this.particles.burst(f.basePos, leafColor, 16, 3.0, 1.6);
        }
        this._spawnLog(f.basePos);
        f.record.state = 'fallen';
        this.fallingTrees.splice(i, 1);
      }
    }
  }

  _spawnLog(pos) {
    const mesh = new THREE.Mesh(this.logGeometry, this.logMaterial);
    mesh.position.set(pos.x, pos.y + 0.18, pos.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.logs.push({ mesh, pos: mesh.position });
  }

  _updateLogs() {
    const p = this.player.position;
    for (let i = this.logs.length - 1; i >= 0; i--) {
      const log = this.logs[i];
      const dx = log.pos.x - p.x;
      const dz = log.pos.z - p.z;
      if (Math.hypot(dx, dz) < LOG_PICKUP_RANGE) {
        this.scene.remove(log.mesh);
        this.logs.splice(i, 1);
        if (this.collectibles) this.collectibles.add('log', 1);
        const total = this.collectibles ? this.collectibles.count('log') : 0;
        if (this.goal) this.goal.reportLogCollected(total);
      }
    }
  }

  _updateSaplings(dt) {
    for (let i = this.saplings.length - 1; i >= 0; i--) {
      const s = this.saplings[i];
      s.age += dt;
      const t = Math.min(1, s.age / SAPLING_GROW_TIME);
      const scale = SAPLING_START_SCALE + (SAPLING_TARGET_SCALE - SAPLING_START_SCALE) * t;
      s.mesh.scale.setScalar(scale);
      if (t >= 1) {
        this.scene.remove(s.mesh);
        this._registerGrownSapling(s);
        this.saplings.splice(i, 1);
        if (this.goal) this.goal.reportTreeMatured();
      }
    }
  }

  _registerGrownSapling(s) {
    const veg = this.world.vegetation;
    const geom = veg.getGeometry(s.species);
    const mat = veg.getTreeMaterial();
    const tree = new THREE.Mesh(geom, mat);
    tree.position.set(s.x, s.y, s.z);
    tree.rotation.y = s.mesh.rotation.y;
    tree.castShadow = true;
    tree.receiveShadow = true;
    this.scene.add(tree);
    this._grownTrees = this._grownTrees || [];
    this._grownTrees.push({ mesh: tree, x: s.x, y: s.y, z: s.z, species: s.species, rotY: s.mesh.rotation.y });
  }

  refreshHud() {
    if (this.collectibles) this.collectibles.refreshHud();
  }

  serialize() {
    return {
      saplings: this.saplings.map((s) => ({
        species: s.species,
        x: s.x, y: s.y, z: s.z,
        rotY: s.mesh.rotation.y,
        age: s.age
      })),
      logs: this.logs.map((l) => ({ x: l.pos.x, y: l.pos.y, z: l.pos.z })),
      felledTreeIds: Array.from(this.felledIds),
      grownTrees: (this._grownTrees || []).map((g) => ({
        x: g.x, y: g.y, z: g.z, species: g.species, rotY: g.rotY
      }))
    };
  }

  restore(data) {
    if (!data) return;
    if (Array.isArray(data.saplings)) {
      for (const s of data.saplings) {
        const sapling = this._spawnSapling(s.x, s.y, s.z);
        sapling.species = s.species ?? sapling.species;
        sapling.mesh.rotation.y = s.rotY ?? sapling.mesh.rotation.y;
        sapling.age = s.age ?? 0;
        this.saplings.push(sapling);
      }
    }
    if (Array.isArray(data.logs)) {
      for (const l of data.logs) {
        const mesh = new THREE.Mesh(this.logGeometry, this.logMaterial);
        mesh.position.set(l.x, l.y, l.z);
        mesh.rotation.y = Math.random() * Math.PI * 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.logs.push({ mesh, pos: mesh.position });
      }
    }
    if (Array.isArray(data.felledTreeIds)) {
      this.felledIds = new Set(data.felledTreeIds);
    }
    if (Array.isArray(data.grownTrees)) {
      const veg = this.world.vegetation;
      this._grownTrees = this._grownTrees || [];
      for (const g of data.grownTrees) {
        const geom = veg.getGeometry(g.species);
        const mat = veg.getTreeMaterial();
        const tree = new THREE.Mesh(geom, mat);
        tree.position.set(g.x, g.y, g.z);
        tree.rotation.y = g.rotY ?? 0;
        tree.castShadow = true;
        tree.receiveShadow = true;
        this.scene.add(tree);
        this._grownTrees.push({ mesh: tree, x: g.x, y: g.y, z: g.z, species: g.species, rotY: g.rotY });
      }
    }
  }

  applyFelledFromSave() {
    for (const records of this.world.chunkTreeRecords.values()) {
      for (const r of records) {
        if (this.felledIds.has(r.id) && r.state === 'standing') {
          this.world.vegetation.hideInstance(r);
          r.state = 'fallen';
        }
      }
    }
  }
}
