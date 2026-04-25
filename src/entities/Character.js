import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const ANIMATION_FILES = [
  ['idle', '/animations/idle.fbx'],
  ['walk', '/animations/walk.fbx'],
  ['run', '/animations/run.fbx'],
  ['jump', '/animations/jump.fbx'],
  ['chop', '/animations/chop.fbx']
];

const TARGET_HEIGHT = 1.8;

function sanitizeClipTracks(clip) {
  for (const track of clip.tracks) {
    if (track.name.includes('|')) {
      track.name = track.name.split('|').pop();
    }
    if (track.name.startsWith('Armature.')) {
      track.name = track.name.slice('Armature.'.length);
    }
  }
}

function stripHorizontalRootMotion(clip) {
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.position')) continue;
    const lower = track.name.toLowerCase();
    if (!lower.includes('hip') && !lower.includes('root')) continue;
    const values = track.values;
    if (values.length < 3) continue;
    const x0 = values[0];
    const z0 = values[2];
    for (let i = 0; i < values.length; i += 3) {
      values[i] = x0;
      values[i + 2] = z0;
    }
  }
}

export async function loadCharacter() {
  const loader = new FBXLoader();

  const characterFbx = await loader.loadAsync('/models/character.fbx');

  const box = new THREE.Box3().setFromObject(characterFbx);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0 ? TARGET_HEIGHT / size.y : 0.01;
  characterFbx.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(characterFbx);
  characterFbx.position.y -= scaledBox.min.y;

  characterFbx.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const converted = mats.map((m) => {
          if (m.isMeshStandardMaterial) {
            m.metalness = 0.0;
            m.roughness = 0.85;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            return m;
          }
          const next = new THREE.MeshStandardMaterial({
            color: m.color ? m.color.clone() : new THREE.Color(0xcccccc),
            map: m.map || null,
            normalMap: m.normalMap || null,
            roughness: 0.85,
            metalness: 0.0,
            transparent: m.transparent || false,
            opacity: m.opacity != null ? m.opacity : 1,
            skinning: m.skinning || false
          });
          if (next.map) next.map.colorSpace = THREE.SRGBColorSpace;
          return next;
        });
        child.material = Array.isArray(child.material) ? converted : converted[0];
      }
    }
  });

  const clips = {};
  for (const [name, path] of ANIMATION_FILES) {
    const fbx = await loader.loadAsync(path);
    if (fbx.animations && fbx.animations.length > 0) {
      const clip = fbx.animations[0];
      clip.name = name;
      sanitizeClipTracks(clip);
      if (name === 'walk' || name === 'run') {
        stripHorizontalRootMotion(clip);
      }
      clips[name] = clip;
    } else {
      console.warn(`No animation track found in ${path}`);
    }
  }

  const mixer = new THREE.AnimationMixer(characterFbx);

  return { mesh: characterFbx, mixer, clips };
}
