export class Input {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.mouseDelta = { x: 0, y: 0 };
    this.pointerLocked = false;

    this._onKeyDown = (e) => {
      if (e.code === 'Space' && this.pointerLocked) {
        if (e.preventDefault) e.preventDefault();
        if (!e.repeat) {
          for (const cb of this._jumpListeners) cb();
        }
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onMouseMove = (e) => {
      if (!this.pointerLocked) return;
      this.mouseDelta.x += e.movementX || 0;
      this.mouseDelta.y += e.movementY || 0;
    };
    this._onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
      if (this.onLockChange) this.onLockChange(this.pointerLocked);
    };
    this._mouseListeners = { left: [], right: [] };
    this._jumpListeners = [];
    this._onMouseDown = (e) => {
      if (!this.pointerLocked) return;
      if (e.button === 0) for (const cb of this._mouseListeners.left) cb();
      if (e.button === 2) for (const cb of this._mouseListeners.right) cb();
    };
    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('contextmenu', this._onContextMenu);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  onLeftClick(cb) { this._mouseListeners.left.push(cb); }
  onRightClick(cb) { this._mouseListeners.right.push(cb); }
  onJumpPress(cb) { this._jumpListeners.push(cb); }

  requestPointerLock() {
    this.domElement.requestPointerLock?.();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumeMouseDelta() {
    const d = { x: this.mouseDelta.x, y: this.mouseDelta.y };
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return d;
  }

  getMoveVector() {
    let x = 0, z = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) z -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) z += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    const len = Math.hypot(x, z);
    if (len > 0) { x /= len; z /= len; }
    return { x, z };
  }

  isRunning() {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }
}
