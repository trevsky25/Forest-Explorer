import * as THREE from 'three';

const POOL_SIZE = 200;

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];

    const geom = new THREE.PlaneGeometry(0.2, 0.2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x6f9b48,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    for (let i = 0; i < POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(geom, mat.clone());
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        active: false,
        life: 0,
        maxLife: 0,
        velocity: new THREE.Vector3(),
        angularVel: 0,
        baseColor: new THREE.Color(0x6f9b48)
      });
    }
  }

  burst(position, color, count = 14, speed = 2.5, life = 1.4) {
    let spawned = 0;
    for (const p of this.particles) {
      if (spawned >= count) break;
      if (p.active) continue;
      p.active = true;
      p.life = life;
      p.maxLife = life;
      p.mesh.visible = true;
      p.mesh.position.copy(position);
      p.mesh.position.y += 1.5 + Math.random() * 1.5;
      p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const angle = Math.random() * Math.PI * 2;
      const upBias = 0.5 + Math.random() * 0.6;
      p.velocity.set(
        Math.cos(angle) * speed * (0.4 + Math.random() * 0.6),
        upBias * speed * 0.4,
        Math.sin(angle) * speed * (0.4 + Math.random() * 0.6)
      );
      p.angularVel = (Math.random() - 0.5) * 4;
      p.baseColor.setHex(color);
      p.mesh.material.color.copy(p.baseColor);
      p.mesh.material.opacity = 1;
      const scale = 0.7 + Math.random() * 0.6;
      p.mesh.scale.setScalar(scale);
      spawned++;
    }
  }

  update(dt) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.velocity.y -= 4.5 * dt;
      p.mesh.position.x += p.velocity.x * dt;
      p.mesh.position.y += p.velocity.y * dt;
      p.mesh.position.z += p.velocity.z * dt;
      p.mesh.rotation.z += p.angularVel * dt;
      const lifeT = p.life / p.maxLife;
      p.mesh.material.opacity = Math.min(1, lifeT * 1.5);
    }
  }
}
