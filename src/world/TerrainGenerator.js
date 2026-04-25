import { createNoise2D } from 'simplex-noise';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SMOOTH_RADIUS = 14;

export class TerrainGenerator {
  constructor(seed = 1234567, biomeManager = null) {
    this.seed = seed;
    this.biomeManager = biomeManager;
    this.noiseLarge = createNoise2D(mulberry32(seed));
    this.noiseMed = createNoise2D(mulberry32(seed + 1));
    this.noiseFine = createNoise2D(mulberry32(seed + 2));
  }

  height(x, z) {
    const large = this.noiseLarge(x * 0.012, z * 0.012) * 8.0;
    const med = this.noiseMed(x * 0.05, z * 0.05) * 1.8;
    const fine = this.noiseFine(x * 0.18, z * 0.18) * 0.35;
    const baseShape = large + med + fine;

    if (!this.biomeManager) return baseShape;

    const r = SMOOTH_RADIUS;
    const samples = [
      this.biomeManager.biomeAt(x, z),
      this.biomeManager.biomeAt(x + r, z),
      this.biomeManager.biomeAt(x - r, z),
      this.biomeManager.biomeAt(x, z + r),
      this.biomeManager.biomeAt(x, z - r)
    ];
    let amp = 0, off = 0;
    for (const s of samples) {
      amp += s.heightAmplitude ?? 1.0;
      off += s.heightOffset ?? 0;
    }
    amp /= samples.length;
    off /= samples.length;
    return baseShape * amp + off;
  }
}
