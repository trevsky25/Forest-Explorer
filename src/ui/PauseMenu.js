const SETTINGS_FIELDS = [
  { key: 'mouseSensitivity', label: 'Mouse sensitivity', min: 0.3, max: 2.5, step: 0.05, format: (v) => `${v.toFixed(2)}x` },
  { key: 'fov', label: 'Field of view', min: 50, max: 90, step: 1, format: (v) => `${Math.round(v)}°` },
  { key: 'dayLength', label: 'Day length', min: 180, max: 1200, step: 20, format: (v) => `${Math.round(v / 60)} min` },
  { key: 'bloomStrength', label: 'Bloom', min: 0, max: 1.0, step: 0.05, format: (v) => v.toFixed(2) }
];

export class PauseMenu {
  constructor({ settings, onResume, onNewWorld, getQuestSnapshot, dev }) {
    this.settings = settings;
    this.onResume = onResume;
    this.onNewWorld = onNewWorld;
    this.getQuestSnapshot = getQuestSnapshot;
    this.dev = dev || {};

    this._build();
    this._activeTab = 'settings';
    this._renderTab();
  }

  _build() {
    const root = document.createElement('div');
    root.id = 'pause-menu';
    root.style.cssText = `
      position: fixed; inset: 0;
      display: none; align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, rgba(15,18,12,0.55) 0%, rgba(8,12,9,0.88) 100%);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      z-index: 11; font-family: ui-rounded, -apple-system, sans-serif;
      color: #f3ead8;
    `;
    root.innerHTML = `
      <div style="width:560px; max-width:92vw; max-height:88vh; overflow:hidden;
                   background: rgba(22, 30, 24, 0.7); border:1px solid rgba(255,255,255,0.08);
                   border-radius: 22px; box-shadow: 0 24px 80px rgba(0,0,0,0.5);
                   display:flex; flex-direction:column;">
        <div style="padding: 22px 28px 14px; display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 1px solid rgba(255,255,255,0.06);">
          <div>
            <div style="font-size:10px; letter-spacing:0.4em; opacity:0.6;">PAUSED</div>
            <div style="font-size:24px; font-weight:300; margin-top:4px;">Forest Explorer</div>
          </div>
          <button id="pm-close" style="cursor:pointer; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">RESUME</button>
        </div>
        <div id="pm-tabs" style="display:flex; gap:4px; padding: 8px 14px 0; border-bottom: 1px solid rgba(255,255,255,0.06);"></div>
        <div id="pm-body" style="flex:1; overflow-y:auto; padding:24px 28px;"></div>
        <div style="padding: 14px 28px; border-top: 1px solid rgba(255,255,255,0.06); display:flex; justify-content:flex-end;">
          <button id="pm-newworld" style="cursor:pointer; padding:8px 14px; border-radius:999px; border:1px solid rgba(255,180,120,0.3); background:rgba(255,180,120,0.06); color:#ffd6b3; font-size:11px; letter-spacing:0.18em; font-family:inherit;">NEW WORLD</button>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    this.root = root;

    const tabsEl = root.querySelector('#pm-tabs');
    const tabs = [
      { id: 'settings', label: 'Settings' },
      { id: 'journal', label: 'Journal' },
      { id: 'controls', label: 'Controls' },
      { id: 'dev', label: 'Developer' }
    ];
    this._tabEls = {};
    for (const t of tabs) {
      const btn = document.createElement('button');
      btn.textContent = t.label;
      btn.dataset.tab = t.id;
      btn.style.cssText = `
        cursor:pointer; padding: 9px 16px; background: transparent; border: 0;
        border-bottom: 2px solid transparent; color: rgba(243,234,216,0.65);
        font-family: inherit; font-size: 12px; letter-spacing: 0.16em;
        text-transform: uppercase;
      `;
      btn.addEventListener('click', () => this._setTab(t.id));
      tabsEl.appendChild(btn);
      this._tabEls[t.id] = btn;
    }

    this.bodyEl = root.querySelector('#pm-body');
    root.querySelector('#pm-close').addEventListener('click', () => this.close());
    root.querySelector('#pm-newworld').addEventListener('click', () => {
      if (confirm('Start a new world? Current progress will be erased.')) {
        this.onNewWorld?.();
      }
    });
  }

  _setTab(id) {
    this._activeTab = id;
    for (const [k, el] of Object.entries(this._tabEls)) {
      const active = k === id;
      el.style.borderBottomColor = active ? '#ffd24a' : 'transparent';
      el.style.color = active ? '#fff5d8' : 'rgba(243,234,216,0.6)';
    }
    this._renderTab();
  }

  _renderTab() {
    if (!this.bodyEl) return;
    if (this._activeTab === 'settings') this._renderSettings();
    else if (this._activeTab === 'journal') this._renderJournal();
    else if (this._activeTab === 'dev') this._renderDev();
    else this._renderControls();
  }

  _renderSettings() {
    this.bodyEl.innerHTML = '';
    for (const f of SETTINGS_FIELDS) {
      const row = document.createElement('div');
      row.style.cssText = `padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.05);`;

      const top = document.createElement('div');
      top.style.cssText = `display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;`;
      const label = document.createElement('div');
      label.textContent = f.label;
      label.style.cssText = `font-size:13px;`;
      const val = document.createElement('div');
      val.style.cssText = `font-family:ui-monospace,monospace; font-size:12px; color:#ffd6a8;`;
      val.textContent = f.format(this.settings.get(f.key));
      top.appendChild(label);
      top.appendChild(val);
      row.appendChild(top);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = String(f.min);
      slider.max = String(f.max);
      slider.step = String(f.step);
      slider.value = String(this.settings.get(f.key));
      slider.style.cssText = `width:100%; accent-color:#ffd24a;`;
      slider.addEventListener('input', () => {
        const v = parseFloat(slider.value);
        this.settings.set(f.key, v);
        val.textContent = f.format(v);
      });
      row.appendChild(slider);

      this.bodyEl.appendChild(row);
    }
  }

  _renderJournal() {
    const snap = this.getQuestSnapshot ? this.getQuestSnapshot() : null;
    this.bodyEl.innerHTML = '';
    if (!snap) {
      this.bodyEl.innerHTML = `<div style="opacity:0.7; font-size:13px;">Your journey is just beginning.</div>`;
      return;
    }
    const heading = document.createElement('div');
    heading.style.cssText = `font-size:11px; letter-spacing:0.3em; opacity:0.6; margin-bottom:14px;`;
    heading.textContent = 'EIRA · KEEPER OF THE WOOD';
    this.bodyEl.appendChild(heading);

    const intro = document.createElement('div');
    intro.style.cssText = `font-size:13px; line-height:1.6; opacity:0.85; margin-bottom:18px; padding-left:14px; border-left: 2px solid rgba(255,210,80,0.4);`;
    intro.textContent = 'The Heart Tree sleeps. Three relics, lost to the lands beyond, must be returned.';
    this.bodyEl.appendChild(intro);

    const list = document.createElement('div');
    list.style.cssText = `display:flex; flex-direction:column; gap:10px;`;
    for (const q of snap.quests) {
      const row = document.createElement('div');
      const status = q.completed ? '✓' : (q.active ? '◆' : '·');
      const statusColor = q.completed ? '#b9d27a' : (q.active ? '#ffd24a' : 'rgba(255,255,255,0.25)');
      const opacity = q.completed ? '0.7' : (q.active ? '1' : '0.4');
      row.style.cssText = `display:flex; align-items:flex-start; gap:12px; padding:8px 0; opacity:${opacity};`;
      row.innerHTML = `
        <div style="width:18px; text-align:center; color:${statusColor}; font-family:ui-monospace,monospace; font-size:14px;">${status}</div>
        <div>
          <div style="font-size:13px;">${q.title}</div>
          <div style="font-size:12px; opacity:0.7; margin-top:3px;">${q.objective}</div>
        </div>
      `;
      list.appendChild(row);
    }
    this.bodyEl.appendChild(list);
  }

  _renderDev() {
    this.bodyEl.innerHTML = '';
    const note = document.createElement('div');
    note.style.cssText = `font-size:11px; letter-spacing:0.3em; opacity:0.55; margin-bottom:14px;`;
    note.textContent = 'TESTING TOOLS';
    this.bodyEl.appendChild(note);

    const section = document.createElement('div');
    section.style.cssText = `display:flex; flex-direction:column; gap:14px;`;

    const timeLabel = document.createElement('div');
    timeLabel.style.cssText = `font-size:13px; opacity:0.85;`;
    timeLabel.textContent = 'Time of Day';
    section.appendChild(timeLabel);

    const timeRow = document.createElement('div');
    timeRow.style.cssText = `display:flex; flex-wrap:wrap; gap:8px;`;
    const timeButtons = [
      { label: 'Dawn',  t: 0.24, color: '#ffb088' },
      { label: 'Noon',  t: 0.50, color: '#ffd24a' },
      { label: 'Dusk',  t: 0.78, color: '#ff8c5a' },
      { label: 'Night', t: 0.95, color: '#9eb3ff' }
    ];
    for (const tb of timeButtons) {
      const btn = document.createElement('button');
      btn.style.cssText = `
        cursor:pointer; padding:8px 14px; border-radius:999px;
        border:1px solid ${tb.color}55; background:${tb.color}18;
        color:#f3ead8; font-size:11px; letter-spacing:0.16em;
        font-family:inherit; display:flex; align-items:center; gap:6px;
      `;
      btn.innerHTML = `<span style="width:8px; height:8px; border-radius:999px; background:${tb.color}; box-shadow:0 0 6px ${tb.color};"></span><span>${tb.label.toUpperCase()}</span>`;
      btn.addEventListener('click', () => {
        this.dev.setTime?.(tb.t);
        this._renderDev();
      });
      timeRow.appendChild(btn);
    }
    section.appendChild(timeRow);

    const slider = document.createElement('div');
    slider.style.cssText = `padding-top:10px; border-top:1px solid rgba(255,255,255,0.05);`;
    const cur = this.dev.getTime ? this.dev.getTime() : 0.5;
    slider.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <div style="font-size:13px;">Manual time</div>
        <div style="font-family:ui-monospace,monospace; font-size:12px; color:#ffd6a8;">${this._formatTime(cur)}</div>
      </div>
      <input type="range" min="0" max="1" step="0.005" value="${cur}" style="width:100%; accent-color:#ffd24a;" />
    `;
    const sliderInput = slider.querySelector('input');
    sliderInput.addEventListener('input', () => {
      const v = parseFloat(sliderInput.value);
      this.dev.setTime?.(v);
      slider.querySelector('div > div:last-child').textContent = this._formatTime(v);
    });
    section.appendChild(slider);

    const teleportLabel = document.createElement('div');
    teleportLabel.style.cssText = `font-size:13px; opacity:0.85; margin-top:8px;`;
    teleportLabel.textContent = 'Teleport';
    section.appendChild(teleportLabel);

    const teleportRow = document.createElement('div');
    teleportRow.style.cssText = `display:flex; flex-wrap:wrap; gap:8px;`;
    const teleportTargets = [
      { label: 'Origin', biome: null },
      { label: 'Greenwood', biome: 'greenwood' },
      { label: 'Sun Wastes', biome: 'desert' },
      { label: 'Frostpeaks', biome: 'snow' },
      { label: 'Verdant Reach', biome: 'rainforest' },
      { label: 'Birchmoor', biome: 'birchmoor' },
      { label: 'Meadow', biome: 'meadow' },
      { label: 'High Pines', biome: 'pineHighlands' }
    ];
    for (const t of teleportTargets) {
      const btn = document.createElement('button');
      btn.style.cssText = `
        cursor:pointer; padding:7px 12px; border-radius:999px;
        border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06);
        color:#f3ead8; font-size:11px; letter-spacing:0.12em; font-family:inherit;
      `;
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        if (t.biome) this.dev.teleportToBiome?.(t.biome);
        else this.dev.teleportToOrigin?.();
      });
      teleportRow.appendChild(btn);
    }
    section.appendChild(teleportRow);

    this.bodyEl.appendChild(section);
  }

  _formatTime(t) {
    const h = Math.floor(t * 24);
    const m = Math.floor((t * 24 - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  _renderControls() {
    this.bodyEl.innerHTML = `
      <div style="display:grid; grid-template-columns: auto 1fr; gap:8px 22px; font-size:13px; line-height:1.6;">
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">WASD</div><div>Walk</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Shift</div><div>Run</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Space</div><div>Jump</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Mouse</div><div>Look around</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Left click</div><div>Chop the tree you're facing</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Right click</div><div>Plant a sapling</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">B</div><div>Open your bag</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">E</div><div>Trade with merchant (when nearby)</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">H</div><div>Return home (after Cabin Key)</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">R</div><div>Open the world map</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">M</div><div>Open this menu</div>
        <div style="font-family:ui-monospace,monospace; opacity:0.65;">Esc</div><div>Release the cursor</div>
      </div>
      <div style="margin-top:24px; font-size:12px; opacity:0.7; line-height:1.6;">
        Walk to glowing shrines and stand in their circle to gather the relic.
        Chop trees for logs and saplings, plant saplings to grow the forest as you wish.
      </div>
    `;
  }

  open() {
    this.root.style.display = 'flex';
    if (this._activeTab === 'journal') this._renderJournal();
  }

  hide() {
    this.root.style.display = 'none';
  }

  close() {
    this.hide();
    this.onResume?.();
  }

  isOpen() {
    return this.root.style.display === 'flex';
  }
}
