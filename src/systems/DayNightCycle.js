import * as THREE from 'three';

const DAY_LENGTH_SECONDS = 480;

const PHASES = [
  { t: 0.00, sky: 0x0a1530, fog: 0x0a1530, sun: 0x000010, sunIntensity: 0.0, ambient: 0x1a2238, ambientI: 0.18 },
  { t: 0.20, sky: 0x4d5a80, fog: 0x6b6e85, sun: 0xffb088, sunIntensity: 0.4, ambient: 0xb8aab2, ambientI: 0.30 },
  { t: 0.27, sky: 0xffc097, fog: 0xe8c1a3, sun: 0xffe0b0, sunIntensity: 1.2, ambient: 0xe8d9c9, ambientI: 0.45 },
  { t: 0.50, sky: 0x88baee, fog: 0xb8c5b8, sun: 0xfff4d6, sunIntensity: 1.7, ambient: 0xc9d6cc, ambientI: 0.40 },
  { t: 0.78, sky: 0xffa063, fog: 0xe6b699, sun: 0xff8a4a, sunIntensity: 1.0, ambient: 0xd9b8a5, ambientI: 0.35 },
  { t: 0.85, sky: 0x6c4a7a, fog: 0x6e5a78, sun: 0x884a66, sunIntensity: 0.3, ambient: 0x4a4258, ambientI: 0.25 },
  { t: 1.00, sky: 0x0a1530, fog: 0x0a1530, sun: 0x000010, sunIntensity: 0.0, ambient: 0x1a2238, ambientI: 0.18 }
];

function lerpColor(a, b, t, out) {
  out.r = a.r + (b.r - a.r) * t;
  out.g = a.g + (b.g - a.g) * t;
  out.b = a.b + (b.b - a.b) * t;
  return out;
}

function findPhase(t) {
  for (let i = 0; i < PHASES.length - 1; i++) {
    if (t >= PHASES[i].t && t <= PHASES[i + 1].t) {
      const span = PHASES[i + 1].t - PHASES[i].t;
      const local = span > 0 ? (t - PHASES[i].t) / span : 0;
      return { a: PHASES[i], b: PHASES[i + 1], local };
    }
  }
  return { a: PHASES[0], b: PHASES[1], local: 0 };
}

export class DayNightCycle {
  constructor(scene, sun, ambient) {
    this.scene = scene;
    this.sun = sun;
    this.ambient = ambient;

    this.dayLength = DAY_LENGTH_SECONDS;
    this.time = 0.32;

    this._tmpA = new THREE.Color();
    this._tmpB = new THREE.Color();
    this._tmpOut = new THREE.Color();

    this._buildStars();
    this._buildSun();
    this._buildMoon();
  }

  _buildSun() {
    const geom = new THREE.SphereGeometry(7, 24, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff4d6,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 1.0
    });
    this.sunMesh = new THREE.Mesh(geom, mat);
    this.sunMesh.renderOrder = -1;
    this.scene.add(this.sunMesh);

    const haloGeom = new THREE.PlaneGeometry(28, 28);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffe6a8,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide
    });
    this.sunHalo = new THREE.Mesh(haloGeom, haloMat);
    this.sunHalo.renderOrder = -2;
    this.scene.add(this.sunHalo);
  }

  _buildMoon() {
    const geom = new THREE.SphereGeometry(4.2, 18, 14);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6ecf0,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.95
    });
    this.moonMesh = new THREE.Mesh(geom, mat);
    this.moonMesh.renderOrder = -1;
    this.scene.add(this.moonMesh);
  }

  _buildStars() {
    const STAR_COUNT = 600;
    const positions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const u = Math.random();
      const v = Math.random() * 0.5 + 0.5;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 200;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false
    });
    this.stars = new THREE.Points(geom, mat);
    this.starsMaterial = mat;
    this.scene.add(this.stars);
  }

  setTime(t) {
    this.time = ((t % 1) + 1) % 1;
  }

  advance(dt) {
    this.time = (this.time + dt / this.dayLength) % 1;
  }

  update(centerPos) {
    const { a, b, local } = findPhase(this.time);

    this._tmpA.setHex(a.sky);
    this._tmpB.setHex(b.sky);
    lerpColor(this._tmpA, this._tmpB, local, this._tmpOut);
    this.scene.background.copy(this._tmpOut);

    this._tmpA.setHex(a.fog);
    this._tmpB.setHex(b.fog);
    lerpColor(this._tmpA, this._tmpB, local, this._tmpOut);
    if (this.scene.fog) this.scene.fog.color.copy(this._tmpOut);

    this._tmpA.setHex(a.sun);
    this._tmpB.setHex(b.sun);
    lerpColor(this._tmpA, this._tmpB, local, this._tmpOut);
    this.sun.color.copy(this._tmpOut);
    this.sun.intensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * local;

    this._tmpA.setHex(a.ambient);
    this._tmpB.setHex(b.ambient);
    lerpColor(this._tmpA, this._tmpB, local, this._tmpOut);
    this.ambient.color.copy(this._tmpOut);
    this.ambient.intensity = a.ambientI + (b.ambientI - a.ambientI) * local;

    const sunAngle = (this.time - 0.25) * Math.PI * 2;
    const sunRadius = 80;
    const sunX = Math.cos(sunAngle) * sunRadius;
    const sunY = Math.sin(sunAngle) * sunRadius;
    const sunZ = 30;

    if (centerPos) {
      this.sun.position.set(centerPos.x + sunX, centerPos.y + Math.max(sunY, -10), centerPos.z + sunZ);
      this.sun.target.position.set(centerPos.x, centerPos.y, centerPos.z);
      this.sun.target.updateMatrixWorld();
      this.stars.position.set(centerPos.x, centerPos.y, centerPos.z);

      const visualRadius = 320;
      const dirLen = Math.hypot(sunX, sunY, sunZ);
      const sx = (sunX / dirLen) * visualRadius;
      const sy = (sunY / dirLen) * visualRadius;
      const sz = (sunZ / dirLen) * visualRadius;
      this.sunMesh.position.set(centerPos.x + sx, centerPos.y + sy, centerPos.z + sz);
      this.sunMesh.material.color.copy(this.sun.color);

      this.sunHalo.position.copy(this.sunMesh.position);
      this.sunHalo.lookAt(centerPos.x, centerPos.y, centerPos.z);
      this.sunHalo.material.color.copy(this.sun.color);

      const aboveHorizon = sunY > -8;
      const sunVisibility = Math.max(0, Math.min(1, (sunY + 8) / 18));
      this.sunMesh.visible = aboveHorizon;
      this.sunHalo.visible = aboveHorizon;
      this.sunMesh.material.opacity = sunVisibility;
      this.sunHalo.material.opacity = 0.35 * sunVisibility;

      this.moonMesh.position.set(centerPos.x - sx, centerPos.y - sy, centerPos.z - sz);
      const nightVis = this._nightOpacity();
      this.moonMesh.visible = nightVis > 0.05 && (-sunY) > -8;
      this.moonMesh.material.opacity = nightVis * 0.9;
    }

    const nightT = this._nightOpacity();
    this.starsMaterial.opacity = nightT;
  }

  _nightOpacity() {
    const t = this.time;
    if (t < 0.18 || t > 0.86) return 1;
    if (t < 0.25) return 1 - (t - 0.18) / 0.07;
    if (t > 0.78) return (t - 0.78) / 0.08;
    return 0;
  }

  isNight() {
    return this._nightOpacity() > 0.3;
  }
}
