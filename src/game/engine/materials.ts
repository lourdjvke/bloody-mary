import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export function applyStudioEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function afterSoftwareDraw(renderer: THREE.WebGLRenderer, cb: () => void, setTimer: (id: number) => void): void {
  try {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      setTimer(window.setTimeout(cb, 80));
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        setTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimer(window.setTimeout(cb, 80));
      }
    };
    setTimer(window.setTimeout(poll, 5));
  } catch {
    setTimer(window.setTimeout(cb, 80));
  }
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface MaterialLibrary {
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  dirtGround: THREE.MeshStandardMaterial;
  grassGround: THREE.MeshStandardMaterial;
  dockConcrete: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  rustSteel: THREE.MeshStandardMaterial;
  corrugatedWall: THREE.MeshStandardMaterial;
  containerOlive: THREE.MeshStandardMaterial;
  containerRust: THREE.MeshStandardMaterial;
  containerBlue: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  metalDark: THREE.MeshStandardMaterial;
  metalFence: THREE.MeshStandardMaterial;
  hazardTrim: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  contactShadowTex: THREE.CanvasTexture;
  smokeTex: THREE.CanvasTexture;
  muzzleTex: THREE.CanvasTexture;
  dispose: () => void;
}

let cachedContactTex: THREE.CanvasTexture | null = null;
let cachedSmokeTex: THREE.CanvasTexture | null = null;
let cachedMuzzleTex: THREE.CanvasTexture | null = null;
let cachedBloodSplatters: THREE.CanvasTexture[] | null = null;
let cachedBloodPoolTex: THREE.CanvasTexture | null = null;
let cachedScorchTex: THREE.CanvasTexture | null = null;
let cachedSkullMaskTex: THREE.CanvasTexture | null = null;

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactTex) return cachedContactTex;
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedContactTex = new THREE.CanvasTexture(c);
  return cachedContactTex;
}

export function getSmokeTexture(): THREE.CanvasTexture {
  if (cachedSmokeTex) return cachedSmokeTex;
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(218,224,230,0.88)');
  g.addColorStop(0.45, 'rgba(182,190,198,0.65)');
  g.addColorStop(0.8, 'rgba(130,138,148,0.24)');
  g.addColorStop(1, 'rgba(110,118,128,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedSmokeTex = new THREE.CanvasTexture(c);
  return cachedSmokeTex;
}

export function getMuzzleFlashTexture(): THREE.CanvasTexture {
  if (cachedMuzzleTex) return cachedMuzzleTex;
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,235,1)');
  g.addColorStop(0.28, 'rgba(255,200,90,0.92)');
  g.addColorStop(0.6, 'rgba(255,105,30,0.45)');
  g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Star rays
  ctx.strokeStyle = 'rgba(255,235,175,0.85)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    ctx.stroke();
  }
  cachedMuzzleTex = new THREE.CanvasTexture(c);
  cachedMuzzleTex.colorSpace = THREE.SRGBColorSpace;
  return cachedMuzzleTex;
}

/** Three organic arterial blood splatter decal textures (transparent background). */
export function getBloodSplatterTextures(): THREE.CanvasTexture[] {
  if (cachedBloodSplatters) return cachedBloodSplatters;
  cachedBloodSplatters = [101, 207, 319].map((seed) => {
    const rand = seededRandom(seed);
    const [c, ctx] = makeCanvas(256);
    ctx.clearRect(0, 0, 256, 256);

    // Core dark coagulated impact mass
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 72);
    g.addColorStop(0, 'rgba(65,4,10,0.96)');
    g.addColorStop(0.55, 'rgba(130,10,20,0.88)');
    g.addColorStop(1, 'rgba(130,10,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(128, 128, 42 + rand() * 20, 36 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    // Irregular arterial splatter lobes & radial streaks
    const lobes = 22;
    for (let i = 0; i < lobes; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 18 + rand() * 58;
      const r = 6 + rand() * 18;
      ctx.fillStyle = rand() > 0.35 ? 'rgba(148,14,24,0.88)' : 'rgba(84,6,12,0.94)';
      ctx.beginPath();
      ctx.ellipse(
        128 + Math.cos(a) * dist,
        128 + Math.sin(a) * dist,
        r * (1.1 + rand() * 0.6),
        r * (0.55 + rand() * 0.35),
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // High-velocity satellite spray droplets
    for (let i = 0; i < 64; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 36 + rand() * 88;
      const rx = 1.6 + rand() * 5.2;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(168,18,28,0.84)' : 'rgba(92,6,14,0.9)';
      ctx.beginPath();
      ctx.ellipse(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, rx * 1.35, rx * 0.8, a, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
  return cachedBloodSplatters;
}

/** Deep crimson glossy expanding blood pool texture for fallen operators. */
export function getBloodPoolTexture(): THREE.CanvasTexture {
  if (cachedBloodPoolTex) return cachedBloodPoolTex;
  const rand = seededRandom(555);
  const [c, ctx] = makeCanvas(256);
  ctx.clearRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 108);
  g.addColorStop(0, 'rgba(54,2,8,0.98)');
  g.addColorStop(0.58, 'rgba(96,6,14,0.94)');
  g.addColorStop(0.84, 'rgba(130,12,20,0.68)');
  g.addColorStop(1, 'rgba(130,12,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rad = 74 + Math.sin(a * 3 + 0.5) * 14 + Math.cos(a * 5) * 8 + (rand() - 0.5) * 10;
    const x = 128 + Math.cos(a) * rad;
    const y = 128 + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  cachedBloodPoolTex = new THREE.CanvasTexture(c);
  cachedBloodPoolTex.colorSpace = THREE.SRGBColorSpace;
  return cachedBloodPoolTex;
}

/** Blast scorch mark decal for tank shells and frag grenades. */
export function getScorchTexture(): THREE.CanvasTexture {
  if (cachedScorchTex) return cachedScorchTex;
  const [c, ctx] = makeCanvas(256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  g.addColorStop(0, 'rgba(10,10,12,0.92)');
  g.addColorStop(0.45, 'rgba(26,22,20,0.75)');
  g.addColorStop(0.8, 'rgba(42,36,30,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  cachedScorchTex = new THREE.CanvasTexture(c);
  cachedScorchTex.colorSpace = THREE.SRGBColorSpace;
  return cachedScorchTex;
}

/** Stylized tactical skull print texture for Ghost/Skull operator face mask. */
export function getSkullMaskTexture(): THREE.CanvasTexture {
  if (cachedSkullMaskTex) return cachedSkullMaskTex;
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e2e8f0';
  // Cheekbone / jaw arch
  ctx.beginPath();
  ctx.moveTo(26, 24);
  ctx.lineTo(102, 24);
  ctx.lineTo(94, 72);
  ctx.lineTo(78, 108);
  ctx.lineTo(50, 108);
  ctx.lineTo(34, 72);
  ctx.closePath();
  ctx.fill();
  // Nose cavity
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(76, 58);
  ctx.lineTo(52, 58);
  ctx.closePath();
  ctx.fill();
  // Teeth slits
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(43 + i * 7.8, 72, 3.2, 28);
  }
  cachedSkullMaskTex = new THREE.CanvasTexture(c);
  cachedSkullMaskTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSkullMaskTex;
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Concrete texture
  const makeConcrete = (base: string, dark: string, seed: number, repX = 2, repY = 2) => {
    const rand = seededRandom(seed);
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 2 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(x, y, r, r * (0.4 + rand() * 0.8));
    }
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 126);
    ctx.strokeRect(1, 128, 254, 126);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 128);
    ctx.stroke();
    return trackTex(finalizeTexture(c, repX, repY, true, maxAniso));
  };

  // Asphalt texture
  const makeAsphalt = () => {
    const rand = seededRandom(41);
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = '#33363b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const v = 40 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // subtle cracks
    ctx.strokeStyle = 'rgba(18,20,24,0.6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      let x = rand() * 256;
      let y = rand() * 256;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rand() - 0.5) * 44;
        y += (rand() - 0.5) * 44;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return trackTex(finalizeTexture(c, 16, 16, true, maxAniso));
  };

  // Ground dirt / grass
  const makeTerrain = (base: string, tint1: string, tint2: string, seed: number) => {
    const rand = seededRandom(seed);
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle = rand() > 0.5 ? tint1 : tint2;
      ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 8, 2 + rand() * 8);
    }
    return trackTex(finalizeTexture(c, 18, 18, true, maxAniso));
  };

  // Corrugated steel / container
  const makeCorrugated = (base: string, ribDark: string, ribLight: string, rust: boolean, seed: number) => {
    const rand = seededRandom(seed);
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = ribDark;
      ctx.fillRect(x, 0, 5, 256);
      ctx.fillStyle = ribLight;
      ctx.fillRect(x + 6, 0, 3, 256);
    }
    if (rust) {
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = `rgba(116,58,34,${0.12 + rand() * 0.25})`;
        ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 18, 8 + rand() * 26);
      }
    }
    // Frame border
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);
    return trackTex(finalizeTexture(c, 1, 1, true, maxAniso));
  };

  // Wood planks
  const makeWood = () => {
    const rand = seededRandom(88);
    const [c, ctx] = makeCanvas(256);
    ctx.fillStyle = '#5e4632';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const shade = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${94 + shade},${70 + shade},${50 + shade})`;
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#2d2016';
      ctx.fillRect(0, y + 30, 256, 2);
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = 'rgba(20,12,6,0.14)';
        ctx.fillRect(rand() * 256, y + rand() * 28, 25 + rand() * 70, 2);
      }
    }
    return trackTex(finalizeTexture(c, 2, 2, true, maxAniso));
  };

  // Sandbag weave
  const makeSandbag = () => {
    const [c, ctx] = makeCanvas(128);
    ctx.fillStyle = '#8b7b60';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? 'rgba(255,245,220,0.08)' : 'rgba(40,30,18,0.12)';
        ctx.fillRect(x, y, 6, 6);
      }
    }
    return trackTex(finalizeTexture(c, 2, 1, true, maxAniso));
  };

  // Hazard stripe
  const makeHazard = () => {
    const [c, ctx] = makeCanvas(128);
    ctx.fillStyle = '#d49a1e';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1b1d21';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - 48, 128);
      ctx.lineTo(i - 64, 128);
      ctx.closePath();
      ctx.fill();
    }
    return trackTex(finalizeTexture(c, 4, 1, true, maxAniso));
  };

  const makeFenceAlpha = () => {
    const [c, ctx] = makeCanvas(128);
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#6c737b';
    ctx.lineWidth = 3;
    for (let i = -128; i < 256; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 128, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
    return trackTex(finalizeTexture(c, 4, 2, true, maxAniso));
  };

  const concreteTex = makeConcrete('#85898f', 'rgba(40,42,46,0.45)', 11);
  const concreteDarkTex = makeConcrete('#4f535a', 'rgba(20,22,26,0.55)', 23);
  const dockTex = makeConcrete('#6a727a', 'rgba(28,34,40,0.45)', 31, 14, 14);
  const asphaltTex = makeAsphalt();
  const dirtTex = makeTerrain('#6a5b48', 'rgba(84,68,50,0.45)', 'rgba(130,115,92,0.22)', 51);
  const grassTex = makeTerrain('#3e4a34', 'rgba(42,58,32,0.5)', 'rgba(88,82,52,0.32)', 63);
  const corrugatedTex = makeCorrugated('#5f6368', 'rgba(20,22,24,0.32)', 'rgba(255,255,255,0.09)', true, 77);
  const rustSteelTex = makeCorrugated('#6d4b3a', 'rgba(40,22,14,0.36)', 'rgba(220,160,120,0.08)', true, 99);
  const contOliveTex = makeCorrugated('#4b5842', 'rgba(16,20,14,0.35)', 'rgba(255,255,255,0.08)', true, 101);
  const contRustTex = makeCorrugated('#7d3e2e', 'rgba(28,12,8,0.38)', 'rgba(255,210,180,0.08)', true, 105);
  const contBlueTex = makeCorrugated('#2e4559', 'rgba(10,18,26,0.38)', 'rgba(190,220,255,0.08)', true, 109);
  const woodTex = makeWood();
  const sandbagTex = makeSandbag();
  const hazardTex = makeHazard();
  const fenceTex = makeFenceAlpha();

  const concrete = trackMat(new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.04 }));
  const concreteDark = trackMat(new THREE.MeshStandardMaterial({ map: concreteDarkTex, roughness: 0.82, metalness: 0.08 }));
  const asphalt = trackMat(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9, metalness: 0.05 }));
  const dirtGround = trackMat(new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.95, metalness: 0.02 }));
  const grassGround = trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.02 }));
  const dockConcrete = trackMat(new THREE.MeshStandardMaterial({ map: dockTex, roughness: 0.78, metalness: 0.08 }));
  const water = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a4556, roughness: 0.18, metalness: 0.45 }));
  const rustSteel = trackMat(new THREE.MeshStandardMaterial({ map: rustSteelTex, roughness: 0.62, metalness: 0.58 }));
  const corrugatedWall = trackMat(new THREE.MeshStandardMaterial({ map: corrugatedTex, roughness: 0.55, metalness: 0.62 }));
  const containerOlive = trackMat(new THREE.MeshStandardMaterial({ map: contOliveTex, roughness: 0.52, metalness: 0.52 }));
  const containerRust = trackMat(new THREE.MeshStandardMaterial({ map: contRustTex, roughness: 0.58, metalness: 0.48 }));
  const containerBlue = trackMat(new THREE.MeshStandardMaterial({ map: contBlueTex, roughness: 0.48, metalness: 0.54 }));
  const wood = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.86, metalness: 0.04 }));
  const sandbag = trackMat(new THREE.MeshStandardMaterial({ map: sandbagTex, roughness: 0.95, metalness: 0.02 }));
  const metalDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x282d35, roughness: 0.36, metalness: 0.82 }));
  const metalFence = trackMat(new THREE.MeshStandardMaterial({ map: fenceTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.7 }));
  const hazardTrim = trackMat(new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62, metalness: 0.2 }));
  const bark = trackMat(new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.95, metalness: 0.02 }));
  const foliage = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a4028, roughness: 0.88, metalness: 0.02 }));

  return {
    concrete,
    concreteDark,
    asphalt,
    dirtGround,
    grassGround,
    dockConcrete,
    water,
    rustSteel,
    corrugatedWall,
    containerOlive,
    containerRust,
    containerBlue,
    wood,
    sandbag,
    metalDark,
    metalFence,
    hazardTrim,
    bark,
    foliage,
    contactShadowTex: getContactShadowTexture(),
    smokeTex: getSmokeTexture(),
    muzzleTex: getMuzzleFlashTexture(),
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
