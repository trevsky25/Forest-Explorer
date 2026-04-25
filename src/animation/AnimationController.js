import * as THREE from 'three';

const DEFAULT_FADE = 0.2;

export class AnimationController {
  constructor(mixer, clips) {
    this.mixer = mixer;
    this.actions = {};
    for (const [name, clip] of Object.entries(clips)) {
      const action = mixer.clipAction(clip);
      this.actions[name] = action;
    }
    this.current = null;
    this.oneShotName = null;

    this.mixer.addEventListener('finished', (e) => {
      if (this.oneShotName && this.actions[this.oneShotName] && e.action === this.actions[this.oneShotName]) {
        if (this.oneShotAutoClear !== false) {
          this.oneShotName = null;
        }
      }
    });
  }

  has(name) {
    return !!this.actions[name];
  }

  play(name, fade = DEFAULT_FADE) {
    if (this.oneShotName) return;
    if (!this.actions[name]) return;
    if (this.current === name) return;
    const next = this.actions[name];
    next.enabled = true;
    next.paused = false;
    next.setLoop(THREE.LoopRepeat, Infinity).setEffectiveTimeScale(1).fadeIn(fade).play();
    if (this.current && this.actions[this.current]) {
      this.actions[this.current].fadeOut(fade);
    }
    this.current = name;
  }

  playOneShot(name, fade = 0.05, opts = {}) {
    const { lockMovement = true, timeScale = 1.2, startTime = 0, autoClear = true } = opts;
    const action = this.actions[name];
    if (!action) return false;
    if (this.current && this.actions[this.current]) {
      this.actions[this.current].fadeOut(fade);
    }
    action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveTimeScale(timeScale).fadeIn(fade).play();
    if (startTime > 0) action.time = startTime;
    action.clampWhenFinished = true;
    this.oneShotName = name;
    this.oneShotLocks = lockMovement;
    this.oneShotAutoClear = autoClear;
    this.current = name;
    return true;
  }

  isOneShotActive() {
    return this.oneShotName !== null;
  }

  isMovementLocked() {
    return this.oneShotName !== null && this.oneShotLocks;
  }

  endOneShot(name) {
    if (this.oneShotName !== name) return;
    this.oneShotName = null;
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
