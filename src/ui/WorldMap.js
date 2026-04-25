import { BIOMES } from '../world/BiomeManager.js';

const MAP_SIZE = 520;
const VIEW_RADIUS = 600;
const SAMPLE_STEP = 4;

const BIOME_TINT = {
  greenwood: '#5e7a45',
  pineHighlands: '#4a6045',
  birchmoor: '#7a905a',
  ashenHollow: '#3e3530',
  desert: '#c9a972',
  snow: '#d8e0e8',
  rainforest: '#365e3a',
  meadow: '#8ab056'
};

const RELIC_COLOR = {
  mossstone: '#86d99a',
  sunfeather: '#ffcf6a',
  frostshard: '#9adcff',
  vinecrown: '#6dd47a'
};

export class WorldMap {
  constructor(biomeManager) {
    this.biomeManager = biomeManager;
    this._build();
    this._isOpen = false;
  }

  _build() {
    const root = document.createElement('div');
    root.id = 'world-map';
    root.style.cssText = `
      position: fixed; inset: 0; display: none;
      align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, rgba(15,18,12,0.65) 0%, rgba(8,12,9,0.92) 100%);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      z-index: 11; font-family: ui-rounded, sans-serif;
      color: #f3ead8;
    `;
    root.addEventListener('click', (e) => {
      if (e.target === root) this._userRequestedClose();
    });

    const card = document.createElement('div');
    card.style.cssText = `
      display: flex; gap: 24px; padding: 28px;
      background: rgba(22,30,24,0.72); border: 1px solid rgba(255,255,255,0.08);
      border-radius: 22px; box-shadow: 0 24px 80px rgba(0,0,0,0.5);
      max-width: 92vw; max-height: 92vh;
    `;

    const mapWrap = document.createElement('div');
    mapWrap.style.cssText = `position: relative; flex-shrink:0;`;
    const canvas = document.createElement('canvas');
    canvas.width = MAP_SIZE;
    canvas.height = MAP_SIZE;
    canvas.style.cssText = `display:block; border-radius:14px; background:#1a1f1a;`;
    mapWrap.appendChild(canvas);

    const compassRose = document.createElement('div');
    compassRose.style.cssText = `
      position: absolute; inset: 0; pointer-events: none;
      font-family: ui-rounded, sans-serif; font-size: 11px;
      color: rgba(255,255,255,0.7); letter-spacing: 0.3em;
    `;
    compassRose.innerHTML = `
      <div style="position:absolute; top:8px; left:50%; transform:translateX(-50%); text-shadow:0 1px 4px rgba(0,0,0,0.7);">N</div>
      <div style="position:absolute; bottom:8px; left:50%; transform:translateX(-50%); text-shadow:0 1px 4px rgba(0,0,0,0.7);">S</div>
      <div style="position:absolute; left:8px; top:50%; transform:translateY(-50%); text-shadow:0 1px 4px rgba(0,0,0,0.7);">W</div>
      <div style="position:absolute; right:8px; top:50%; transform:translateY(-50%); text-shadow:0 1px 4px rgba(0,0,0,0.7);">E</div>
    `;
    mapWrap.appendChild(compassRose);
    card.appendChild(mapWrap);

    const sidebar = document.createElement('div');
    sidebar.style.cssText = `
      width: 240px; display: flex; flex-direction: column; gap: 14px;
    `;
    sidebar.innerHTML = `
      <div>
        <div style="font-size:10px; letter-spacing:0.4em; opacity:0.5;">WORLD MAP</div>
        <h2 id="map-biome" style="font-weight:300; font-size:26px; margin:8px 0 6px; line-height:1.1;"></h2>
        <div id="map-coords" style="font-family:ui-monospace,monospace; font-size:11px; opacity:0.55; letter-spacing:0.04em;"></div>
      </div>
      <div id="map-quest-block" style="display:none; margin-top:4px;">
        <div style="font-size:10px; letter-spacing:0.3em; opacity:0.5; margin-bottom:6px;">CURRENT QUEST</div>
        <div id="map-quest-title" style="font-size:15px; font-weight:400;"></div>
        <div id="map-quest-dist" style="font-size:11px; margin-top:4px; opacity:0.65; font-family:ui-monospace,monospace; letter-spacing:0.04em;"></div>
      </div>
      <div style="margin-top:6px; padding-top:14px; border-top:1px solid rgba(255,255,255,0.06);">
        <div style="font-size:10px; letter-spacing:0.3em; opacity:0.5; margin-bottom:10px;">LANDS</div>
        <div id="map-legend" style="display:grid; grid-template-columns: 1fr 1fr; gap:7px 12px; font-size:11px;"></div>
      </div>
      <button id="map-close" style="margin-top:auto; cursor:pointer; padding:10px 18px; border-radius:999px; border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.04); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">CLOSE  [R]</button>
    `;
    card.appendChild(sidebar);

    root.appendChild(card);
    document.body.appendChild(root);

    this.root = root;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.coordsEl = sidebar.querySelector('#map-coords');
    this.biomeEl = sidebar.querySelector('#map-biome');
    this.questBlockEl = sidebar.querySelector('#map-quest-block');
    this.questTitleEl = sidebar.querySelector('#map-quest-title');
    this.questDistEl = sidebar.querySelector('#map-quest-dist');
    this.legendEl = sidebar.querySelector('#map-legend');

    sidebar.querySelector('#map-close').addEventListener('click', () => this._userRequestedClose());

    this._renderLegend();
  }

  _renderLegend() {
    const biomesOrdered = [
      'greenwood', 'pineHighlands', 'birchmoor', 'ashenHollow',
      'desert', 'snow', 'rainforest', 'meadow'
    ];
    this.legendEl.innerHTML = '';
    for (const id of biomesOrdered) {
      const b = BIOMES[id];
      if (!b) continue;
      const row = document.createElement('div');
      row.style.cssText = `display:flex; align-items:center; gap:6px;`;
      row.innerHTML = `<span style="display:inline-block; width:11px; height:11px; border-radius:3px; background:${BIOME_TINT[id]}; border:1px solid rgba(255,255,255,0.15);"></span><span style="opacity:0.85;">${b.name.replace(/^The /, '')}</span>`;
      this.legendEl.appendChild(row);
    }
  }

  open({ playerPos, playerYaw, currentBiome, quest, target, pois }) {
    this._isOpen = true;
    this.root.style.display = 'flex';
    this._render({ playerPos, playerYaw, currentBiome, quest, target, pois });
  }

  hide() {
    this._isOpen = false;
    this.root.style.display = 'none';
  }

  _userRequestedClose() {
    if (!this._isOpen) return;
    this.hide();
    if (this.onClose) this.onClose();
  }

  isOpen() {
    return this._isOpen;
  }

  _render({ playerPos, playerYaw, currentBiome, quest, target, pois }) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);

    for (let py = 0; py < MAP_SIZE; py += SAMPLE_STEP) {
      for (let px = 0; px < MAP_SIZE; px += SAMPLE_STEP) {
        const wx = playerPos.x + (px - MAP_SIZE / 2) * (VIEW_RADIUS * 2 / MAP_SIZE);
        const wz = playerPos.z - (py - MAP_SIZE / 2) * (VIEW_RADIUS * 2 / MAP_SIZE);
        const biome = this.biomeManager.biomeAt(wx, wz);
        ctx.fillStyle = BIOME_TINT[biome.id] || '#5e7a45';
        ctx.fillRect(px, py, SAMPLE_STEP, SAMPLE_STEP);
      }
    }

    const grad = ctx.createRadialGradient(MAP_SIZE/2, MAP_SIZE/2, MAP_SIZE/3, MAP_SIZE/2, MAP_SIZE/2, MAP_SIZE/2);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const stepWorld = 100;
    const stepPx = (stepWorld / VIEW_RADIUS) * (MAP_SIZE / 2);
    for (let s = stepPx; s < MAP_SIZE / 2; s += stepPx) {
      ctx.beginPath();
      ctx.arc(MAP_SIZE/2, MAP_SIZE/2, s, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (Array.isArray(pois)) {
      for (const poi of pois) {
        this._drawMarker(poi.x - playerPos.x, poi.z - playerPos.z, poi.color || '#9adcff', poi.label, poi.size || 5);
      }
    }
    if (target) {
      this._drawMarker(target.x - playerPos.x, target.z - playerPos.z, '#ffd24a', target.label);
    }

    const heartTreePos = { x: 0, z: 0 };
    if (currentBiome && Math.hypot(heartTreePos.x - playerPos.x, heartTreePos.z - playerPos.z) <= VIEW_RADIUS) {
      this._drawHeart(heartTreePos.x - playerPos.x, heartTreePos.z - playerPos.z);
    }

    ctx.save();
    ctx.translate(MAP_SIZE/2, MAP_SIZE/2);
    ctx.rotate(playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (this.coordsEl) {
      this.coordsEl.textContent = `X ${Math.round(playerPos.x)}   Z ${Math.round(playerPos.z)}`;
    }
    if (this.biomeEl) {
      this.biomeEl.textContent = currentBiome ? currentBiome.name : 'Unknown';
    }
    if (this.questBlockEl) {
      if (target && quest) {
        this.questBlockEl.style.display = '';
        this.questTitleEl.textContent = quest.title || target.label;
        const dx = target.x - playerPos.x;
        const dz = target.z - playerPos.z;
        this.questDistEl.textContent = `${Math.round(Math.hypot(dx, dz))} m  ·  ${this._compassWord(dx, dz)}`;
      } else {
        this.questBlockEl.style.display = 'none';
      }
    }
  }

  _drawMarker(dx, dz, color, label, size = 7) {
    const ctx = this.ctx;
    const dist = Math.hypot(dx, dz);
    let px, py, onScreen = true;
    if (dist <= VIEW_RADIUS) {
      px = MAP_SIZE / 2 + (dx / VIEW_RADIUS) * (MAP_SIZE / 2);
      py = MAP_SIZE / 2 - (dz / VIEW_RADIUS) * (MAP_SIZE / 2);
    } else {
      onScreen = false;
      const angle = Math.atan2(dx, dz);
      const r = MAP_SIZE / 2 - 18;
      px = MAP_SIZE / 2 + Math.sin(angle) * r;
      py = MAP_SIZE / 2 - Math.cos(angle) * r;
    }

    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    if (onScreen) {
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const angle = Math.atan2(dx, dz);
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 6);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (label && onScreen) {
      ctx.save();
      ctx.font = '600 11px ui-rounded, sans-serif';
      ctx.fillStyle = '#fff5d8';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.textAlign = 'center';
      ctx.fillText(label, px, py - 12);
      ctx.restore();
    }
  }

  _drawHeart(dx, dz) {
    const ctx = this.ctx;
    const px = MAP_SIZE / 2 + (dx / VIEW_RADIUS) * (MAP_SIZE / 2);
    const py = MAP_SIZE / 2 - (dz / VIEW_RADIUS) * (MAP_SIZE / 2);
    ctx.save();
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffe9a8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.font = '600 10px ui-rounded, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText('Heart Tree', px, py - 10);
    ctx.restore();
  }

  _compassWord(dx, dz) {
    const a = (Math.atan2(dx, dz) * 180 / Math.PI + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(a / 45) % 8];
  }
}
