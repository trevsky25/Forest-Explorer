import { BIOMES } from '../world/BiomeManager.js';

const SIZE = 168;
const VIEW_RADIUS = 110;
const SAMPLE_STEP = 2;
const REDRAW_INTERVAL = 0.10;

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

export class MiniMap {
  constructor(biomeManager) {
    this.biomeManager = biomeManager;

    const wrap = document.createElement('div');
    wrap.id = 'minimap';
    wrap.className = 'hud-card';
    wrap.style.cssText = `
      position: fixed; top: 12px; right: 12px;
      width: ${SIZE}px; height: ${SIZE}px;
      padding: 0; overflow: hidden; border-radius: 18px;
    `;
    document.body.appendChild(wrap);

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.style.cssText = `display:block; width:100%; height:100%;`;
    wrap.appendChild(canvas);

    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: absolute; inset: 0; pointer-events: none;
      font-family: ui-rounded, sans-serif; font-size: 9px;
      color: rgba(255,255,255,0.85); letter-spacing: 0.2em;
    `;
    overlay.innerHTML = `
      <div style="position:absolute; top:6px; left:50%; transform:translateX(-50%); text-shadow:0 1px 3px rgba(0,0,0,0.8);">N</div>
    `;
    wrap.appendChild(overlay);

    const ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ringSvg.setAttribute('width', SIZE);
    ringSvg.setAttribute('height', SIZE);
    ringSvg.style.cssText = `position:absolute; top:0; left:0; pointer-events:none;`;
    ringSvg.innerHTML = `
      <circle cx="${SIZE/2}" cy="${SIZE/2}" r="${SIZE/2 - 1}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
      <circle cx="${SIZE/2}" cy="${SIZE/2}" r="${SIZE/2 - 18}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1" />
    `;
    wrap.appendChild(ringSvg);

    this.wrap = wrap;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this._timer = 0;
    this._lastBiomePixels = null;
    this._lastSampleX = NaN;
    this._lastSampleZ = NaN;
  }

  update(dt, playerPos, yaw, target, pois) {
    this._timer += dt;
    const moved = Math.abs(playerPos.x - this._lastSampleX) > 4 || Math.abs(playerPos.z - this._lastSampleZ) > 4;
    if (this._timer >= REDRAW_INTERVAL || moved || !this._lastBiomePixels) {
      this._timer = 0;
      this._renderBiomeBase(playerPos);
      this._lastSampleX = playerPos.x;
      this._lastSampleZ = playerPos.z;
    }
    this._renderOverlay(playerPos, yaw, target, pois);
  }

  _renderBiomeBase(playerPos) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, SIZE, SIZE);
    const cellsPerSide = SIZE / SAMPLE_STEP;
    const worldUnitPerCell = (VIEW_RADIUS * 2) / cellsPerSide;
    for (let py = 0; py < SIZE; py += SAMPLE_STEP) {
      for (let px = 0; px < SIZE; px += SAMPLE_STEP) {
        const wx = playerPos.x + (px - SIZE / 2) * (worldUnitPerCell / SAMPLE_STEP);
        const wz = playerPos.z - (py - SIZE / 2) * (worldUnitPerCell / SAMPLE_STEP);
        const biome = this.biomeManager.biomeAt(wx, wz);
        ctx.fillStyle = BIOME_TINT[biome.id] || '#5e7a45';
        ctx.fillRect(px, py, SAMPLE_STEP, SAMPLE_STEP);
      }
    }
    const grad = ctx.createRadialGradient(SIZE/2, SIZE/2, SIZE/3, SIZE/2, SIZE/2, SIZE/2);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SIZE, SIZE);
    this._lastBiomePixels = true;
  }

  _renderOverlay(playerPos, yaw, target, pois) {
    const ctx = this.ctx;
    if (!this._lastBiomePixels) return;

    if (Array.isArray(pois)) {
      for (const poi of pois) {
        const dx = poi.x - playerPos.x;
        const dz = poi.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > VIEW_RADIUS) continue;
        const px = SIZE / 2 + (dx / VIEW_RADIUS) * (SIZE / 2);
        const py = SIZE / 2 - (dz / VIEW_RADIUS) * (SIZE / 2);
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = poi.color || '#ffd28a';
        ctx.shadowColor = poi.color || '#ffd28a';
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    if (target) {
      const dx = target.x - playerPos.x;
      const dz = target.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= VIEW_RADIUS) {
        const px = SIZE / 2 + (dx / VIEW_RADIUS) * (SIZE / 2);
        const py = SIZE / 2 - (dz / VIEW_RADIUS) * (SIZE / 2);
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd24a';
        ctx.shadowColor = '#ffd24a';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        const angle = Math.atan2(dx, dz);
        const r = SIZE / 2 - 12;
        const px = SIZE / 2 + Math.sin(angle) * r;
        const py = SIZE / 2 - Math.cos(angle) * r;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.fillStyle = '#ffd24a';
        ctx.shadowColor = '#ffd24a';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 5);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(SIZE / 2, SIZE / 2);
    ctx.rotate(yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  setVisible(v) {
    this.wrap.style.display = v ? '' : 'none';
  }
}
