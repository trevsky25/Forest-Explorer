export class HUD {
  constructor() {
    this._injectStyles();
    this._buildFps();
    this._buildInventory();
    this._buildQuest();
    this._buildCompass();
    this._buildBiomeBanner();
    this._buildClock();
    this._buildTool();
    this._buildChannel();
    this._buildVignette();
    this._buildEnding();
  }

  _injectStyles() {
    if (document.getElementById('hud-styles')) return;
    const style = document.createElement('style');
    style.id = 'hud-styles';
    style.textContent = `
      .hud-card {
        font-family: ui-rounded, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        background: rgba(14, 22, 18, 0.55);
        backdrop-filter: blur(10px) saturate(1.1);
        -webkit-backdrop-filter: blur(10px) saturate(1.1);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        color: #ecf2e7;
        box-shadow: 0 4px 18px rgba(0,0,0,0.25);
        pointer-events: none;
        z-index: 5;
      }
      .hud-label { font-size: 10px; opacity: 0.6; letter-spacing: 0.12em; text-transform: uppercase; }
      .hud-value { font-size: 18px; font-weight: 500; letter-spacing: 0.02em; }
      .hud-progress-track {
        width: 240px; height: 6px; background: rgba(255,255,255,0.08);
        border-radius: 999px; overflow: hidden; margin-top: 6px;
      }
      .hud-progress-fill {
        height: 100%; background: linear-gradient(90deg, #b9d27a, #ffd24a);
        border-radius: 999px; transition: width 600ms cubic-bezier(.2,.7,.2,1);
        box-shadow: 0 0 10px rgba(255, 210, 80, 0.4);
      }
      .hud-vignette {
        position: fixed; inset: 0; pointer-events: none; z-index: 3;
        background: radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(0,0,0,0.45) 100%);
      }
      .compass-strip {
        position: fixed; top: 18px; left: 50%; transform: translateX(-50%);
        width: 460px; height: 36px; overflow: hidden; pointer-events: none; z-index: 6;
        mask-image: linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%);
        -webkit-mask-image: linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%);
      }
      .compass-track {
        position: relative; height: 100%; will-change: transform;
        font-family: ui-monospace, monospace; font-size: 10px;
        color: rgba(255,255,255,0.7); letter-spacing: 0.15em;
      }
      .compass-tick { position: absolute; top: 0; transform: translateX(-50%); }
      .compass-tick .mark { width: 1px; height: 8px; background: rgba(255,255,255,0.45); margin: 0 auto; }
      .compass-tick .label { margin-top: 4px; text-align: center; }
      .compass-marker {
        position: absolute; left: 50%; top: 0; transform: translateX(-50%);
        width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent;
        border-top: 8px solid rgba(255,255,255,0.85); pointer-events: none;
      }
      .compass-objective {
        position: absolute; top: 8px; transform: translateX(-50%); pointer-events: none;
        display: flex; flex-direction: column; align-items: center;
      }
      .compass-objective .dot {
        width: 8px; height: 8px; border-radius: 50%;
        background: #ffd24a; box-shadow: 0 0 10px #ffd24a;
      }
      .compass-objective .lbl {
        margin-top: 4px; font-family: ui-rounded, sans-serif; font-size: 11px;
        color: #fff5d8; text-shadow: 0 1px 4px rgba(0,0,0,0.6); letter-spacing: 0.04em;
        white-space: nowrap;
      }
      .biome-banner {
        position: fixed; top: 50%; left: 50%; transform: translate(-50%, -180%);
        font-family: ui-rounded, sans-serif; font-size: 26px; font-weight: 300;
        color: #fff5d8; letter-spacing: 0.4em; text-transform: uppercase;
        text-shadow: 0 2px 14px rgba(0,0,0,0.7);
        pointer-events: none; opacity: 0;
        transition: opacity 1200ms ease;
        z-index: 7;
      }
      .biome-banner.visible { opacity: 1; }
      .quest-card {
        position: fixed; top: 70px; left: 16px; padding: 12px 16px; min-width: 240px; max-width: 320px;
      }
      .quest-card .obj { font-size: 13px; opacity: 0.85; margin-top: 4px; line-height: 1.4; }
      .quest-card .relics { display: flex; gap: 6px; margin-top: 10px; }
      .quest-card .relic {
        width: 14px; height: 14px; border-radius: 4px;
        background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15);
      }
      .quest-card .relic.filled { box-shadow: 0 0 8px currentColor; }
      .channel-bar {
        position: fixed; bottom: 110px; left: 50%; transform: translateX(-50%);
        width: 220px; height: 4px; background: rgba(255,255,255,0.1);
        border-radius: 999px; overflow: hidden; opacity: 0; transition: opacity 200ms ease;
        pointer-events: none; z-index: 7;
      }
      .channel-bar.visible { opacity: 1; }
      .channel-fill {
        height: 100%; width: 0%; background: linear-gradient(90deg, #b9d27a, #ffd24a);
        box-shadow: 0 0 10px rgba(255,220,130,0.5);
      }
    `;
    document.head.appendChild(style);
  }

  _buildFps() {
    let el = document.getElementById('hud');
    if (el) {
      el.classList.add('hud-card');
      el.style.cssText = `position:fixed; top:12px; left:12px; padding:6px 10px; font-size:11px; opacity:0.65; font-family:ui-monospace,monospace;`;
    }
    this.fpsEl = el;
  }

  _buildInventory() {
    this._inventoryState = {};
    this._buildBagButton();
    this._buildBagPanel();
  }

  _buildBagButton() {
    const el = document.createElement('button');
    el.id = 'bag-btn';
    el.className = 'hud-card';
    el.style.cssText = `
      position:fixed; bottom:12px; left:140px; padding:8px 14px;
      cursor:pointer; pointer-events:auto;
      font-family: inherit; font-size:11px; letter-spacing:0.18em;
      color:#f3ead8;
      display:flex; align-items:center; gap:8px;
      transition: background 0.15s ease;
      z-index: 13;
    `;
    el.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
        <path d="M3 4.5h7l1 7H2l1-7z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none" />
        <path d="M4.5 4.5V3.2a2 2 0 0 1 4 0v1.3" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" />
      </svg>
      <span>BAG</span>
      <span id="bag-btn-count" style="font-family:ui-monospace,monospace; opacity:0.7;">0</span>
      <span style="opacity:0.5; font-size:10px; padding:2px 6px; border:1px solid rgba(255,255,255,0.18); border-radius:5px; margin-left:4px;">B</span>
    `;
    el.addEventListener('mouseenter', () => { el.style.background = 'rgba(30, 40, 32, 0.7)'; });
    el.addEventListener('mouseleave', () => { el.style.background = ''; });
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this._onBagToggle) this._onBagToggle();
    });
    document.body.appendChild(el);
    this.bagButton = el;
    this.bagButtonCountEl = el.querySelector('#bag-btn-count');
  }

  _buildBagPanel() {
    const root = document.createElement('div');
    root.id = 'bag-panel';
    root.style.cssText = `
      position: fixed; inset: 0; display: none;
      align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, rgba(15,18,12,0.6) 0%, rgba(8,12,9,0.92) 100%);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      z-index: 11; font-family: ui-rounded, sans-serif;
      color: #f3ead8;
    `;
    root.addEventListener('click', (e) => {
      if (e.target === root && this._onBagToggle) this._onBagToggle();
    });

    const card = document.createElement('div');
    card.style.cssText = `
      width: 540px; max-width: 92vw; max-height: 88vh; overflow: hidden;
      background: rgba(22,30,24,0.72); border: 1px solid rgba(255,255,255,0.08);
      border-radius: 22px; box-shadow: 0 24px 80px rgba(0,0,0,0.5);
      display: flex; flex-direction: column;
    `;
    card.innerHTML = `
      <div style="padding:24px 28px 14px; display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1px solid rgba(255,255,255,0.06);">
        <div>
          <div style="font-size:10px; letter-spacing:0.4em; opacity:0.55;">YOUR BAG</div>
          <h2 style="font-weight:300; font-size:22px; margin:6px 0 0;">Foraging Pouch</h2>
        </div>
        <button id="bag-close" style="cursor:pointer; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">CLOSE  [B]</button>
      </div>
      <div style="padding: 22px 28px 26px; overflow-y:auto;">
        <div style="font-size:10px; letter-spacing:0.3em; opacity:0.5; margin-bottom:10px;">RESOURCES</div>
        <div id="bag-resources" style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:18px;"></div>
        <div style="font-size:10px; letter-spacing:0.3em; opacity:0.5; margin-bottom:10px;">FORAGE</div>
        <div id="bag-forage" style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;"></div>
      </div>
    `;
    root.appendChild(card);
    document.body.appendChild(root);
    this.bagPanel = root;
    this.bagResourcesEl = card.querySelector('#bag-resources');
    this.bagForageEl = card.querySelector('#bag-forage');
    card.querySelector('#bag-close').addEventListener('click', () => {
      if (this._onBagToggle) this._onBagToggle();
    });
  }

  setBagToggleHandler(cb) { this._onBagToggle = cb; }

  setBagOpen(isOpen) {
    if (this.bagPanel) this.bagPanel.style.display = isOpen ? 'flex' : 'none';
  }

  isBagOpen() {
    return this.bagPanel && this.bagPanel.style.display === 'flex';
  }

  updateInventory(inv) {
    this._inventoryState = inv;
    const total = Object.values(inv).reduce((s, n) => s + (n || 0), 0);
    if (this.bagButtonCountEl) this.bagButtonCountEl.textContent = total;
    this._renderBagItems(inv);
  }

  _renderBagItems(inv) {
    const meta = {
      log:      { name: 'Logs',       color: '#a67a4a', group: 'resources' },
      sapling:  { name: 'Saplings',   color: '#7ba84a', group: 'resources' },
      stone:    { name: 'Stones',     color: '#9a9a9a', group: 'resources' },
      pinecone: { name: 'Pinecones',  color: '#7a4a2c', group: 'forage' },
      mushroom: { name: 'Mushrooms',  color: '#b83a2c', group: 'forage' },
      berry:    { name: 'Berries',    color: '#c02850', group: 'forage' },
      flower:   { name: 'Flowers',    color: '#e87aa8', group: 'forage' },
      crystal:  { name: 'Crystals',   color: '#9adcff', group: 'forage' },
      feather:  { name: 'Feathers',   color: '#f0e6c4', group: 'forage' }
    };
    const renderInto = (parent, group) => {
      if (!parent) return;
      parent.innerHTML = '';
      for (const [key, def] of Object.entries(meta)) {
        if (def.group !== group) continue;
        const v = inv[key] ?? 0;
        const cell = document.createElement('div');
        cell.style.cssText = `
          display:flex; align-items:center; gap:10px;
          padding:9px 12px; border-radius:10px;
          background:rgba(255,255,255,0.04);
          opacity: ${v > 0 ? '1' : '0.45'};
        `;
        cell.innerHTML = `
          <span style="display:inline-block; width:14px; height:14px; border-radius:4px; background:${def.color}; box-shadow:0 0 6px ${def.color}66;"></span>
          <span style="flex:1; font-size:13px;">${def.name}</span>
          <span style="font-family:ui-monospace,monospace; font-size:13px; color:#ffd6a8;">${v}</span>
        `;
        parent.appendChild(cell);
      }
    };
    renderInto(this.bagResourcesEl, 'resources');
    renderInto(this.bagForageEl, 'forage');
  }

  _buildQuest() {
    const el = document.createElement('div');
    el.className = 'hud-card quest-card';
    el.innerHTML = `
      <div class="hud-label">Current Quest</div>
      <div class="hud-value" id="quest-title">—</div>
      <div class="obj" id="quest-obj">—</div>
      <div class="relics" id="quest-relics"></div>
    `;
    document.body.appendChild(el);
    this.questTitleEl = el.querySelector('#quest-title');
    this.questObjEl = el.querySelector('#quest-obj');
    this.questRelicsEl = el.querySelector('#quest-relics');
  }

  _buildCompass() {
    const strip = document.createElement('div');
    strip.className = 'compass-strip';
    strip.innerHTML = `
      <div class="compass-track" id="compass-track"></div>
      <div class="compass-marker"></div>
    `;
    document.body.appendChild(strip);
    this.compassTrackEl = strip.querySelector('#compass-track');
    this._buildCompassTicks();
    this._compassObj = null;
  }

  _buildCompassTicks() {
    const directions = [
      { deg: 0, label: 'N' }, { deg: 45, label: 'NE' },
      { deg: 90, label: 'E' }, { deg: 135, label: 'SE' },
      { deg: 180, label: 'S' }, { deg: 225, label: 'SW' },
      { deg: 270, label: 'W' }, { deg: 315, label: 'NW' }
    ];
    this._compassTicks = directions.map(d => {
      const t = document.createElement('div');
      t.className = 'compass-tick';
      t.innerHTML = `<div class="mark"></div><div class="label">${d.label}</div>`;
      this.compassTrackEl.appendChild(t);
      return { el: t, deg: d.deg };
    });
  }

  _buildBiomeBanner() {
    const el = document.createElement('div');
    el.className = 'biome-banner';
    document.body.appendChild(el);
    this.biomeBannerEl = el;
    this._lastBiomeId = null;
  }

  _buildClock() {
    const el = document.createElement('div');
    el.className = 'hud-card';
    el.style.cssText = `position:fixed; bottom:12px; right:12px; padding:8px 12px; font-size:12px; display:flex; align-items:center; gap:8px;`;
    el.innerHTML = `<div id="clock-icon" style="width:10px; height:10px; border-radius:999px; background:#ffd24a; box-shadow:0 0 8px #ffd24a;"></div><span id="clock-label">Day</span>`;
    document.body.appendChild(el);
    this.clockIconEl = el.querySelector('#clock-icon');
    this.clockLabelEl = el.querySelector('#clock-label');
  }

  _buildTool() {
    const el = document.createElement('div');
    el.className = 'hud-card';
    el.style.cssText = `position:fixed; bottom:12px; left:50%; transform:translateX(-50%); padding:6px 14px; font-size:11px; letter-spacing:0.04em; opacity:0.85;`;
    el.textContent = 'AXE  ·  L-Click chop  ·  R-Click plant';
    document.body.appendChild(el);
  }

  buildMenuButton(onClick) {
    const el = document.createElement('button');
    el.id = 'menu-btn';
    el.className = 'hud-card';
    el.style.cssText = `
      position:fixed; bottom:12px; left:12px; padding:8px 14px;
      cursor:pointer; pointer-events:auto;
      font-family: inherit; font-size:11px; letter-spacing:0.18em;
      color:#f3ead8;
      display:flex; align-items:center; gap:8px;
      transition: background 0.15s ease, transform 0.1s ease;
      z-index: 13;
    `;
    el.innerHTML = `
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <line x1="1" y1="3" x2="11" y2="3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        <line x1="1" y1="6" x2="11" y2="6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        <line x1="1" y1="9" x2="11" y2="9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
      </svg>
      <span>MENU</span>
      <span style="opacity:0.5; font-size:10px; padding:2px 6px; border:1px solid rgba(255,255,255,0.18); border-radius:5px; margin-left:4px;">M</span>
    `;
    el.addEventListener('mouseenter', () => {
      el.style.background = 'rgba(30, 40, 32, 0.7)';
    });
    el.addEventListener('mouseleave', () => {
      el.style.background = '';
    });
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick?.();
    });
    document.body.appendChild(el);
    this.menuButton = el;
  }

  _buildChannel() {
    const el = document.createElement('div');
    el.className = 'channel-bar';
    el.innerHTML = `<div class="channel-fill" id="channel-fill"></div>`;
    document.body.appendChild(el);
    this.channelEl = el;
    this.channelFillEl = el.querySelector('#channel-fill');
  }

  _buildVignette() {
    const el = document.createElement('div');
    el.className = 'hud-vignette';
    document.body.appendChild(el);
  }

  _buildReticle() {
    const el = document.createElement('div');
    el.id = 'reticle';
    el.style.cssText = `
      position: fixed; top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      width: 18px; height: 18px;
      pointer-events: none; z-index: 4;
      transition: width 180ms ease, height 180ms ease, opacity 180ms ease;
    `;
    el.innerHTML = `
      <svg width="100%" height="100%" viewBox="0 0 18 18">
        <circle id="reticle-ring" cx="9" cy="9" r="6"
                fill="none" stroke="rgba(255,255,255,0.55)"
                stroke-width="1.2" />
        <circle id="reticle-dot" cx="9" cy="9" r="1.4"
                fill="rgba(255,255,255,0.7)" />
      </svg>
    `;
    document.body.appendChild(el);
    this.reticleEl = el;
    this.reticleRingEl = el.querySelector('#reticle-ring');
    this.reticleDotEl = el.querySelector('#reticle-dot');
  }

  setReticleHot(hot) {
    if (!this.reticleEl) return;
    if (hot) {
      this.reticleEl.style.width = '26px';
      this.reticleEl.style.height = '26px';
      this.reticleRingEl.setAttribute('stroke', '#ffd24a');
      this.reticleRingEl.setAttribute('stroke-width', '1.6');
      this.reticleDotEl.setAttribute('fill', '#ffd24a');
    } else {
      this.reticleEl.style.width = '18px';
      this.reticleEl.style.height = '18px';
      this.reticleRingEl.setAttribute('stroke', 'rgba(255,255,255,0.45)');
      this.reticleRingEl.setAttribute('stroke-width', '1.2');
      this.reticleDotEl.setAttribute('fill', 'rgba(255,255,255,0.6)');
    }
  }

  setReticleVisible(v) {
    if (this.reticleEl) this.reticleEl.style.opacity = v ? '0.9' : '0';
  }

  _buildEnding() {
    const el = document.createElement('div');
    el.id = 'ending';
    el.style.cssText = `
      position:fixed; inset:0; display:flex; align-items:center; justify-content:center;
      background:rgba(15, 18, 12, 0.55); pointer-events:none; z-index:12;
      transition: background 1600ms ease, opacity 1200ms ease;
      opacity:0; font-family: ui-rounded, -apple-system, sans-serif;
      color:#fff5d8; text-align:center;
    `;
    el.innerHTML = `
      <div style="max-width:540px; padding:36px; background:rgba(20,30,18,0.6); border:1px solid rgba(255,220,130,0.3); border-radius:18px; backdrop-filter:blur(14px); box-shadow:0 16px 60px rgba(0,0,0,0.5);">
        <div style="font-size:11px; letter-spacing:0.4em; opacity:0.7;">EPILOGUE</div>
        <h1 style="font-weight:300; font-size:32px; margin:14px 0 10px;">The Keeper's Return</h1>
        <p style="opacity:0.85; font-size:15px; line-height:1.7; margin:8px 0 22px;">You crossed the Greenwood, climbed the High Pines, and walked the Birchmoor.<br>You came back. The Heart Tree is awake.<br><em style="opacity:0.75;">Wander as long as you like.</em></p>
        <button id="ending-continue" style="pointer-events:auto; cursor:pointer; padding:10px 22px; border-radius:999px; border:1px solid rgba(255,220,130,0.5); background:rgba(255,220,130,0.12); color:#fff5d8; font-size:12px; letter-spacing:0.18em; font-family:inherit;">CONTINUE WANDERING</button>
      </div>
    `;
    document.body.appendChild(el);
    this.endingEl = el;
    el.querySelector('#ending-continue').addEventListener('click', () => {
      this.hideEnding();
      const overlay = document.getElementById('overlay');
      if (overlay) overlay.classList.remove('hidden');
    });
  }

  showEnding() {
    this.endingEl.style.opacity = '1';
    this.endingEl.style.pointerEvents = 'auto';
  }

  hideEnding() {
    this.endingEl.style.opacity = '0';
    this.endingEl.style.pointerEvents = 'none';
  }

  setFps(fps) {
    if (this.fpsEl) this.fpsEl.textContent = `${fps} fps`;
  }

  update(inventory) {
    if (this.invLogsEl) this.invLogsEl.textContent = inventory.logs;
    if (this.invSapEl) this.invSapEl.textContent = inventory.saplings;
  }

  setTimeOfDay(time) {
    if (!this.clockIconEl || !this.clockLabelEl) return;
    let label = 'Day';
    let color = '#ffd24a';
    if (time < 0.18 || time > 0.86) { label = 'Night'; color = '#9eb3ff'; }
    else if (time < 0.27) { label = 'Dawn'; color = '#ffb088'; }
    else if (time > 0.78) { label = 'Dusk'; color = '#ff8c5a'; }
    this.clockLabelEl.textContent = label;
    this.clockIconEl.style.background = color;
    this.clockIconEl.style.boxShadow = `0 0 8px ${color}`;
  }

  setQuest(q) {
    if (this.questTitleEl) this.questTitleEl.textContent = q.title;
    if (this.questObjEl) this.questObjEl.textContent = q.objective;
    if (this.questRelicsEl) {
      this.questRelicsEl.innerHTML = '';
      const relicColors = {
        mossstone: '#86d99a', sunfeather: '#ffcf6a',
        frostshard: '#9adcff', vinecrown: '#6dd47a'
      };
      const relicSlots = ['mossstone', 'sunfeather', 'frostshard', 'vinecrown'];
      for (const slot of relicSlots) {
        const d = document.createElement('div');
        d.className = 'relic' + (q.relics.includes(slot) ? ' filled' : '');
        if (q.relics.includes(slot)) {
          d.style.color = relicColors[slot];
          d.style.background = relicColors[slot] + '40';
          d.style.borderColor = relicColors[slot];
        }
        this.questRelicsEl.appendChild(d);
      }
    }
  }

  updateCompass(yaw, target, playerPos) {
    const stripWidth = 460;
    const yawDeg = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
    for (const tick of this._compassTicks) {
      let diff = ((tick.deg - yawDeg + 540) % 360) - 180;
      const px = stripWidth / 2 + (diff / 90) * (stripWidth / 4);
      tick.el.style.left = `${px}px`;
    }

    if (target) {
      if (!this._compassObj) {
        const o = document.createElement('div');
        o.className = 'compass-objective';
        o.innerHTML = `<div class="dot"></div><div class="lbl"></div>`;
        this.compassTrackEl.parentElement.appendChild(o);
        this._compassObj = o;
      }
      const dx = target.x - playerPos.x;
      const dz = target.z - playerPos.z;
      const targetAngleDeg = ((Math.atan2(dx, -dz) * 180 / Math.PI) % 360 + 360) % 360;
      let diff = ((targetAngleDeg - yawDeg + 540) % 360) - 180;
      const px = stripWidth / 2 + (diff / 90) * (stripWidth / 4);
      this._compassObj.style.left = `${px}px`;
      const dist = Math.hypot(dx, dz);
      this._compassObj.querySelector('.lbl').textContent = `${target.label}  ${Math.round(dist)}m`;
      this._compassObj.style.display = (px > 20 && px < stripWidth - 20) ? '' : 'none';
    } else if (this._compassObj) {
      this._compassObj.style.display = 'none';
    }
  }

  setBiome(biome) {
    if (!biome) return;
    if (biome.id === this._lastBiomeId) return;
    this._lastBiomeId = biome.id;
    this.biomeBannerEl.textContent = biome.name;
    this.biomeBannerEl.classList.add('visible');
    clearTimeout(this._biomeTimer);
    this._biomeTimer = setTimeout(() => {
      this.biomeBannerEl.classList.remove('visible');
    }, 2400);
  }

  setChannel(t) {
    if (!this.channelEl) return;
    this.channelFillEl.style.width = `${Math.min(100, t * 100)}%`;
    if (t > 0) this.channelEl.classList.add('visible');
    else this.channelEl.classList.remove('visible');
  }
}
