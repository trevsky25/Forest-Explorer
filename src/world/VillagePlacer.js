import * as THREE from 'three';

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

const VILLAGE_LAYOUT = [
  { name: 'main', center: { x: 35, z: 35 }, size: 'large', exclusionRadius: 22 },
  { name: 'crossroads', center: { x: -90, z: 60 }, size: 'small', exclusionRadius: 14 }
];

const RUIN_SPECS = [
  { biome: 'desert', kind: 'fort', salt: 11, exclusionRadius: 14 },
  { biome: 'snow', kind: 'watchtower', salt: 23, exclusionRadius: 10 },
  { biome: 'ashenHollow', kind: 'temple', salt: 41, exclusionRadius: 12 },
  { biome: 'birchmoor', kind: 'pillars', salt: 67, exclusionRadius: 9 }
];

export class VillagePlacer {
  constructor(seed, world, assets) {
    this.seed = seed;
    this.world = world;
    this.assets = assets;
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0,
      flatShading: false
    });
    this.placedMeshes = [];
    this.colliders = [];
    this._layout = this._computeLayout();
  }

  _computeLayout() {
    const villages = VILLAGE_LAYOUT.map(v => ({ ...v }));
    const ruins = [];
    for (const spec of RUIN_SPECS) {
      const loc = this.world.biomes.findBiomeLocation(spec.biome, 0, 0, 80, 320);
      if (loc) ruins.push({ ...spec, x: loc.x, z: loc.z });
    }
    return { villages, ruins };
  }

  getExclusionZones() {
    const zones = [];
    for (const v of this._layout.villages) {
      zones.push({ x: v.center.x, z: v.center.z, radius: v.exclusionRadius });
    }
    for (const r of this._layout.ruins) {
      zones.push({ x: r.x, z: r.z, radius: r.exclusionRadius });
    }
    return zones;
  }

  buildAll(scene) {
    for (const v of this._layout.villages) {
      this._placeVillage(scene, v);
    }
    for (const r of this._layout.ruins) {
      const groundY = this.world.getHeightAt(r.x, r.z);
      const rand = mulberry32(this.seed + r.salt);
      this._placeRuinCluster(scene, r.kind, r.x, r.z, groundY, rand);
    }
  }

  getMerchantPosition() {
    const main = this._layout.villages.find(v => v.size === 'large');
    if (!main) return null;
    const a = Math.PI * 0.15;
    const r = 6;
    const x = main.center.x + Math.cos(a) * r;
    const z = main.center.z + Math.sin(a) * r;
    const y = this.world.getHeightAt(x, z);
    return { x, y, z };
  }

  _placeRuinCluster(scene, kind, cx, cz, groundY, rand) {
    if (kind === 'fort') {
      this._placeRuin(scene, 'wallFortifiedGate', cx, cz, groundY, 0);
      this._placeRuin(scene, 'wallFortified', cx + 4, cz - 2, groundY, Math.PI / 2);
      this._placeRuin(scene, 'wallFortified', cx - 4, cz - 2, groundY, -Math.PI / 2);
      this._placeRuin(scene, 'towerBase', cx + 6, cz + 4, this.world.getHeightAt(cx + 6, cz + 4), 0);
      this._placeRuin(scene, 'tower', cx - 6, cz + 4, this.world.getHeightAt(cx - 6, cz + 4), 0);
      this._placeRuin(scene, 'columnDamaged', cx + 2, cz + 5, this.world.getHeightAt(cx + 2, cz + 5), rand() * Math.PI);
      this._placeRuin(scene, 'columnDamaged', cx - 2, cz + 5, this.world.getHeightAt(cx - 2, cz + 5), rand() * Math.PI);
    } else if (kind === 'watchtower') {
      this._placeRuin(scene, 'tower', cx, cz, groundY, 0);
      this._placeRuin(scene, 'wallFortified', cx + 3, cz, this.world.getHeightAt(cx + 3, cz), Math.PI / 2);
      this._placeRuin(scene, 'wallFortified', cx - 3, cz, this.world.getHeightAt(cx - 3, cz), Math.PI / 2);
      this._placeRuin(scene, 'battlement', cx, cz + 3, this.world.getHeightAt(cx, cz + 3), 0);
    } else if (kind === 'temple') {
      const ring = 6;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = cx + Math.cos(a) * ring;
        const z = cz + Math.sin(a) * ring;
        const y = this.world.getHeightAt(x, z);
        const variant = i % 2 === 0 ? 'columnDamaged' : 'column';
        this._placeRuin(scene, variant, x, z, y, rand() * Math.PI);
      }
      this._placeRuin(scene, 'towerBase', cx, cz, groundY, rand() * Math.PI);
    } else if (kind === 'pillars') {
      const positions = [
        [0, 0], [3, 1], [-2, 2], [1, -2], [-3, -1]
      ];
      for (const [dx, dz] of positions) {
        const x = cx + dx + (rand() - 0.5) * 1.5;
        const z = cz + dz + (rand() - 0.5) * 1.5;
        const y = this.world.getHeightAt(x, z);
        this._placeRuin(scene, 'columnDamaged', x, z, y, rand() * Math.PI);
      }
    }
  }

  _placeRuin(scene, name, x, z, y, rotY) {
    const asset = this.assets.getRuin(name);
    if (!asset || !asset.geometry) return;
    const mesh = new THREE.Mesh(asset.geometry, this.material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    this.placedMeshes.push(mesh);
    if (asset.def && asset.def.radius > 0) {
      this.colliders.push({
        x, z, radius: asset.def.radius, top: y + 6, active: true, kind: name
      });
    }
  }

  _placeVillage(scene, def) {
    const cx = def.center.x;
    const cz = def.center.z;
    const rand = mulberry32(this.seed + cx * 73 + cz * 137);

    const groundY = this.world.getHeightAt(cx, cz);

    this._placeAt(scene, 'well', cx, cz, groundY, 0, { kind: 'prop' });
    this._placeAt(scene, 'gazebo', cx + 6, cz - 4, this.world.getHeightAt(cx + 6, cz - 4), Math.PI * 0.25, { kind: 'prop' });

    const ringSpec = def.size === 'large'
      ? [
          { type: 'building', name: 'inn', radius: 13, angle: 0 },
          { type: 'building', name: 'house1', radius: 11, angle: Math.PI * 0.25 },
          { type: 'building', name: 'blacksmith', radius: 12, angle: Math.PI * 0.55 },
          { type: 'building', name: 'house2', radius: 11, angle: Math.PI * 0.85 },
          { type: 'building', name: 'mill', radius: 14, angle: Math.PI * 1.15 },
          { type: 'building', name: 'house3', radius: 11, angle: Math.PI * 1.45 },
          { type: 'building', name: 'stable', radius: 13, angle: Math.PI * 1.7 },
          { type: 'building', name: 'house4', radius: 11, angle: Math.PI * 1.92 }
        ]
      : [
          { type: 'building', name: 'house1', radius: 9, angle: 0 },
          { type: 'building', name: 'house3', radius: 9, angle: Math.PI * 0.7 },
          { type: 'building', name: 'sawmill', radius: 11, angle: Math.PI * 1.3 }
        ];

    for (const item of ringSpec) {
      const x = cx + Math.cos(item.angle) * item.radius;
      const z = cz + Math.sin(item.angle) * item.radius;
      const y = this.world.getHeightAt(x, z);
      const facing = Math.atan2(cx - x, cz - z);
      this._placeAt(scene, item.name, x, z, y, facing, { kind: item.type });
    }

    if (def.size === 'large') {
      const propsSpec = [
        { name: 'marketStand1', angle: Math.PI * 0.15, radius: 6 },
        { name: 'marketStand2', angle: Math.PI * 1.85, radius: 6 },
        { name: 'cart', angle: Math.PI * 0.4, radius: 7 },
        { name: 'bench1', angle: Math.PI * 0.7, radius: 5 },
        { name: 'bench2', angle: Math.PI * 1.3, radius: 5 },
        { name: 'bonfireLit', angle: Math.PI * 1.0, radius: 4 },
        { name: 'barrel', angle: Math.PI * 0.55, radius: 8 },
        { name: 'crate', angle: Math.PI * 1.45, radius: 6.5 },
        { name: 'bags', angle: Math.PI * 0.95, radius: 7 },
        { name: 'hay', angle: Math.PI * 1.7, radius: 8 }
      ];
      for (const p of propsSpec) {
        const x = cx + Math.cos(p.angle) * p.radius;
        const z = cz + Math.sin(p.angle) * p.radius;
        const y = this.world.getHeightAt(x, z);
        const rot = rand() * Math.PI * 2;
        this._placeAt(scene, p.name, x, z, y, rot, { kind: 'prop' });
      }
    }

    this._placePaths(scene, def);
  }

  _placePaths(scene, def) {
    const cx = def.center.x;
    const cz = def.center.z;

    const radii = def.size === 'large' ? [3, 5, 7, 9] : [3, 5, 7];
    for (const r of radii) {
      const tiles = Math.max(8, Math.round(r * 4));
      for (let i = 0; i < tiles; i++) {
        const a = (i / tiles) * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        const y = this.world.getHeightAt(x, z);
        if (i % 2 === 0) {
          this._placeAt(scene, 'pathSquare', x, z, y + 0.02, a, { kind: 'path' });
        }
      }
    }
  }

  _placeAt(scene, name, x, z, y, rotY, opts = {}) {
    const isBuilding = opts.kind === 'building';
    const asset = isBuilding ? this.assets.getBuilding(name) : this.assets.getProp(name);
    if (!asset || !asset.geometry) return;

    const mesh = new THREE.Mesh(asset.geometry, this.material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = opts.kind !== 'path';
    mesh.receiveShadow = true;
    scene.add(mesh);
    this.placedMeshes.push(mesh);

    const def = asset.def || {};
    if (!def.walkable && def.radius && def.radius > 0) {
      const top = y + (isBuilding ? 8 : 1.6);
      this.colliders.push({
        x, z, radius: def.radius, top, active: true, kind: name
      });
    }
  }
}
