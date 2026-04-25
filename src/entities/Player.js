import * as THREE from 'three';

const RADIUS = 0.4;
const JUMP_STRENGTH = 6.2;
const GRAVITY = 18.0;
const STEP_UP_HEIGHT = 0.6;

export class Player {
  constructor(characterMesh, animController) {
    this.root = new THREE.Group();
    this.root.add(characterMesh);
    this.mesh = this.root;
    this.position = this.root.position;
    this.velocity = new THREE.Vector3();

    this.animController = animController;

    this.walkSpeed = 4.0;
    this.runSpeed = 7.5;

    this.heightOffset = 0;
    this.groundY = 0;
    this.facing = 0;

    this.radius = RADIUS;
    this.verticalVelocity = 0;
    this.isGrounded = true;

    this.maxJumps = 1;
    this.jumpsUsed = 0;
  }

  tryJump() {
    if (this.animController && this.animController.isMovementLocked()) return;
    if (this.isGrounded) {
      this.jumpsUsed = 0;
    }
    if (this.jumpsUsed >= this.maxJumps) return;
    this.verticalVelocity = JUMP_STRENGTH;
    this.isGrounded = false;
    this.jumpsUsed++;
    if (this.animController) {
      this.animController.playOneShot('jump', 0.02, {
        lockMovement: false,
        timeScale: 1.7,
        startTime: 0.25,
        autoClear: false
      });
    }
  }

  update(dt, moveInput, running, cameraYaw, world) {
    const locked = this.animController && this.animController.isMovementLocked();
    const moving = !locked && (moveInput.x !== 0 || moveInput.z !== 0);
    const speed = running && moving ? this.runSpeed : this.walkSpeed;

    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const worldX = locked ? 0 : -moveInput.x * cosY - moveInput.z * sinY;
    const worldZ = locked ? 0 : moveInput.x * sinY - moveInput.z * cosY;

    let nextX = this.position.x + worldX * speed * dt;
    let nextZ = this.position.z + worldZ * speed * dt;

    if (world && world.getCollidersNear) {
      const resolved = this._resolveXZ(nextX, nextZ, world);
      nextX = resolved.x;
      nextZ = resolved.z;
    }

    this.position.x = nextX;
    this.position.z = nextZ;

    if (world) {
      const targetGround = world.getHeightAt(this.position.x, this.position.z);
      if (this.isGrounded) {
        const lerp = 1 - Math.pow(1e-9, dt);
        this.groundY += (targetGround - this.groundY) * lerp;
        this.position.y = this.groundY + this.heightOffset;
      } else {
        this.verticalVelocity -= GRAVITY * dt;
        this.position.y += this.verticalVelocity * dt;
        const supportY = this._supportHeight(this.position.x, this.position.z, targetGround, world);
        const feetY = this.position.y - this.heightOffset;
        if (this.verticalVelocity <= 0 && feetY <= supportY) {
          this.position.y = supportY + this.heightOffset;
          this.groundY = supportY;
          this.verticalVelocity = 0;
          this.isGrounded = true;
          this.jumpsUsed = 0;
          if (this.animController) this.animController.endOneShot('jump');
        }
      }
    }

    if (moving) {
      const targetFacing = Math.atan2(worldX, worldZ);
      const diff = wrapAngle(targetFacing - this.facing);
      this.facing += diff * Math.min(1, dt * 12);
      this.root.rotation.y = this.facing;
    }

    if (this.animController) {
      let state;
      if (!moving) state = 'idle';
      else if (running) state = 'run';
      else state = 'walk';
      this.animController.play(state);
      this.animController.update(dt);
    }
  }

  _supportHeight(x, z, terrainY, world) {
    let support = terrainY;
    const colliders = world.getCollidersNear(x, z, this.radius);
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const d2 = dx * dx + dz * dz;
      const r = c.radius;
      if (d2 <= r * r && c.top > support) {
        support = c.top;
      }
    }
    return support;
  }

  _resolveXZ(x, z, world) {
    const colliders = world.getCollidersNear(x, z, this.radius + 0.6);
    if (colliders.length === 0) return { x, z };
    const feetY = this.position.y - this.heightOffset;
    for (const c of colliders) {
      if (feetY >= c.top - 0.05) continue;
      const dx = x - c.x;
      const dz = z - c.z;
      const distSq = dx * dx + dz * dz;
      const minDist = c.radius + this.radius;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = (minDist - dist) / dist;
        x += dx * push;
        z += dz * push;
      }
    }
    return { x, z };
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
