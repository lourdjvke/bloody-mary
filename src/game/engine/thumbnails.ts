import * as THREE from 'three';
import { computeWeaponSpec, getOperatorById } from '../data';
import { GunsmithConfig, OperatorCustomization } from '../types';
import { buildOperatorModel, buildWeaponModel } from './models';

const weaponThumbCache = new Map<string, string>();
const operatorThumbCache = new Map<string, string>();

let sharedRenderer: THREE.WebGLRenderer | null = null;

function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === 'undefined') return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 200;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    sharedRenderer = renderer;
    return renderer;
  } catch {
    return null;
  }
}

/**
 * Renders a crisp studio PNG data URL silhouette/render of any weapon (with its active gunsmith skin/attachments).
 * Cached in memory so carousels & HUD slots render actual weapon images at zero runtime cost.
 */
export function getWeaponThumbnail(weaponId: string, gunsmith?: GunsmithConfig): string {
  const key = `${weaponId}|${gunsmith?.skin || ''}|${gunsmith?.optic || ''}|${gunsmith?.barrel || ''}|${gunsmith?.muzzle || ''}|${gunsmith?.magazine || ''}`;
  const hit = weaponThumbCache.get(key);
  if (hit) return hit;

  const renderer = getSharedRenderer();
  if (!renderer) return '';

  const width = 360;
  const height = 180;
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.05, 30);

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3f2e2e, 1.35);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xfff1dd, 2.7);
  keyLight.position.set(2.5, 3.2, 4.0);
  scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0xe5a00d, 1.65);
  rim.position.set(-3.0, 2.0, -2.8);
  scene.add(rim);
  const crimson = new THREE.DirectionalLight(0xd92638, 1.1);
  crimson.position.set(0.5, -1.8, -2.5);
  scene.add(crimson);

  const spec = computeWeaponSpec(weaponId, gunsmith);
  const built = buildWeaponModel(spec.def, spec.config, false);
  const pivot = new THREE.Group();
  pivot.add(built.root);
  built.root.rotation.y = Math.PI / 2 - 0.14;
  built.root.rotation.z = 0.06;

  // Auto-frame weapon nicely inside viewport
  const box = new THREE.Box3().setFromObject(pivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  pivot.position.sub(center);

  const maxDim = Math.max(size.x * 0.62, size.y * 1.45, 0.45);
  const dist = maxDim / Math.tan((camera.fov * Math.PI) / 360);
  camera.position.set(0, 0.04, Math.max(0.75, dist * 1.18));
  camera.lookAt(0, 0, 0);

  scene.add(pivot);
  renderer.clear();
  renderer.render(scene, camera);

  try {
    const url = renderer.domElement.toDataURL('image/png');
    weaponThumbCache.set(key, url);
    return url;
  } catch {
    return '';
  }
}

/**
 * Renders a crisp bust portrait data URL of an operator with active headgear, mask & camo.
 */
export function getOperatorThumbnail(operatorId: string, customization?: OperatorCustomization): string {
  const key = `${operatorId}|${customization?.headgear || ''}|${customization?.camo || ''}|${customization?.faceMask || ''}|${customization?.visorColor || ''}|${customization?.accentColor || ''}`;
  const hit = operatorThumbCache.get(key);
  if (hit) return hit;

  const renderer = getSharedRenderer();
  if (!renderer) return '';

  const width = 220;
  const height = 220;
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, width / height, 0.05, 20);
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x261d1d, 1.4));
  const keyLight = new THREE.DirectionalLight(0xfff1dd, 2.5);
  keyLight.position.set(2.2, 3.0, 3.5);
  scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0xd92638, 1.4);
  rim.position.set(-2.5, 2.0, -2.5);
  scene.add(rim);

  const op = getOperatorById(operatorId);
  const rig = buildOperatorModel(op, null, undefined, customization);
  rig.root.rotation.y = 0.28;
  scene.add(rig.root);

  camera.position.set(0.05, 1.56, 1.25);
  camera.lookAt(0, 1.44, 0);

  renderer.clear();
  renderer.render(scene, camera);

  try {
    const url = renderer.domElement.toDataURL('image/png');
    operatorThumbCache.set(key, url);
    return url;
  } catch {
    return '';
  }
}
