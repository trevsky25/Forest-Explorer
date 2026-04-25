const KEY = 'forest-explorer-save-v1';
const VERSION = 1;
const AUTOSAVE_SECONDS = 30;

export class SaveSystem {
  constructor() {
    this._timer = 0;
    this._sources = [];
  }

  registerSource(name, getter, restorer) {
    this._sources.push({ name, getter, restorer });
  }

  hasSave() {
    try {
      return !!localStorage.getItem(KEY);
    } catch {
      return false;
    }
  }

  clear() {
    try { localStorage.removeItem(KEY); } catch {}
  }

  save() {
    const data = { version: VERSION, savedAt: Date.now() };
    for (const s of this._sources) {
      try { data[s.name] = s.getter(); }
      catch (e) { console.warn(`Save: ${s.name} failed`, e); }
    }
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { console.warn('Save: localStorage write failed', e); }
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (data.version !== VERSION) return false;
      for (const s of this._sources) {
        if (data[s.name] !== undefined) {
          try { s.restorer(data[s.name]); }
          catch (e) { console.warn(`Restore: ${s.name} failed`, e); }
        }
      }
      return true;
    } catch (e) {
      console.warn('Load failed', e);
      return false;
    }
  }

  tick(dt) {
    this._timer += dt;
    if (this._timer >= AUTOSAVE_SECONDS) {
      this._timer = 0;
      this.save();
    }
  }

  attachUnloadHandler() {
    window.addEventListener('beforeunload', () => this.save());
  }
}
