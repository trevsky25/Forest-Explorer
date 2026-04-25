import * as THREE from 'three';

const MIN_PITCH = -Math.PI / 2 + 0.1;
const MAX_PITCH = Math.PI / 2 - 0.1;

export class ThirdPersonCamera {
  constructor(camera, target) {
    this.camera = camera;
    this.target = target;

    this.yaw = 0;
    this.pitch = -0.25;
    this.distance = 5.5;
    this.heightOffset = 1.7;

    this.sensitivity = 0.0025;

    this._currentPos = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._lookAt = new THREE.Vector3();
    this._initialized = false;
  }

  applyMouse(deltaX, deltaY) {
    this.yaw -= deltaX * this.sensitivity;
    this.pitch -= deltaY * this.sensitivity;
    this.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch));
  }

  getYaw() {
    return this.yaw;
  }

  update(dt) {
    const t = this.target.position;

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    const offsetX = -sinY * cosP * this.distance;
    const offsetY = -sinP * this.distance + this.heightOffset;
    const offsetZ = -cosY * cosP * this.distance;

    this._desiredPos.set(t.x + offsetX, t.y + offsetY, t.z + offsetZ);

    if (!this._initialized) {
      this._currentPos.copy(this._desiredPos);
      this._initialized = true;
    } else {
      const lerp = 1 - Math.pow(0.001, dt);
      this._currentPos.lerp(this._desiredPos, lerp);
    }

    this.camera.position.copy(this._currentPos);
    this._lookAt.set(t.x, t.y + this.heightOffset, t.z);
    this.camera.lookAt(this._lookAt);
  }
}
