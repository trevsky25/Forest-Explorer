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

export const BIOMES = {
  greenwood: {
    id: 'greenwood',
    name: 'The Greenwood',
    grass: 0x4f7038, dirt: 0x5b4a30, rock: 0x5e5e5c,
    treeMix: [['oak', 0.55], ['pine', 0.30], ['birch', 0.15]],
    treeDensityMul: 1.0,
    shrubDensityMul: 1.0,
    decorMix: { flower: 0.4, mushroom: 0.2, rock: 0.4 },
    decorDensityMul: 0.7,
    heightAmplitude: 1.0,
    heightOffset: 0
  },
  pineHighlands: {
    id: 'pineHighlands',
    name: 'The High Pines',
    grass: 0x3d5a35, dirt: 0x3e2f22, rock: 0x6e6e6c,
    treeMix: [['oak', 0.05], ['pine', 0.85], ['birch', 0.10]],
    treeDensityMul: 1.4,
    shrubDensityMul: 0.5,
    decorMix: { rock: 0.9, mushroom: 0.1 },
    decorDensityMul: 1.0,
    heightAmplitude: 1.7,
    heightOffset: 4
  },
  birchmoor: {
    id: 'birchmoor',
    name: 'The Birchmoor',
    grass: 0x6e8848, dirt: 0x7a6a4c, rock: 0xa09680,
    treeMix: [['oak', 0.05], ['pine', 0.05], ['birch', 0.90]],
    treeDensityMul: 1.0,
    shrubDensityMul: 1.3,
    decorMix: { flower: 0.5, mushroom: 0.5 },
    decorDensityMul: 1.1,
    heightAmplitude: 0.45,
    heightOffset: -1
  },
  ashenHollow: {
    id: 'ashenHollow',
    name: 'Ashen Hollow',
    grass: 0x4a4238, dirt: 0x342820, rock: 0x564840,
    treeMix: [['oak', 0.4], ['pine', 0.4], ['birch', 0.2]],
    treeDensityMul: 0.35,
    shrubDensityMul: 0.25,
    decorMix: { rock: 1.0 },
    decorDensityMul: 0.9,
    heightAmplitude: 1.3,
    heightOffset: 0
  },
  desert: {
    id: 'desert',
    name: 'The Sun Wastes',
    grass: 0xd9bd7e, dirt: 0xc4a06b, rock: 0xa18760,
    treeMix: [],
    treeDensityMul: 0,
    shrubDensityMul: 0.2,
    decorMix: { cactus: 0.7, rock: 0.3 },
    decorDensityMul: 0.6,
    heightAmplitude: 0.22,
    heightOffset: 0
  },
  snow: {
    id: 'snow',
    name: 'The Frostpeaks',
    grass: 0xe8eef2, dirt: 0xb0b8c0, rock: 0x8a92a0,
    treeMix: [['pine', 0.85], ['birch', 0.15]],
    treeDensityMul: 0.9,
    shrubDensityMul: 0.3,
    decorMix: { snowdrift: 0.7, rock: 0.3 },
    decorDensityMul: 1.0,
    heightAmplitude: 1.5,
    heightOffset: 6
  },
  rainforest: {
    id: 'rainforest',
    name: 'The Verdant Reach',
    grass: 0x2a5d2e, dirt: 0x3a2a1c, rock: 0x4a4438,
    treeMix: [['oak', 0.6], ['pine', 0.1], ['birch', 0.3]],
    treeDensityMul: 1.8,
    shrubDensityMul: 1.6,
    decorMix: { flower: 0.4, mushroom: 0.6 },
    decorDensityMul: 1.6,
    heightAmplitude: 0.55,
    heightOffset: -1
  },
  meadow: {
    id: 'meadow',
    name: 'The Open Meadow',
    grass: 0x7faa48, dirt: 0x7a6a48, rock: 0x9c9484,
    treeMix: [['oak', 0.7], ['birch', 0.3]],
    treeDensityMul: 0.25,
    shrubDensityMul: 0.6,
    decorMix: { flower: 0.95, rock: 0.05 },
    decorDensityMul: 1.4,
    heightAmplitude: 0.18,
    heightOffset: 0
  }
};

export class BiomeManager {
  constructor(seed = 1234567) {
    this.seed = seed;
    this.tempNoise = createNoise2D(mulberry32(seed + 5000));
    this.moistNoise = createNoise2D(mulberry32(seed + 5001));
    this.warpNoise = createNoise2D(mulberry32(seed + 5002));
  }

  biomeAt(x, z) {
    const wx = x + this.warpNoise(x * 0.004, z * 0.004) * 24;
    const wz = z + this.warpNoise(x * 0.004 + 100, z * 0.004 + 100) * 24;
    const temp = this.tempNoise(wx * 0.0024, wz * 0.0024);
    const moist = this.moistNoise(wx * 0.0030 + 88, wz * 0.0030 + 88);

    if (temp < -0.45) {
      if (moist > 0.05) return BIOMES.snow;
      return BIOMES.pineHighlands;
    }
    if (temp > 0.45) {
      if (moist < -0.10) return BIOMES.desert;
      if (moist > 0.25) return BIOMES.rainforest;
      return BIOMES.ashenHollow;
    }
    if (moist < -0.30) return BIOMES.meadow;
    if (moist > 0.40) return BIOMES.birchmoor;
    return BIOMES.greenwood;
  }

  pickTreeSpecies(biome, rand) {
    if (!biome.treeMix || biome.treeMix.length === 0) return null;
    const r = rand();
    let acc = 0;
    for (const [species, weight] of biome.treeMix) {
      acc += weight;
      if (r < acc) return species;
    }
    return biome.treeMix[0][0];
  }

  pickDecor(biome, rand) {
    if (!biome.decorMix) return null;
    const entries = Object.entries(biome.decorMix);
    if (entries.length === 0) return null;
    const r = rand();
    let acc = 0;
    for (const [type, weight] of entries) {
      acc += weight;
      if (r < acc) return type;
    }
    return entries[0][0];
  }

  findBiomeLocation(targetBiomeId, fromX, fromZ, minDist = 120, maxDist = 220) {
    const seedRand = mulberry32(this.seed + 8000 + targetBiomeId.charCodeAt(0) * 13);
    for (let attempt = 0; attempt < 600; attempt++) {
      const angle = seedRand() * Math.PI * 2;
      const dist = minDist + seedRand() * (maxDist - minDist);
      const x = fromX + Math.cos(angle) * dist;
      const z = fromZ + Math.sin(angle) * dist;
      if (this.biomeAt(x, z).id === targetBiomeId) {
        for (let r = 0; r < 8; r++) {
          const ox = (seedRand() - 0.5) * 30;
          const oz = (seedRand() - 0.5) * 30;
          if (this.biomeAt(x + ox, z + oz).id === targetBiomeId) {
            return { x: x + ox, z: z + oz };
          }
        }
        return { x, z };
      }
    }
    return null;
  }
}
