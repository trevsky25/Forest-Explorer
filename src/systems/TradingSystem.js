import * as THREE from 'three';

const PROMPT_RANGE = 4.5;

export const RECIPES = [
  {
    id: 'wingsong',
    name: 'Wingsong',
    desc: 'Double-jump in mid-air, always.',
    cost: { feather: 3 },
    once: true
  },
  {
    id: 'staminaCharm',
    name: 'Stamina Charm',
    desc: 'Move 25% faster on foot.',
    cost: { berry: 10 },
    once: true
  },
  {
    id: 'glowLantern',
    name: 'Glow Lantern',
    desc: 'A warm lantern that lights your way at night.',
    cost: { crystal: 1, mushroom: 5 },
    once: true
  },
  {
    id: 'cabinKey',
    name: 'Cabin Key',
    desc: 'Press H to return to the village from anywhere.',
    cost: { log: 5, stone: 2 },
    once: true
  },
  {
    id: 'bloomSapling',
    name: 'Bloom Sapling',
    desc: 'A flowering sapling. Adds two saplings to your bag.',
    cost: { flower: 5, sapling: 1 },
    grant: { sapling: 2 },
    once: false
  }
];

const ITEM_COLORS = {
  log: '#a67a4a', sapling: '#7ba84a', stone: '#9a9a9a',
  mushroom: '#b83a2c', berry: '#c02850', flower: '#e87aa8',
  pinecone: '#7a4a2c', crystal: '#9adcff', feather: '#f0e6c4'
};

const ITEM_NAMES = {
  log: 'Logs', sapling: 'Saplings', stone: 'Stones',
  mushroom: 'Mushrooms', berry: 'Berries', flower: 'Flowers',
  pinecone: 'Pinecones', crystal: 'Crystals', feather: 'Feathers'
};

export class TradingSystem {
  constructor(scene, world, player, hud, toast, collectibles) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.hud = hud;
    this.toast = toast;
    this.collectibles = collectibles;

    this.unlocks = {
      wingsong: false,
      staminaCharm: false,
      glowLantern: false,
      cabinKey: false
    };
    this.cabinPos = null;

    this._postPosition = null;
    this._inRange = false;

    this._buildBeacon();
    this._buildPrompt();
    this._buildModal();
  }

  setPostPosition(x, y, z) {
    this._postPosition = new THREE.Vector3(x, y, z);
    this.cabinPos = new THREE.Vector3(x + 4, y, z + 4);
    this.beacon.position.set(x, y + 2.4, z);
    this.beaconRing.position.set(x, y + 0.04, z);
    this.beacon.visible = true;
    this.beaconRing.visible = true;
  }

  _buildBeacon() {
    const geom = new THREE.OctahedronGeometry(0.28, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    this.beacon = new THREE.Mesh(geom, mat);
    this.beacon.visible = false;
    this.scene.add(this.beacon);

    const ringGeom = new THREE.RingGeometry(0.9, 1.1, 28);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });
    this.beaconRing = new THREE.Mesh(ringGeom, ringMat);
    this.beaconRing.visible = false;
    this.scene.add(this.beaconRing);
  }

  _buildPrompt() {
    const el = document.createElement('div');
    el.id = 'trade-prompt';
    el.className = 'hud-card';
    el.style.cssText = `
      position:fixed; bottom:60px; left:50%; transform:translateX(-50%);
      padding:8px 16px; font-size:12px; letter-spacing:0.06em;
      pointer-events:none; opacity:0;
      transition: opacity 200ms ease;
      display:flex; align-items:center; gap:10px;
      z-index: 7;
    `;
    el.innerHTML = `
      <span style="opacity:0.55; font-size:10px; letter-spacing:0.18em;">MERCHANT</span>
      <span>Trade</span>
      <span style="opacity:0.5; font-size:10px; padding:2px 6px; border:1px solid rgba(255,255,255,0.18); border-radius:5px;">E</span>
    `;
    document.body.appendChild(el);
    this.promptEl = el;
  }

  _buildModal() {
    const root = document.createElement('div');
    root.id = 'trade-modal';
    root.style.cssText = `
      position: fixed; inset: 0; display: none;
      align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, rgba(15,18,12,0.6) 0%, rgba(8,12,9,0.92) 100%);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      z-index: 11; font-family: ui-rounded, sans-serif;
      color: #f3ead8;
    `;
    root.addEventListener('click', (e) => {
      if (e.target === root) this._setOpen(false);
    });

    const card = document.createElement('div');
    card.style.cssText = `
      width: 600px; max-width: 92vw; max-height: 88vh; overflow: hidden;
      background: rgba(22,30,24,0.72); border: 1px solid rgba(255,255,255,0.08);
      border-radius: 22px; box-shadow: 0 24px 80px rgba(0,0,0,0.5);
      display: flex; flex-direction: column;
    `;
    card.innerHTML = `
      <div style="padding:24px 28px 14px; display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1px solid rgba(255,255,255,0.06);">
        <div>
          <div style="font-size:10px; letter-spacing:0.4em; opacity:0.55;">VILLAGE MERCHANT</div>
          <h2 style="font-weight:300; font-size:22px; margin:6px 0 0;">Trade Your Forage</h2>
        </div>
        <button id="trade-close" style="cursor:pointer; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">CLOSE  [E]</button>
      </div>
      <div id="trade-list" style="padding: 18px 24px 24px; overflow-y:auto; display:flex; flex-direction:column; gap:10px;"></div>
    `;
    root.appendChild(card);
    document.body.appendChild(root);
    this.modalEl = root;
    this.listEl = card.querySelector('#trade-list');
    card.querySelector('#trade-close').addEventListener('click', () => this._setOpen(false));
  }

  _renderRecipes() {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';
    for (const r of RECIPES) {
      const owned = r.once && this.unlocks[r.id];
      const canAfford = !owned && this._canAfford(r.cost);
      const row = document.createElement('div');
      row.style.cssText = `
        display:flex; align-items:center; gap:14px;
        padding:14px 16px; border-radius:14px;
        background:rgba(255,255,255,0.04);
        border: 1px solid ${owned ? 'rgba(185,210,122,0.25)' : 'rgba(255,255,255,0.04)'};
      `;

      const left = document.createElement('div');
      left.style.cssText = `flex:1; min-width:0;`;
      left.innerHTML = `
        <div style="font-size:14px; font-weight:500;">${r.name} ${owned ? '<span style="font-size:10px; letter-spacing:0.18em; color:#b9d27a; margin-left:6px;">OWNED</span>' : ''}</div>
        <div style="font-size:12px; opacity:0.7; margin-top:4px;">${r.desc}</div>
      `;

      const cost = document.createElement('div');
      cost.style.cssText = `display:flex; flex-direction:column; gap:4px; min-width:120px;`;
      const costLabel = document.createElement('div');
      costLabel.style.cssText = `font-size:10px; letter-spacing:0.2em; opacity:0.5;`;
      costLabel.textContent = 'COST';
      cost.appendChild(costLabel);
      for (const [k, n] of Object.entries(r.cost)) {
        const have = this.collectibles.count(k);
        const ok = have >= n;
        const line = document.createElement('div');
        line.style.cssText = `display:flex; align-items:center; gap:6px; font-size:11px; font-family:ui-monospace, monospace; ${ok ? 'opacity:1;' : 'color:#e87a7a;'}`;
        line.innerHTML = `
          <span style="display:inline-block; width:9px; height:9px; border-radius:2px; background:${ITEM_COLORS[k] || '#888'}"></span>
          <span>${n}× ${ITEM_NAMES[k] || k}</span>
          <span style="opacity:0.6; margin-left:auto;">(${have})</span>
        `;
        cost.appendChild(line);
      }

      const btn = document.createElement('button');
      btn.style.cssText = `
        cursor: ${owned || !canAfford ? 'not-allowed' : 'pointer'};
        padding:10px 16px; border-radius:999px;
        border:1px solid ${owned ? 'rgba(185,210,122,0.4)' : canAfford ? 'rgba(255,210,80,0.5)' : 'rgba(255,255,255,0.1)'};
        background: ${owned ? 'rgba(185,210,122,0.08)' : canAfford ? 'rgba(255,210,80,0.12)' : 'rgba(255,255,255,0.03)'};
        color: ${owned ? '#b9d27a' : canAfford ? '#fff5d8' : 'rgba(255,255,255,0.45)'};
        font-size:11px; letter-spacing:0.18em; font-family:inherit;
        white-space: nowrap;
      `;
      btn.textContent = owned ? 'OWNED' : 'TRADE';
      btn.disabled = owned || !canAfford;
      btn.addEventListener('click', () => {
        if (this._purchase(r)) this._renderRecipes();
      });

      row.appendChild(left);
      row.appendChild(cost);
      row.appendChild(btn);
      this.listEl.appendChild(row);
    }
  }

  _canAfford(cost) {
    for (const [k, n] of Object.entries(cost)) {
      if (this.collectibles.count(k) < n) return false;
    }
    return true;
  }

  _purchase(recipe) {
    if (recipe.once && this.unlocks[recipe.id]) return false;
    if (!this._canAfford(recipe.cost)) return false;
    for (const [k, n] of Object.entries(recipe.cost)) {
      this.collectibles.use(k, n);
    }
    if (recipe.grant) {
      for (const [k, n] of Object.entries(recipe.grant)) {
        this.collectibles.add(k, n);
      }
    }
    if (recipe.once) {
      this.unlocks[recipe.id] = true;
      this._applyUnlock(recipe.id);
    }
    if (this.toast) this.toast.show(`Acquired: ${recipe.name}`, { duration: 2500, kind: 'event' });
    return true;
  }

  _applyUnlock(id) {
    if (id === 'wingsong') this.player.maxJumps = 2;
    else if (id === 'staminaCharm') {
      this.player.walkSpeed = 4.0 * 1.25;
      this.player.runSpeed = 7.5 * 1.25;
    } else if (id === 'glowLantern') {
      if (!this.lantern) {
        const light = new THREE.PointLight(0xffd28a, 0.0, 10, 1.5);
        light.position.set(0, 1.4, 0);
        this.player.root.add(light);
        this.lantern = light;
      }
    }
  }

  _applyAllUnlocks() {
    for (const id of Object.keys(this.unlocks)) {
      if (this.unlocks[id]) this._applyUnlock(id);
    }
  }

  tryTeleportHome() {
    if (!this.unlocks.cabinKey) return false;
    if (!this.cabinPos) return false;
    this.player.position.x = this.cabinPos.x;
    this.player.position.z = this.cabinPos.z;
    this.world.update(this.player.position);
    const gy = this.world.getHeightAt(this.cabinPos.x, this.cabinPos.z);
    this.player.groundY = gy;
    this.player.position.y = gy + this.player.heightOffset;
    if (this.toast) this.toast.show('Returned to the village.', { duration: 2200, kind: 'event' });
    return true;
  }

  setOpen(v) { this._setOpen(v); }
  isOpen() { return this.modalEl.style.display === 'flex'; }
  isInRange() { return this._inRange; }

  _setOpen(v) {
    if (v && !this._inRange) return;
    this.modalEl.style.display = v ? 'flex' : 'none';
    if (v) this._renderRecipes();
    if (this.onOpenChange) this.onOpenChange(v);
  }

  toggle() {
    this._setOpen(!this.isOpen());
  }

  update(dt, time) {
    if (!this._postPosition) return;
    if (this.beacon) {
      this.beacon.rotation.y += dt * 0.6;
      this.beacon.position.y = this._postPosition.y + 2.4 + Math.sin(time * 1.5) * 0.12;
      this.beaconRing.material.opacity = 0.35 + Math.sin(time * 1.8) * 0.15;
    }
    const p = this.player.position;
    const dx = p.x - this._postPosition.x;
    const dz = p.z - this._postPosition.z;
    const dist = Math.hypot(dx, dz);
    const inRange = dist <= PROMPT_RANGE;
    if (inRange !== this._inRange) {
      this._inRange = inRange;
      this.promptEl.style.opacity = inRange && !this.isOpen() ? '0.95' : '0';
    } else if (this.isOpen()) {
      this.promptEl.style.opacity = '0';
    }

    if (this.lantern && this.world && this.world.dayNight) {
      // noop, lantern intensity controlled externally
    }
  }

  setLanternIntensity(intensity) {
    if (this.lantern) this.lantern.intensity = intensity;
  }

  serialize() {
    return {
      unlocks: { ...this.unlocks },
      cabinPos: this.cabinPos ? { x: this.cabinPos.x, y: this.cabinPos.y, z: this.cabinPos.z } : null
    };
  }

  restore(data) {
    if (!data) return;
    if (data.unlocks) Object.assign(this.unlocks, data.unlocks);
    if (data.cabinPos) this.cabinPos = new THREE.Vector3(data.cabinPos.x, data.cabinPos.y, data.cabinPos.z);
    this._applyAllUnlocks();
  }
}
