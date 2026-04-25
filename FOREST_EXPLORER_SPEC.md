# Forest Explorer - Three.js Game Spec

## Project Overview

A third-person open-world exploration game built in Three.js. The player controls a realistic woodsman wandering an infinite procedurally generated forest. The core loop is simple: walk around, chop trees, plant saplings, explore. The vibe is naturalistic (Firewatch / Valheim aesthetic) with a day/night cycle, atmospheric fog, ambient sound, and instanced vegetation. Worlds save between sessions with a "New World" option to regenerate.

## Locked Decisions

| Decision | Choice |
|---|---|
| Camera | Third-person, orbit-style behind character |
| MVP scope | Trees, shrubs, grass, terrain, day/night |
| Persistence | localStorage with "New World" reset |
| Character | Rigged human with Mixamo animations |
| Tree types at launch | Oak, Pine, Birch (extensible) |
| Visual direction | Naturalistic, lean stylized for perf |

## Tech Stack

- **Three.js** r160+ (latest stable)
- **Vite** for dev server and bundling
- **Vanilla JavaScript** with ES modules (no React or framework)
- **simplex-noise** for terrain and density noise
- **cannon-es** for lightweight physics (character collision, optional tree felling)
- **howler.js** for audio playback and spatial sound
- **localStorage** for save system (upgrade to IndexedDB if save grows past 5MB)

Asset sources to use:
- **Mixamo** for character + animations (free, FBX/GLB)
- **Sketchfab** for tree and shrub models (CC-licensed only)
- **Polyhaven** for textures and HDRIs (CC0)
- **Freesound** for ambient audio (CC-licensed)

## File Structure

```
forest-explorer/
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── models/
│   │   ├── character.glb
│   │   ├── trees/
│   │   │   ├── oak.glb
│   │   │   ├── pine.glb
│   │   │   └── birch.glb
│   │   ├── shrubs/
│   │   └── tools/
│   │       └── axe.glb
│   ├── animations/
│   │   ├── idle.fbx
│   │   ├── walk.fbx
│   │   ├── run.fbx
│   │   ├── jump.fbx
│   │   └── chop.fbx
│   ├── textures/
│   │   ├── terrain/ (grass, dirt, rock with diffuse + normal)
│   │   ├── bark.jpg
│   │   └── leaves.png
│   ├── hdri/
│   │   └── forest_sky.hdr
│   └── audio/
│       ├── ambient/
│       ├── footsteps/
│       └── effects/
└── src/
    ├── main.js                    // entry point
    ├── core/
    │   ├── Game.js                // top-level game loop
    │   ├── Renderer.js            // Three.js renderer setup
    │   ├── Camera.js              // third-person camera controller
    │   └── Input.js               // keyboard + mouse + pointer lock
    ├── world/
    │   ├── WorldManager.js        // chunk loading/unloading
    │   ├── Chunk.js               // single 32x32 chunk
    │   ├── TerrainGenerator.js    // heightmap from simplex noise
    │   ├── BiomeGenerator.js      // placeholder for now
    │   └── VegetationPlacer.js    // tree/shrub density noise
    ├── entities/
    │   ├── Player.js              // state, movement, equipped tool
    │   ├── Tree.js                // chop state, fall animation
    │   ├── Shrub.js
    │   └── Sapling.js             // growth over time
    ├── systems/
    │   ├── DayNightCycle.js
    │   ├── AudioManager.js
    │   ├── SaveSystem.js
    │   ├── InventoryManager.js
    │   └── ParticleSystem.js
    ├── animation/
    │   └── AnimationController.js // state machine for character
    ├── shaders/
    │   ├── grass.vert.glsl        // wind animation
    │   ├── grass.frag.glsl
    │   └── sky.glsl               // gradient sky
    └── ui/
        ├── HUD.js                 // tool indicator, log count, time
        └── Menu.js                // main menu, "New World"
```

## Implementation Phases

Build phase by phase. Each produces a runnable, testable state. Do not move to phase N+1 until N feels solid.

### Phase 1: Foundation
**Goal:** I can walk around an empty world.

1. Initialize Vite project, install Three.js
2. Renderer setup: ACES tone mapping, sRGB output, PCFSoftShadowMap, antialiasing
3. Flat green PlaneGeometry (100x100) as placeholder ground
4. Directional sun light with shadow camera + low ambient light
5. Atmospheric fog (FogExp2, greenish-gray tint, density 0.012)
6. Capsule mesh as placeholder character
7. WASD movement, Shift to run
8. Third-person camera: behind and above, smooth lerp follow
9. Mouse look via pointer lock, orbits camera around character
10. Game loop with fixed timestep and delta time

**Test:** Walking around the plane in third person at 60fps with smooth camera.

### Phase 2: Terrain
**Goal:** The world has hills.

1. Install simplex-noise
2. TerrainGenerator: takes (x, z), returns height via 3 noise octaves (large hills, medium bumps, fine detail)
3. Chunk class: generates 32x32 grid mesh from heightmap, computes vertex normals
4. WorldManager loads 5x5 grid of chunks around player
5. Chunks load/unload as player crosses chunk boundaries
6. Character height follows terrain: downward raycast, snap to ground with smoothing
7. Slope-based texturing: grass on flat, dirt/rock on steep (vertex color blending)

**Test:** Walk over rolling hills with no clipping. Terrain extends infinitely.

### Phase 3: Character
**Goal:** I look like a person.

1. Download Mixamo character (Y Bot or similar realistic baseline) as GLB
2. Download Mixamo animations: Idle, Walking, Running, Jumping, Standing Melee Attack Downward (chop)
3. GLTFLoader/FBXLoader to load character and animations
4. AnimationController state machine:
   - States: idle, walking, running, jumping, chopping
   - Transitions based on input + grounded status
   - Crossfade between states (0.2s blend time)
5. Character rotates to face movement direction with smoothing
6. Camera target attaches to a pivot above character's head

**Test:** Character walks, runs, idles, transitions smoothly. No T-pose. Animations match movement speed.

### Phase 4: Vegetation
**Goal:** It looks like a forest.

1. Source three GLB tree models (oak, pine, birch) from Sketchfab CC
2. Source 2-3 shrub models
3. VegetationPlacer: for each chunk, sample density noise to determine tree/shrub spots
4. Use `THREE.InstancedMesh` per tree species per chunk (one draw call for all oaks in a chunk)
5. Random rotation + slight scale variation per instance
6. Grass: instanced billboard quads or low-poly blades, ~5000 per chunk
7. Wind shader on grass and tree leaves (sine wave displacement, weighted by UV.y)
8. LOD: trees beyond 80 units swap to lower-poly version or billboard

**Test:** Forest looks dense and varied. Frame rate holds at 60fps with 5x5 chunks loaded.

### Phase 5: Interactions
**Goal:** I can chop and plant.

1. Equipped tool: axe model attached to right hand bone of character
2. Raycast forward from character to detect nearest tree (3 unit range)
3. Subtle highlight on targeted tree
4. Left-click triggers chop animation + sound effect
5. 3 chops to fell a tree (track per-tree health)
6. Tree fall: animate rotation around base over 1.5s with ease-out + leaf particle burst
7. Felled tree converts to log mesh on ground, pickup-able
8. Pickup adds logs to inventory (count in HUD)
9. Switch tool with number keys or scroll wheel
10. Right-click plants sapling at player position
11. Sapling growth: scale lerps 0.1 to 1.0 over 60 real seconds, then becomes a real tree

**Test:** Walk up to tree, chop it down, collect logs, plant sapling, watch it grow.

### Phase 6: Atmosphere
**Goal:** It feels alive.

1. Day/night cycle: full cycle in 10 minutes (configurable)
2. Sun arcs across sky, light intensity follows elevation curve
3. Gradient sky shader: dawn pink, noon blue, sunset orange, night dark
4. Stars appear at night (point cloud)
5. Fog color matches sky color for atmospheric continuity
6. Ambient audio: bird loops in day, crickets at night, continuous wind
7. Footstep sounds: detect surface (grass/dirt) via raycast, play matching sound at gait timing
8. Chop sound + tree-fall thud
9. Particles: leaves falling from trees in wind, dust kick on run
10. Subtle bloom on sun via UnrealBloomPass

**Test:** Standing still at sunset feels good. World feels alive without input.

### Phase 7: Persistence
**Goal:** It remembers.

1. SaveSystem stores in localStorage:
   - World seed (drives all generators)
   - Player position + rotation
   - Time of day (current sun angle)
   - Modified chunks: `{ chunkId, removedTrees: [ids], plantedSaplings: [{id, position, plantedAt}] }`
   - Inventory contents
2. Auto-save every 30 seconds and on `beforeunload`
3. On load: re-seed generators, restore player state, replay chunk modifications
4. Main menu with "Continue", "New World" (clears save, new seed), "Settings"

**Test:** Chop a tree, plant a sapling, refresh the page, state persists.

## Performance Targets

- 60fps on a mid-range laptop with integrated graphics
- 5x5 chunks loaded (~25 active, each 32x32 units)
- Use `InstancedMesh` aggressively for vegetation
- Soft shadows on sun light only, cascade size 2048
- Frustum culling on all mesh groups
- Object pooling for particles
- Share materials across instances, batch uniform updates

## Key Technical Snippets

**Renderer setup:**
```javascript
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
```

**Fog for naturalistic depth:**
```javascript
scene.fog = new THREE.FogExp2(0xb8c5b8, 0.012);
scene.background = new THREE.Color(0xb8c5b8);
```

**Chunk coordinate system:**
World position equals chunk coord times 32. Determine which chunk the player is in via `Math.floor(playerX / 32)`. Load any chunk within 2 of the player chunk on each axis.

**Character height correction:**
Raycast from `(player.x, 100, player.z)` downward. Use hit point Y as ground height. Lerp to smooth jitter on slopes.

**Wind vertex shader (concept):**
```glsl
vec3 displaced = position;
float windStrength = 0.15;
float wind = sin(time * 1.5 + position.x * 0.3 + position.z * 0.2) * windStrength;
displaced.x += wind * uv.y; // more sway at top of grass blade
```

**Save format:**
```javascript
{
  version: 1,
  seed: 1234567,
  player: { x: 12.4, y: 5.2, z: -8.1, rotY: 1.57 },
  time: { day: 3, hourAngle: 1.2 },
  inventory: { logs: 12, saplings: 4 },
  modifications: {
    "chunk_0_0": { removedTrees: ["t_0_0_42"], saplings: [] },
    "chunk_1_-1": { removedTrees: [], saplings: [{ id: "s_1", x: 35.2, z: -28.4, plantedAt: 1234567890 }] }
  }
}
```

## Out of Scope for V1

Great ideas, but not until V1 ships:
- Water and swimming
- Weather (rain, snow)
- Multiple biomes (desert, snow, plains)
- Mining and rocks
- Wildlife beyond ambient sound
- Crafting system
- Seasons
- Multiplayer

## Asset Acquisition Checklist

**Before Phase 3:**
- [ ] Mixamo character (download as FBX with skin, no animation)
- [ ] Mixamo animations: Idle, Walking, Running, Jumping, Standing Melee Attack Downward
- [ ] Convert FBX to GLB if preferred (use FBX2glTF or just keep FBX)

**Before Phase 4:**
- [ ] Oak tree GLB (CC license)
- [ ] Pine tree GLB
- [ ] Birch tree GLB
- [ ] Two shrub GLBs
- [ ] Bark + leaf textures (if not baked into models) from Polyhaven

**Before Phase 6:**
- [ ] Bird ambient loop (~30 seconds, daytime)
- [ ] Wind ambient loop (continuous)
- [ ] Cricket loop (nighttime)
- [ ] Footstep variations: grass and dirt (3-4 each)
- [ ] Axe chop hit sound
- [ ] Tree falling thud
- [ ] Forest HDRI for environment lighting (optional but adds polish)

## Working Style with Claude Code

- Build phase by phase. Do not ask for everything at once
- Commit and test after each phase before moving on
- For shaders, expect iteration. Wind always needs tweaking
- For Mixamo, expect a retargeting step. Y Bot is the easiest baseline rig
- Preview imported models in the Three.js editor (https://threejs.org/editor/) before integrating
- Keep the seed configurable from the start. It makes debugging much easier when you can reproduce a specific world

## Stretch Phase Ideas (Post-MVP)

When V1 is solid, expand in this order:
1. **Rocks and mining** - second tool, second resource
2. **Water and swimming** - rivers via noise, simple buoyancy
3. **Weather** - rain particles, wet material variants, lightning at night
4. **Multiple biomes** - temperature + humidity noise drives biome map
5. **Wildlife** - deer that flee, birds that fly, simple state machines
6. **Crafting** - logs become planks, build a cabin
7. **Seasons** - tree color variants, snow accumulation
