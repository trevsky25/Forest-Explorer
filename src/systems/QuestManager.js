import * as THREE from 'three';
import { Shrine } from '../entities/Shrine.js';

const SHRINE_INTERACT_RANGE = 3.0;
const CHANNEL_DURATION = 2.4;

const QUESTS = [
  {
    id: 'awakening',
    title: 'The Awakening',
    biome: null,
    objective: 'Wake the Heart Tree by gathering four relics from the lands beyond.',
    intro: [
      'You are Eira, last keeper of an old wood that no longer remembers its name.',
      'The Heart Tree sleeps. Four relics, scattered across the lands, must be returned.',
      'Walk on. The compass will guide you.'
    ]
  },
  {
    id: 'mossstone',
    title: 'The Mossstone',
    biome: 'greenwood',
    relic: 'mossstone',
    objective: 'Find the Mossstone shrine in the Greenwood.',
    onArrive: 'A stone of old moss, warm in your hands. The Greenwood remembers.',
    minDist: 70,
    maxDist: 120
  },
  {
    id: 'sunfeather',
    title: 'The Sunfeather',
    biome: 'desert',
    relic: 'sunfeather',
    objective: 'Cross into the Sun Wastes and find the Sunfeather.',
    onArrive: 'A feather of trapped sunlight. The dunes settle.',
    minDist: 160,
    maxDist: 280
  },
  {
    id: 'frostshard',
    title: 'The Frostshard',
    biome: 'snow',
    relic: 'frostshard',
    objective: 'Climb the Frostpeaks and recover the Frostshard.',
    onArrive: 'A sliver of unmelting ice. The peaks fall quiet.',
    minDist: 160,
    maxDist: 280
  },
  {
    id: 'vinecrown',
    title: 'The Vinecrown',
    biome: 'rainforest',
    relic: 'vinecrown',
    objective: 'Push into the Verdant Reach and find the Vinecrown.',
    onArrive: 'A coil of green that hums against your palm. The canopy stirs.',
    minDist: 160,
    maxDist: 280
  },
  {
    id: 'hearttree',
    title: 'The Heart Tree',
    biome: null,
    objective: 'Return to the heart of the Greenwood and plant the relics.',
    onArrive: '',
    isFinal: true
  }
];

export class QuestManager {
  constructor(scene, world, player, toast, hud) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.toast = toast;
    this.hud = hud;

    this.questIndex = 0;
    this.activeShrine = null;
    this.completed = false;
    this.relics = [];

    this._channelProgress = 0;
    this._channelTarget = null;

    this._heartTreeAnchor = new THREE.Vector3(0, 0, 0);
    this._onCompleteCallbacks = [];

    this._tutorialShown = false;

    this.offerings = { flower: false, berry: false, crystal: false, mushroom: false };
    this._buildOfferingUI();
  }

  _buildOfferingUI() {
    const root = document.createElement('div');
    root.id = 'heart-offering';
    root.style.cssText = `
      position: fixed; inset: 0; display: none;
      align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, rgba(15,18,12,0.6) 0%, rgba(8,12,9,0.92) 100%);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      z-index: 11; font-family: ui-rounded, sans-serif; color: #f3ead8;
    `;
    const card = document.createElement('div');
    card.style.cssText = `
      width: 540px; max-width: 92vw; padding: 28px 32px;
      background: rgba(22,30,24,0.78); border: 1px solid rgba(255,220,130,0.18);
      border-radius: 22px; box-shadow: 0 24px 80px rgba(0,0,0,0.5);
    `;
    card.innerHTML = `
      <div style="font-size:10px; letter-spacing:0.4em; opacity:0.55;">THE HEART TREE</div>
      <h2 style="font-weight:300; font-size:24px; margin:8px 0 6px;">An Offering, Before the Bloom</h2>
      <p style="font-size:13px; opacity:0.8; line-height:1.55; margin:0 0 18px;">
        Each gift you place at the roots will shape what blooms.
        Offer what you have — or save it — and plant the relics when you are ready.
      </p>
      <div id="offer-list" style="display:flex; flex-direction:column; gap:10px;"></div>
      <div style="margin-top:22px; display:flex; gap:10px; justify-content:flex-end;">
        <button id="offer-skip" style="cursor:pointer; padding:10px 18px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">PLANT THE RELICS</button>
      </div>
    `;
    root.appendChild(card);
    document.body.appendChild(root);
    this.offeringRoot = root;
    this.offeringListEl = card.querySelector('#offer-list');
    card.querySelector('#offer-skip').addEventListener('click', () => this._closeOfferingAndComplete());
  }

  _renderOfferingList() {
    if (!this.offeringListEl || !this.collectibles) return;
    this.offeringListEl.innerHTML = '';
    const items = [
      { kind: 'flower', name: 'Flowers', flourish: 'Petals will swirl around the trunk.', color: '#e87aa8' },
      { kind: 'berry', name: 'Berries', flourish: 'Fruit will hang from the branches.', color: '#c02850' },
      { kind: 'crystal', name: 'Crystals', flourish: 'A soft glow will live in the bark.', color: '#9adcff' },
      { kind: 'mushroom', name: 'Mushrooms', flourish: 'A ring of glowing mushrooms will encircle the roots.', color: '#b83a2c' }
    ];
    for (const it of items) {
      const have = this.collectibles.count(it.kind);
      const offered = this.offerings[it.kind];
      const row = document.createElement('div');
      row.style.cssText = `
        display:flex; align-items:center; gap:14px;
        padding:12px 14px; border-radius:12px;
        background:rgba(255,255,255,0.04);
        border:1px solid ${offered ? 'rgba(255,220,130,0.35)' : 'rgba(255,255,255,0.04)'};
      `;
      row.innerHTML = `
        <span style="display:inline-block; width:14px; height:14px; border-radius:4px; background:${it.color}; box-shadow:0 0 6px ${it.color}66;"></span>
        <div style="flex:1; min-width:0;">
          <div style="font-size:13px;">${it.name} <span style="opacity:0.55; font-family:ui-monospace, monospace; font-size:11px; margin-left:4px;">(have ${have})</span></div>
          <div style="font-size:11px; opacity:0.7; margin-top:3px;">${it.flourish}</div>
        </div>
        <button data-kind="${it.kind}" style="
          cursor: ${offered || have <= 0 ? 'not-allowed' : 'pointer'};
          padding:8px 14px; border-radius:999px;
          border:1px solid ${offered ? 'rgba(255,220,130,0.45)' : have > 0 ? 'rgba(255,220,130,0.35)' : 'rgba(255,255,255,0.1)'};
          background:${offered ? 'rgba(255,220,130,0.12)' : have > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)'};
          color:${offered ? '#fff5d8' : have > 0 ? '#f3ead8' : 'rgba(255,255,255,0.45)'};
          font-size:11px; letter-spacing:0.16em; font-family:inherit;
        ">${offered ? 'OFFERED' : 'OFFER ALL'}</button>
      `;
      const btn = row.querySelector('button');
      btn.disabled = offered || have <= 0;
      btn.addEventListener('click', () => {
        if (offered || have <= 0) return;
        this.collectibles.use(it.kind, have);
        this.offerings[it.kind] = true;
        this._renderOfferingList();
        if (this.toast) this.toast.show(`${have} ${it.name.toLowerCase()} offered.`, { duration: 2200, kind: 'event' });
      });
      this.offeringListEl.appendChild(row);
    }
  }

  setCollectibles(collectibles) { this.collectibles = collectibles; }

  _openOffering() {
    if (this._offeringShown) return;
    this._offeringShown = true;
    if (document.exitPointerLock) document.exitPointerLock();
    if (this.onPauseChange) this.onPauseChange(true);
    this._renderOfferingList();
    this.offeringRoot.style.display = 'flex';
  }

  _closeOfferingAndComplete() {
    this.offeringRoot.style.display = 'none';
    if (this.onPauseChange) this.onPauseChange(false);
    this._completeFinalQuest();
  }

  begin() {
    if (!this._tutorialShown) {
      this._tutorialShown = true;
      const intro = QUESTS[0].intro;
      intro.forEach((line, i) => {
        setTimeout(() => this.toast.show(line, { duration: 4500, kind: 'narrative' }), i * 2600);
      });
      setTimeout(() => this._advanceQuest(), intro.length * 2600);
    } else {
      this._advanceQuest();
    }
  }

  _advanceQuest() {
    this.questIndex++;
    const q = this._currentQuest();
    if (!q) return;

    if (q.biome && q.relic) {
      const loc = this.world.biomes.findBiomeLocation(q.biome, this.player.position.x, this.player.position.z, q.minDist, q.maxDist);
      const fallback = loc || { x: this.player.position.x + q.minDist, z: this.player.position.z };
      const def = { ...q, x: fallback.x, z: fallback.z };
      this.activeShrine = new Shrine(this.scene, this.world, def);
      if (!this._restoring) {
        this.toast.show(`Quest: ${q.title}`, { duration: 3500, kind: 'narrative' });
        setTimeout(() => this.toast.show(q.objective, { duration: 4500, kind: 'hint' }), 1400);
      }
    } else if (q.isFinal) {
      this._heartTreeAnchor.set(0, this.world.getHeightAt(0, 0), 0);
      this._buildHeartTree();
      if (!this._restoring) {
        this.toast.show(`Quest: ${q.title}`, { duration: 4000, kind: 'narrative' });
        setTimeout(() => this.toast.show(q.objective, { duration: 5000, kind: 'hint' }), 1600);
      }
    }

    this._refreshHud();
  }

  _currentQuest() {
    return QUESTS[this.questIndex];
  }

  getCompassTarget() {
    if (this.activeShrine) {
      return { x: this.activeShrine.def.x, z: this.activeShrine.def.z, label: this._currentQuest()?.title || '' };
    }
    if (this._currentQuest()?.isFinal) {
      return { x: this._heartTreeAnchor.x, z: this._heartTreeAnchor.z, label: 'The Heart Tree' };
    }
    return null;
  }

  update(dt, time) {
    if (this.activeShrine) {
      this.activeShrine.update(dt, time);
      const dx = this.activeShrine.def.x - this.player.position.x;
      const dz = this.activeShrine.def.z - this.player.position.z;
      const d = Math.hypot(dx, dz);

      if (d < SHRINE_INTERACT_RANGE && !this.activeShrine.collected) {
        if (this._channelTarget !== this.activeShrine) {
          this._channelTarget = this.activeShrine;
          this._channelProgress = 0;
          this.hud.setChannel(0);
        }
        this._channelProgress += dt;
        this.hud.setChannel(Math.min(1, this._channelProgress / CHANNEL_DURATION));
        if (this._channelProgress >= CHANNEL_DURATION) {
          this._collectActiveShrine();
        }
      } else if (this._channelTarget === this.activeShrine) {
        this._channelTarget = null;
        this._channelProgress = 0;
        this.hud.setChannel(0);
      }
    } else if (this._currentQuest()?.isFinal && this.heartTreeMesh) {
      const dx = this._heartTreeAnchor.x - this.player.position.x;
      const dz = this._heartTreeAnchor.z - this.player.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 4 && !this.completed && !this._offeringShown) {
        if (!this._channelTarget) {
          this._channelTarget = 'heart';
          this._channelProgress = 0;
        }
        this._channelProgress += dt;
        this.hud.setChannel(Math.min(1, this._channelProgress / (CHANNEL_DURATION * 1.6)));
        if (this._channelProgress >= CHANNEL_DURATION * 1.6) {
          this._channelTarget = null;
          this._channelProgress = 0;
          this.hud.setChannel(0);
          this._openOffering();
        }
      } else if (this._channelTarget === 'heart') {
        this._channelTarget = null;
        this._channelProgress = 0;
        this.hud.setChannel(0);
      }
      this._animateHeartTree(dt, time);
    }
  }

  _collectActiveShrine() {
    const q = this._currentQuest();
    if (!q || !this.activeShrine) return;
    this.activeShrine.collect();
    this.relics.push(q.relic);

    this.toast.show(q.onArrive, { duration: 4500, kind: 'narrative' });
    this._channelTarget = null;
    this._channelProgress = 0;
    this.hud.setChannel(0);

    setTimeout(() => this._advanceQuest(), 1400);
  }

  _buildHeartTree() {
    const veg = this.world.vegetation;
    const oakGeom = veg.getGeometry('oak');
    const mat = veg.getTreeMaterial();
    const tree = new THREE.Mesh(oakGeom, mat);
    tree.position.copy(this._heartTreeAnchor);
    tree.scale.setScalar(2.4);
    tree.castShadow = true;
    tree.receiveShadow = true;
    this.scene.add(tree);
    this.heartTreeMesh = tree;

    const haloGeom = new THREE.RingGeometry(2.5, 2.9, 48);
    haloGeom.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff0a0,
      transparent: true,
      opacity: 0.4,
      depthWrite: false
    });
    this.heartHalo = new THREE.Mesh(haloGeom, haloMat);
    this.heartHalo.position.copy(this._heartTreeAnchor);
    this.heartHalo.position.y += 0.05;
    this.scene.add(this.heartHalo);
  }

  _animateHeartTree(dt, time) {
    if (this.heartHalo) {
      this.heartHalo.material.opacity = 0.32 + Math.sin(time * 1.2) * 0.12;
      this.heartHalo.rotation.y += dt * 0.2;
    }
  }

  _completeFinalQuest() {
    if (this.completed) return;
    this.completed = true;
    this._channelTarget = null;
    this._channelProgress = 0;
    this.hud.setChannel(0);

    const beats = [
      'You plant the relics in a circle around the Heart Tree.',
      'Light spills from the soil. The forest exhales.',
      'You walked far. You came back. The keeper is home.'
    ];
    beats.forEach((line, i) => {
      setTimeout(() => this.toast.show(line, { duration: 5500, kind: 'narrative' }), i * 4500);
    });

    setTimeout(() => {
      for (const cb of this._onCompleteCallbacks) cb();
    }, beats.length * 4500 + 800);

    if (this.heartTreeMesh) {
      this._growHeartTree();
      this._applyHeartTreeFlourishes();
    }
  }

  _applyHeartTreeFlourishes() {
    const anchor = this._heartTreeAnchor;
    if (this.offerings.crystal) {
      const light = new THREE.PointLight(0xffefa8, 1.6, 22, 1.4);
      light.position.set(anchor.x, anchor.y + 4, anchor.z);
      this.scene.add(light);
    }
    if (this.offerings.flower) {
      const petalsGeom = new THREE.IcosahedronGeometry(0.18, 0);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 3.0 + Math.random() * 0.6;
        const mat = new THREE.MeshBasicMaterial({
          color: [0xff8ab8, 0xffd28a, 0xb9d27a, 0xffefa8][i % 4]
        });
        const m = new THREE.Mesh(petalsGeom, mat);
        m.position.set(anchor.x + Math.cos(a) * r, anchor.y + 0.7 + Math.random() * 1.5, anchor.z + Math.sin(a) * r);
        this.scene.add(m);
      }
    }
    if (this.offerings.berry) {
      const berryGeom = new THREE.SphereGeometry(0.12, 8, 6);
      const mat = new THREE.MeshStandardMaterial({ color: 0xc02850, roughness: 0.6 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.2;
        const r = 1.4 + Math.random() * 0.5;
        const m = new THREE.Mesh(berryGeom, mat);
        m.position.set(anchor.x + Math.cos(a) * r, anchor.y + 2.2 + Math.random() * 1.4, anchor.z + Math.sin(a) * r);
        this.scene.add(m);
      }
    }
    if (this.offerings.mushroom) {
      const stemGeom = new THREE.CylinderGeometry(0.08, 0.10, 0.35, 8);
      const stemMat = new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.85 });
      const capGeom = new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xb83a2c, emissive: 0x66180c, emissiveIntensity: 0.6, roughness: 0.6
      });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 2.4 + Math.random() * 0.4;
        const x = anchor.x + Math.cos(a) * r;
        const z = anchor.z + Math.sin(a) * r;
        const y = this.world.getHeightAt(x, z);
        const stem = new THREE.Mesh(stemGeom, stemMat);
        stem.position.set(x, y + 0.18, z);
        this.scene.add(stem);
        const cap = new THREE.Mesh(capGeom, capMat);
        cap.position.set(x, y + 0.36, z);
        this.scene.add(cap);
      }
    }
  }

  _growHeartTree() {
    const start = performance.now();
    const startScale = this.heartTreeMesh.scale.x;
    const targetScale = 4.5;
    const duration = 5000;
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const s = startScale + (targetScale - startScale) * ease;
      this.heartTreeMesh.scale.setScalar(s);
      if (t < 1) requestAnimationFrame(tick);
    };
    tick();
  }

  onComplete(cb) {
    this._onCompleteCallbacks.push(cb);
  }

  _refreshHud() {
    const q = this._currentQuest();
    if (!q || !this.hud) return;
    this.hud.setQuest({
      title: q.title,
      objective: q.objective,
      step: this.questIndex,
      totalSteps: QUESTS.length - 1,
      relics: this.relics.slice()
    });
  }

  serialize() {
    return {
      questIndex: this.questIndex,
      relics: this.relics.slice(),
      tutorialShown: this._tutorialShown,
      completed: this.completed
    };
  }

  restore(data) {
    if (!data) return;
    this._restoring = true;
    this._tutorialShown = data.tutorialShown ?? false;
    this.relics = data.relics ?? [];
    const target = data.questIndex ?? 0;
    this.completed = data.completed ?? false;
    this.questIndex = 0;
    while (this.questIndex < target) {
      this._advanceQuest();
      if (this.activeShrine) {
        this.activeShrine.dispose();
        this.activeShrine = null;
      }
    }
    if (this.questIndex < QUESTS.length - 1 && !this.activeShrine && this._currentQuest()?.biome) {
      this._spawnCurrentShrine();
    }
    if (this._currentQuest()?.isFinal && !this.heartTreeMesh) {
      this._heartTreeAnchor.set(0, this.world.getHeightAt(0, 0), 0);
      this._buildHeartTree();
    }
    this._refreshHud();
    this._restoring = false;
  }

  _spawnCurrentShrine() {
    const q = this._currentQuest();
    if (!q || !q.biome) return;
    const loc = this.world.biomes.findBiomeLocation(q.biome, this.player.position.x, this.player.position.z, q.minDist, q.maxDist);
    const fallback = loc || { x: this.player.position.x + q.minDist, z: this.player.position.z };
    const def = { ...q, x: fallback.x, z: fallback.z };
    this.activeShrine = new Shrine(this.scene, this.world, def);
  }
}
