import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createRenderer } from './Renderer.js';
import { Input } from './Input.js';
import { ThirdPersonCamera } from './Camera.js';
import { Player } from '../entities/Player.js';
import { WorldManager } from '../world/WorldManager.js';
import { loadCharacter } from '../entities/Character.js';
import { AnimationController } from '../animation/AnimationController.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { CollectibleSystem } from '../systems/CollectibleSystem.js';
import { TradingSystem } from '../systems/TradingSystem.js';
import { DayNightCycle } from '../systems/DayNightCycle.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { QuestManager } from '../systems/QuestManager.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { HUD } from '../ui/HUD.js';
import { ToastManager } from '../ui/Toast.js';
import { createComposer } from './Postprocess.js';
import { BiomeManager } from '../world/BiomeManager.js';
import { Settings } from '../systems/Settings.js';
import { MiniMap } from '../ui/MiniMap.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { NatureAssets } from '../world/NatureAssets.js';
import { VegetationPlacer } from '../world/VegetationPlacer.js';
import { VillageAssets } from '../world/VillageAssets.js';
import { VillagePlacer } from '../world/VillagePlacer.js';
import { WorldMap } from '../ui/WorldMap.js';

const FOG_COLOR = 0xb8c5b8;
const MAX_FRAME_DT = 0.25;

function pickSeed() {
  return (Math.random() * 0xffffff) | 0;
}

function pickGreenwoodSeed() {
  for (let i = 0; i < 200; i++) {
    const s = pickSeed();
    const tmp = new BiomeManager(s);
    if (tmp.biomeAt(0, 0).id === 'greenwood') return s;
  }
  return pickSeed();
}

export class Game {
  constructor(container) {
    this.container = container;

    this.renderer = createRenderer();
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(FOG_COLOR);
    this.scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0085);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);

    this._buildLights();
    this._buildEnvironment();

    this.toast = new ToastManager();
    this.hud = new HUD();

    this.settings = new Settings();
    this.saveSystem = new SaveSystem();
    this.dayNight = new DayNightCycle(this.scene, this.sun, this.ambient);
    this.particles = new ParticleSystem(this.scene);

    const seed = this._loadOrPickSeed();
    this.world = new WorldManager(this.scene, seed);
    this.seed = seed;

    this.miniMap = new MiniMap(this.world.biomes);
    this.worldMap = new WorldMap(this.world.biomes);
    this.worldMap.onClose = () => this._closeWorldMap();

    this._applySettings();
    this.settings.onChange(() => this._applySettings());

    this.quest = null;

    this.input = new Input(this.renderer.domElement);
    this.input.onLockChange = (locked) => {
      this.hud.setReticleVisible(locked);
      if (this.pauseMenu && this.pauseMenu.isOpen()) return;
      const overlay = document.getElementById('overlay');
      if (overlay) overlay.classList.toggle('hidden', locked);
    };
    this.hud.setReticleVisible(false);

    const post = createComposer(this.renderer, this.scene, this.camera);
    this.composer = post.composer;
    this.bloom = post.bloom;

    this.pauseMenu = new PauseMenu({
      settings: this.settings,
      onResume: () => this._resume(),
      onNewWorld: () => {
        this.saveSystem.clear();
        location.reload();
      },
      getQuestSnapshot: () => this._questSnapshot(),
      dev: {
        setTime: (t) => this.dayNight.setTime(t),
        getTime: () => this.dayNight.time,
        teleportToOrigin: () => this._teleport(0, 0),
        teleportToBiome: (id) => {
          if (!this.player) return;
          const loc = this.world.biomes.findBiomeLocation(id, this.player.position.x, this.player.position.z, 50, 350);
          if (loc) this._teleport(loc.x, loc.z);
          else this.toast.show('Could not find that biome nearby.', { duration: 3000, kind: 'hint' });
        }
      }
    });

    this.hud.buildMenuButton(() => this._openPause());
    this.hud.setBagToggleHandler(() => this._toggleBag());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        if (this.pauseMenu.isOpen()) this._resume();
        else if (this.worldMap.isOpen()) this._closeWorldMap();
        else if (this.hud.isBagOpen()) this._toggleBag();
        else this._openPause();
      } else if (e.code === 'KeyR' && !e.repeat && this._loaded) {
        if (this.worldMap.isOpen()) this._closeWorldMap();
        else if (this.hud.isBagOpen()) this._toggleBag();
        else if (!this.pauseMenu.isOpen()) this._openWorldMap();
      } else if (e.code === 'KeyB' && !e.repeat && this._loaded) {
        if (this.pauseMenu.isOpen() || this.worldMap.isOpen()) return;
        this._toggleBag();
      } else if (e.code === 'KeyE' && !e.repeat && this._loaded) {
        if (this.pauseMenu.isOpen() || this.worldMap.isOpen() || this.hud.isBagOpen()) return;
        if (this.trading.isOpen()) this.trading.toggle();
        else if (this.trading.isInRange()) this.trading.toggle();
      } else if (e.code === 'KeyH' && !e.repeat && this._loaded) {
        if (this.pauseMenu.isOpen() || this.worldMap.isOpen()) return;
        this.trading.tryTeleportHome();
      } else if (e.code === 'Escape') {
        if (this.pauseMenu.isOpen()) this._resume();
        else if (this.worldMap.isOpen()) this._closeWorldMap();
        else if (this.hud.isBagOpen()) this._toggleBag();
        else if (this.trading.isOpen()) this.trading.toggle();
      }
    });

    window.addEventListener('resize', () => this._onResize());

    this._lastTime = 0;
    this._frameCount = 0;
    this._fpsTimer = 0;
    this._loaded = false;
    this._elapsed = 0;
  }

  _loadOrPickSeed() {
    try {
      const raw = localStorage.getItem('forest-explorer-save-v1');
      if (raw) {
        const data = JSON.parse(raw);
        if (data && data.seed !== undefined) return data.seed;
      }
    } catch {}
    return pickGreenwoodSeed();
  }

  _buildLights() {
    const ambient = new THREE.AmbientLight(0xc9d6cc, 0.35);
    this.scene.add(ambient);
    this.ambient = ambient;

    const sun = new THREE.DirectionalLight(0xfff4d6, 1.8);
    sun.position.set(40, 60, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const d = 70;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.00025;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
  }

  _buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new RoomEnvironment();
    const envTex = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environment = envTex;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = 0.25;
    }
    pmrem.dispose();
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
  }

  _applySettings() {
    const s = this.settings;
    if (this.camera) {
      this.camera.fov = s.get('fov');
      this.camera.updateProjectionMatrix();
    }
    if (this.thirdPerson) {
      this.thirdPerson.sensitivity = 0.0025 * s.get('mouseSensitivity');
    }
    if (this.dayNight) this.dayNight.dayLength = s.get('dayLength');
    if (this.bloom) this.bloom.strength = s.get('bloomStrength');
  }

  _openPause() {
    if (this.pauseMenu.isOpen()) return;
    if (document.exitPointerLock) document.exitPointerLock();
    this._paused = true;
    this.pauseMenu.open();
  }

  _openWorldMap() {
    if (this.worldMap.isOpen()) return;
    if (document.exitPointerLock) document.exitPointerLock();
    this._paused = true;
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.add('hidden');
    const target = this.quest ? this.quest.getCompassTarget() : null;
    const biome = this.world.biomes.biomeAt(this.player.position.x, this.player.position.z);
    const pois = [];
    const merchant = this.villagePlacer && this.villagePlacer.getMerchantPosition && this.villagePlacer.getMerchantPosition();
    if (merchant) pois.push({ x: merchant.x, z: merchant.z, color: '#ffd28a', label: 'Merchant', size: 5 });
    if (this.villagePlacer && this.villagePlacer._layout) {
      for (const v of this.villagePlacer._layout.villages) {
        if (v.size === 'small') pois.push({ x: v.center.x, z: v.center.z, color: '#c8d8a8', label: 'Crossroads', size: 4 });
      }
    }
    this.worldMap.open({
      playerPos: this.player.position,
      playerYaw: this.thirdPerson.getYaw(),
      currentBiome: biome,
      quest: this.quest && this.quest._currentQuest ? this.quest._currentQuest() : null,
      target,
      pois
    });
  }

  _toggleBag() {
    if (!this._loaded) return;
    const opening = !this.hud.isBagOpen();
    if (opening) {
      if (document.exitPointerLock) document.exitPointerLock();
      this._paused = true;
      const overlay = document.getElementById('overlay');
      if (overlay) overlay.classList.add('hidden');
      this.hud.setBagOpen(true);
    } else {
      this.hud.setBagOpen(false);
      this._paused = false;
      this.input.requestPointerLock();
      setTimeout(() => {
        if (!document.pointerLockElement) {
          const o = document.getElementById('overlay');
          if (o) {
            this._setOverlayMessage('Paused', 'Click to resume');
            o.classList.remove('hidden');
          }
        }
      }, 250);
    }
  }

  _closeWorldMap() {
    const wasOpen = this.worldMap.isOpen();
    this.worldMap.hide();
    if (!wasOpen && !this._paused) return;
    this._paused = false;
    if (!this._loaded) return;
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.add('hidden');
    this.input.requestPointerLock();
    setTimeout(() => {
      if (!document.pointerLockElement) {
        const o = document.getElementById('overlay');
        if (o) {
          this._setOverlayMessage('Paused', 'Click to resume');
          o.classList.remove('hidden');
        }
      }
    }, 250);
  }

  _resume() {
    if (!this.pauseMenu.isOpen() && !this._paused) return;
    this._paused = false;
    this.pauseMenu.hide();
    if (!this._loaded) return;
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.add('hidden');
    this.input.requestPointerLock();
    setTimeout(() => {
      if (!document.pointerLockElement) {
        const o = document.getElementById('overlay');
        if (o) {
          this._setOverlayMessage('Paused', 'Click to resume');
          o.classList.remove('hidden');
        }
      }
    }, 250);
  }

  _teleport(x, z) {
    if (!this.player) return;
    this.player.position.x = x;
    this.player.position.z = z;
    this.world.update(this.player.position);
    const gy = this.world.getHeightAt(x, z);
    this.player.groundY = gy;
    this.player.position.y = gy + this.player.heightOffset;
  }

  _questSnapshot() {
    if (!this.quest) return null;
    const allQuests = [
      { id: 'awakening', title: 'The Awakening', objective: 'Begin your journey through the wood.' },
      { id: 'mossstone', title: 'The Mossstone', objective: 'Find the Mossstone in the Greenwood.' },
      { id: 'sunfeather', title: 'The Sunfeather', objective: 'Cross into the Sun Wastes and find the Sunfeather.' },
      { id: 'frostshard', title: 'The Frostshard', objective: 'Climb the Frostpeaks and recover the Frostshard.' },
      { id: 'vinecrown', title: 'The Vinecrown', objective: 'Push into the Verdant Reach and find the Vinecrown.' },
      { id: 'hearttree', title: 'The Heart Tree', objective: 'Return to the Greenwood and plant the relics.' }
    ];
    const idx = this.quest.questIndex;
    const completed = this.quest.completed;
    const quests = allQuests.map((q, i) => ({
      ...q,
      active: !completed && i === idx,
      completed: completed || i < idx
    }));
    return { quests };
  }

  async _loadAndInitPlayer() {
    this._setOverlayMessage('Loading character…', 'Please wait');

    const { mesh, mixer, clips } = await loadCharacter();
    const animController = new AnimationController(mixer, clips);
    if (animController.has('idle')) animController.play('idle', 0);

    this._setOverlayMessage('Growing the world…', 'Loading nature assets');
    const nature = new NatureAssets();
    await nature.loadAll((done, total) => {
      this._setOverlayMessage('Growing the world…', `Loading nature ${done} / ${total}`);
    });

    this._setOverlayMessage('Building the village…', 'Loading buildings');
    const village = new VillageAssets();
    await village.loadAll((done, total) => {
      this._setOverlayMessage('Building the village…', `Loading buildings ${done} / ${total}`);
    });

    this.villagePlacer = new VillagePlacer(this.seed, this.world, village);
    const exclusions = this.villagePlacer.getExclusionZones();
    this.world.setVegetation(new VegetationPlacer(this.seed, nature, exclusions));
    this.villagePlacer.buildAll(this.scene);
    this.world.addStaticColliders(this.villagePlacer.colliders);

    this.player = new Player(mesh, animController);

    this.collectibles = new CollectibleSystem(
      this.scene, this.world, this.player, this.hud, this.toast
    );

    this.world.update(this.player.position);
    this.player.groundY = this.world.getHeightAt(this.player.position.x, this.player.position.z);
    this.player.position.y = this.player.groundY + this.player.heightOffset;
    this.scene.add(this.player.mesh);

    this.thirdPerson = new ThirdPersonCamera(this.camera, this.player.mesh);
    this._applySettings();

    this.interactions = new InteractionSystem(
      this.scene, this.world, this.player, animController, this.hud, this.particles, null, this.collectibles
    );
    this.input.onLeftClick(() => this.interactions.triggerChop());
    this.input.onRightClick(() => this.interactions.triggerPlant());
    this.input.onJumpPress(() => this.player.tryJump());

    this.trading = new TradingSystem(this.scene, this.world, this.player, this.hud, this.toast, this.collectibles);
    this.trading.onOpenChange = (open) => {
      this._paused = open;
      if (open) {
        if (document.exitPointerLock) document.exitPointerLock();
      } else {
        this.input.requestPointerLock();
      }
    };
    const merchantPos = this.villagePlacer.getMerchantPosition();
    if (merchantPos) this.trading.setPostPosition(merchantPos.x, merchantPos.y, merchantPos.z);

    this.quest = new QuestManager(this.scene, this.world, this.player, this.toast, this.hud);
    this.quest.setCollectibles(this.collectibles);
    this.quest.onPauseChange = (paused) => { this._paused = paused; };
    this.quest.onComplete(() => {
      setTimeout(() => {
        if (document.exitPointerLock) document.exitPointerLock();
        const overlay = document.getElementById('overlay');
        if (overlay) overlay.classList.add('hidden');
        this.hud.showEnding();
      }, 1200);
    });

    this._registerSaveSources();
    const restored = this.saveSystem.load();
    if (restored) {
      this.world.update(this.player.position);
      this.player.groundY = this.world.getHeightAt(this.player.position.x, this.player.position.z);
      this.player.position.y = this.player.groundY + this.player.heightOffset;
      this.interactions.applyFelledFromSave();
      this.toast.show('Welcome back, Keeper.', { duration: 3500, kind: 'narrative' });
    } else {
      this.quest.begin();
    }

    this.saveSystem.attachUnloadHandler();

    const overlay = document.getElementById('overlay');
    if (overlay) {
      this._setOverlayMessage('Forest Explorer', restored ? 'Click to continue' : 'Click to begin');
      overlay.addEventListener('click', () => this.input.requestPointerLock());
    }

    this._loaded = true;
  }

  _registerSaveSources() {
    this.saveSystem.registerSource('seed',
      () => this.seed,
      (v) => { this.seed = v; }
    );
    this.saveSystem.registerSource('time',
      () => ({ t: this.dayNight.time }),
      (v) => { if (v && typeof v.t === 'number') this.dayNight.setTime(v.t); }
    );
    this.saveSystem.registerSource('player',
      () => ({
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        facing: this.player.facing
      }),
      (v) => {
        if (!v) return;
        this.player.position.set(v.x, v.y, v.z);
        this.player.facing = v.facing ?? 0;
        this.player.root.rotation.y = this.player.facing;
      }
    );
    this.saveSystem.registerSource('interactions',
      () => this.interactions.serialize(),
      (v) => this.interactions.restore(v)
    );
    this.saveSystem.registerSource('collectibles',
      () => this.collectibles ? this.collectibles.serialize() : null,
      (v) => { if (this.collectibles) this.collectibles.restore(v); }
    );
    this.saveSystem.registerSource('trading',
      () => this.trading ? this.trading.serialize() : null,
      (v) => { if (this.trading) this.trading.restore(v); }
    );
    this.saveSystem.registerSource('quest',
      () => this.quest ? this.quest.serialize() : null,
      (v) => { if (this.quest) this.quest.restore(v); }
    );
  }

  _setOverlayMessage(title, subtitle) {
    const overlay = document.getElementById('overlay');
    if (!overlay) return;
    const panel = overlay.querySelector('.panel');
    if (!panel) return;
    panel.innerHTML = `
      <div class="tagline">A quiet woodland</div>
      <h1>${title}</h1>
      <p style="margin: 4px 0 18px;">${subtitle}</p>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px 18px; max-width:340px; margin:0 auto 22px; opacity:0.7; font-size:12px; letter-spacing:0.02em;">
        <div style="text-align:right; font-family:ui-monospace,monospace;">WASD</div><div style="text-align:left;">walk</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">SHIFT</div><div style="text-align:left;">run</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">SPACE</div><div style="text-align:left;">jump</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">MOUSE</div><div style="text-align:left;">look</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">LMB</div><div style="text-align:left;">chop</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">RMB</div><div style="text-align:left;">plant</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">B</div><div style="text-align:left;">bag</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">E</div><div style="text-align:left;">trade / interact</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">R</div><div style="text-align:left;">world map</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">M</div><div style="text-align:left;">pause / menu</div>
        <div style="text-align:right; font-family:ui-monospace,monospace;">ESC</div><div style="text-align:left;">release cursor</div>
      </div>
      <div style="display:flex; gap:10px; justify-content:center;">
        <button id="btn-newworld" style="cursor:pointer; padding:9px 18px; border-radius:999px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.06); color:#f3ead8; font-size:11px; letter-spacing:0.18em; font-family:inherit;">NEW WORLD</button>
      </div>
    `;
    const btn = panel.querySelector('#btn-newworld');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Start a new world? Current progress will be erased.')) {
          this.saveSystem.clear();
          location.reload();
        }
      });
    }
  }

  start() {
    this._loadAndInitPlayer().catch((err) => {
      console.error('Character load failed:', err);
      this._setOverlayMessage('Load failed', 'Check console — assets missing or invalid.');
    });

    this._lastTime = performance.now();
    const loop = (now) => {
      const elapsed = Math.min((now - this._lastTime) / 1000, MAX_FRAME_DT);
      this._lastTime = now;

      if (this._loaded) {
        const paused = this._paused === true;
        const dt = paused ? 0 : elapsed;
        this._elapsed += dt;
        if (!paused) {
          const mouse = this.input.consumeMouseDelta();
          this.thirdPerson.applyMouse(mouse.x, mouse.y);
          this._step(dt);
        }
        this.thirdPerson.update(dt);
        if (!paused) {
          this.world.updateWind(this._elapsed);
          this.dayNight.advance(dt);
          this.dayNight.update(this.player.position);
          this.particles.update(dt);
          this.collectibles.update(dt);
          this.interactions.update(dt, this.thirdPerson.getYaw());
          this.trading.update(dt, this._elapsed);
          if (this.trading.lantern) {
            const nightT = this.dayNight._nightOpacity ? this.dayNight._nightOpacity() : 0;
            this.trading.setLanternIntensity(nightT * 1.6);
          }
          if (this.quest) this.quest.update(dt, this._elapsed);
        }
        this.hud.setTimeOfDay(this.dayNight.time, this.dayNight.isNight());
        const target = this.quest ? this.quest.getCompassTarget() : null;
        this.hud.updateCompass(this.thirdPerson.getYaw(), target, this.player.position);
        const biome = this.world.biomes.biomeAt(this.player.position.x, this.player.position.z);
        this.hud.setBiome(biome);
        const miniPois = [];
        if (this.villagePlacer && this.villagePlacer._layout) {
          for (const v of this.villagePlacer._layout.villages) {
            miniPois.push({ x: v.center.x, z: v.center.z, color: v.size === 'large' ? '#ffd28a' : '#c8d8a8' });
          }
        }
        this.miniMap.update(dt + 0.0001, this.player.position, this.thirdPerson.getYaw(), target, miniPois);
        if (!paused) this.saveSystem.tick(dt);
      }

      if (this.composer) this.composer.render();
      else this.renderer.render(this.scene, this.camera);

      this._frameCount++;
      this._fpsTimer += elapsed;
      if (this._fpsTimer >= 0.5) {
        const fps = Math.round(this._frameCount / this._fpsTimer);
        this.hud.setFps(fps);
        this._frameCount = 0;
        this._fpsTimer = 0;
      }

      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  _step(dt) {
    const moveInput = this.input.getMoveVector();
    const running = this.input.isRunning();
    const yaw = this.thirdPerson.getYaw();
    this.player.update(dt, moveInput, running, yaw, this.world);
    this.world.update(this.player.position);
  }
}
