const KEY = 'forest-explorer-settings-v1';

const DEFAULTS = {
  mouseSensitivity: 1.0,
  fov: 60,
  dayLength: 480,
  bloomStrength: 0.35,
  showFps: true
};

export class Settings {
  constructor() {
    this.values = { ...DEFAULTS };
    this._listeners = [];
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        for (const k of Object.keys(DEFAULTS)) {
          if (data[k] !== undefined) this.values[k] = data[k];
        }
      }
    } catch {}
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.values)); }
    catch {}
  }

  set(key, value) {
    if (DEFAULTS[key] === undefined) return;
    this.values[key] = value;
    this.save();
    for (const l of this._listeners) l(key, value);
  }

  get(key) {
    return this.values[key];
  }

  onChange(cb) {
    this._listeners.push(cb);
  }
}
