/**
 * [INPUT]: depends on three (WebGLRenderer, PMREMGenerator, Scene, Mesh, CanvasTexture, DataTexture)
 * [OUTPUT]: exports CMFSurfaceMapKey, SurfaceMapPair, CMFSurfaceMapPack, createStudioEnvironment, createCMFSurfaceMaps, createMicroBlastMaps, createBrushedMetalMap, createSideEngravingTexture, createReynoLabBadgeTexture, createKnurlBumpMap, createGroundShadowTexture
 * [POS]: procedural KeyShot studio lighting, 8-style industrial CMF micro-surface texture pack, side branding, and REYNO Lab side micro-plaque texture factory for VitroboxPBR
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';

/**
 * Builds a KeyShot-style industrial product photography studio environment map.
 * High-contrast softboxes paired with matte black negative-fill flags create crisp
 * specular transitions across CNC chamfers, PVD coatings, liquid chrome, and anodized aluminum.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  roomTintHex: string,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const roomColor = new THREE.Color(roomTintHex);
  const roomLum = roomColor.r * 0.299 + roomColor.g * 0.587 + roomColor.b * 0.114;
  const isLightRoom = roomLum > 0.42;

  const domeGeo = new THREE.SphereGeometry(28, 32, 24);
  const domeMat = new THREE.MeshBasicMaterial({
    color: isLightRoom ? new THREE.Color('#2c2f36') : new THREE.Color('#12151b'),
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    color: string,
    intensity: number,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Overhead softboxes + graduated studio cyclorama + crisp CNC/PVD strip lights
  addPanel(24, 9.0, [-2.5, 11.4, 8.6], [0, 0, 0], '#fffdf8', isLightRoom ? 3.7 : 3.1);
  addPanel(16, 13, [-7.8, 4.4, 18.0], [0, 0, 0], '#f7f5f0', isLightRoom ? 1.95 : 1.5);
  addPanel(14, 11, [2.0, 1.0, 21.5], [0, 0, 0], '#aab2bc', isLightRoom ? 1.2 : 0.92);
  addPanel(16, 1.5, [-9.2, 6.6, 10.0], [0, 0, 0], '#ffffff', isLightRoom ? 5.4 : 4.6);
  addPanel(11, 1.4, [9.5, 4.8, 9.5], [0, 0, 0], '#fff5e4', isLightRoom ? 3.6 : 3.0);
  addPanel(10, 11, [13.5, 1.8, 6.2], [0, 0, 0], '#f5efe6', isLightRoom ? 2.35 : 1.9);
  addPanel(8, 12, [-14.0, 0.8, 4.8], [0, 0, 0], '#dce9f6', isLightRoom ? 2.15 : 1.75);

  // High-contrast negative-fill black flags for liquid chrome, PVD gold, and razor CNC bevels
  addPanel(14, 4.4, [7.6, 7.0, 10.6], [0, 0, 0], '#020304', 1.0);
  addPanel(17, 5.2, [4.2, -6.0, 11.8], [0, 0, 0], '#030406', 1.0);
  addPanel(5.5, 14, [-12.0, 2.0, 12.0], [0, 0, 0], '#040507', 1.0);

  const floorBounce = roomColor.clone().lerp(new THREE.Color('#b8b2a8'), 0.35);
  addPanel(24, 14, [0, -10.5, 3.0], [0, 0, 0], `#${floorBounce.getHexString()}`, isLightRoom ? 1.2 : 0.5);
  addPanel(18, 12, [0, 1.0, -14.0], [0, 0, 0], isLightRoom ? '#f5efe6' : '#262d38', isLightRoom ? 1.65 : 0.92);

  const rt = pmrem.fromScene(envScene, 0.022);
  domeGeo.dispose();
  domeMat.dispose();
  envScene.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
      else obj.material.dispose();
    }
  });
  pmrem.dispose();

  return rt.texture;
}

/** Deterministic fast PRNG for seamless procedural surface micro-textures. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MicroBlastMaps {
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
}

export type SurfaceMapPair = {
  normalMap: THREE.DataTexture | null;
  roughnessMap: THREE.DataTexture | null;
};

export type CMFSurfaceMapKey =
  | 'blastFine'
  | 'blastCoarse'
  | 'brushed'
  | 'ceramic'
  | 'fluted'
  | 'frosted'
  | 'liquid'
  | 'softTouch'
  | 'none';

export interface CMFSurfaceMapPack {
  maps: Record<CMFSurfaceMapKey, SurfaceMapPair>;
  dispose: () => void;
}

function buildNormalAndRoughnessFromHeight(
  heights: Float32Array,
  size: number,
  strength: number,
  roughMin: number,
  roughMax: number,
  repeatX: number,
  repeatY: number,
): MicroBlastMaps {
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1.0);

      const p = (y * size + x) * 4;
      normalData[p] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalData[p + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normalData[p + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normalData[p + 3] = 255;

      const rVal = Math.round((roughMin + heights[y * size + x] * (roughMax - roughMin)) * 255);
      roughData[p] = rVal;
      roughData[p + 1] = rVal;
      roughData[p + 2] = rVal;
      roughData[p + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.needsUpdate = true;

  return {
    normalMap,
    roughnessMap,
    dispose() {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Generates seamless micro-bead-blasted anodized aluminum maps (180-220# zircon-bead feel). */
export function createMicroBlastMaps(
  size = 256,
  grit = 1.65,
  seed = 20260412,
  repeat: readonly [number, number] = [9, 5.4],
): MicroBlastMaps {
  const rand = mulberry32(seed);
  const heights = new Float32Array(size * size);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = rand() * 0.72 + (rand() > 0.91 ? 0.35 : 0);
  }
  const smooth = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      smooth[idx] =
        heights[idx] * 0.52 +
        (heights[y * size + xm] + heights[y * size + xp] + heights[ym * size + x] + heights[yp * size + x]) * 0.12;
    }
  }
  return buildNormalAndRoughnessFromHeight(smooth, size, grit, 0.84, 1.0, repeat[0], repeat[1]);
}

function createAnisotropicBrushMaps(size = 512): MicroBlastMaps {
  const rand = mulberry32(12012);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const rowBase = rand();
    const fineStreak = rand();
    for (let x = 0; x < size; x++) {
      const micro = Math.sin((x / size) * Math.PI * 2 * 3 + rowBase * 12) * 0.12;
      heights[y * size + x] = THREE.MathUtils.clamp(rowBase * 0.65 + fineStreak * 0.25 + micro + rand() * 0.08, 0, 1);
    }
  }
  return buildNormalAndRoughnessFromHeight(heights, size, 2.2, 0.72, 1.0, 2.4, 3.2);
}

function createCeramicGlazeMaps(size = 256): MicroBlastMaps {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const h =
        0.5 +
        Math.sin(u * 2 + Math.cos(v * 2) * 0.7) * 0.18 +
        Math.cos(v * 3 - u) * 0.14 +
        Math.sin(u * 5 + v * 4) * 0.06;
      heights[y * size + x] = THREE.MathUtils.clamp(h, 0, 1);
    }
  }
  return buildNormalAndRoughnessFromHeight(heights, size, 0.55, 0.88, 1.0, 1.8, 1.2);
}

/** 017: Architectural Fluted / Reeded Glass vertical cylindrical prism ribs. */
function createFlutedGlassMaps(size = 512): MicroBlastMaps {
  const ribs = 14;
  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ribPhase = ((x / size) * ribs) % 1;
      const clamped = Math.max(-0.96, Math.min(0.96, (ribPhase - 0.5) * 1.92));
      const nx = clamped;
      const nz = Math.sqrt(Math.max(0.06, 1 - nx * nx));
      const p = (y * size + x) * 4;

      normalData[p] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[p + 1] = 128;
      normalData[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[p + 3] = 255;

      const seam = Math.pow(Math.abs(clamped), 6);
      const rv = Math.round((0.18 + seam * 0.65) * 255);
      roughData[p] = rv;
      roughData[p + 1] = rv;
      roughData[p + 2] = rv;
      roughData[p + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4.5, 1);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4.5, 1);
  roughnessMap.needsUpdate = true;

  return {
    normalMap,
    roughnessMap,
    dispose() {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function createLiquidMetalMaps(size = 256): MicroBlastMaps {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const h =
        0.5 +
        Math.sin(u * 2 + Math.sin(v * 2) * 1.1) * 0.24 +
        Math.cos(v * 2 - Math.cos(u * 3) * 0.8) * 0.20 +
        Math.sin((u + v) * 3) * 0.08;
      heights[y * size + x] = THREE.MathUtils.clamp(h, 0, 1);
    }
  }
  return buildNormalAndRoughnessFromHeight(heights, size, 1.35, 0.94, 1.0, 1.2, 0.8);
}

/** Builds all 8 procedural industrial CMF micro-surface maps for the 10 frame styles. */
export function createCMFSurfaceMaps(): CMFSurfaceMapPack {
  const blastFine = createMicroBlastMaps(256, 1.65, 20260412, [9, 5.4]);
  const blastCoarse = createMicroBlastMaps(256, 3.4, 14014, [13, 7.8]);
  const brushed = createAnisotropicBrushMaps(512);
  const ceramic = createCeramicGlazeMaps(256);
  const fluted = createFlutedGlassMaps(512);
  const frosted = createMicroBlastMaps(256, 2.35, 18018, [14, 8.5]);
  const liquid = createLiquidMetalMaps(256);
  const softTouch = createMicroBlastMaps(256, 0.95, 20020, [16, 10]);

  const disposables = [blastFine, blastCoarse, brushed, ceramic, fluted, frosted, liquid, softTouch];

  return {
    maps: {
      blastFine,
      blastCoarse,
      brushed,
      ceramic,
      fluted,
      frosted,
      liquid,
      softTouch,
      none: { normalMap: null, roughnessMap: null },
    },
    dispose() {
      disposables.forEach(item => item.dispose());
    },
  };
}

/** Generates fine circular lathe/brushed roughness streaks for the copper voice-coil ring. */
export function createBrushedMetalMap(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(99173);

  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = Math.round(188 + (rand() - 0.5) * 58);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/** Generates radial knurling bump map for the right-flank rotary control ring. */
export function createKnurlBumpMap(width = 512, height = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const ridges = 72;
  const step = width / ridges;
  for (let i = 0; i < ridges; i++) {
    const x = i * step;
    const grad = ctx.createLinearGradient(x, 0, x + step, 0);
    grad.addColorStop(0.0, '#181818');
    grad.addColorStop(0.32, '#f5f5f5');
    grad.addColorStop(0.68, '#dcdcdc');
    grad.addColorStop(1.0, '#181818');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, step + 0.5, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Generates crisp vertical laser-etched right-side branding ("VITROBOX"). */
export function createSideEngravingTexture(accentHex = '#3ddc6f'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.font = '800 50px "Space Grotesk", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.94;
  ctx.fillText('V I T R O B O X', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an industrial laser-engraved micro-plaque texture ("REYNO Lab")
 * mounted on the lower-rear corner of the right chassis flank.
 */
export function createReynoLabBadgeTexture(
  inkHex = '#e6edf4',
  plateBgHex = '#14171c',
  borderHex = 'rgba(230, 237, 244, 0.42)',
): THREE.CanvasTexture {
  const w = 1024;
  const h = 300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Subtle brushed anodized micro-plaque background
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, plateBgHex);
  bgGrad.addColorStop(0.5, plateBgHex);
  bgGrad.addColorStop(1, plateBgHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top sheen across nameplate
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  sheen.addColorStop(0.48, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Crisp precision laser-etched hairline border + miniature corner rivets
  const pad = 20;
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  ctx.fillStyle = borderHex;
  for (const [rx, ry] of [
    [48, 48],
    [w - 48, 48],
    [48, h - 48],
    [w - 48, h - 48],
  ] as const) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Precision industrial typography: "REYNO Lab"
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = inkHex;

  // Measure combined "REYNO" (heavy wide-tracked) + "Lab" (clean architectural medium)
  ctx.font = '800 112px "Space Grotesk", Inter, sans-serif';
  const reynoW = ctx.measureText('REYNO').width;
  ctx.font = '500 108px "Space Grotesk", Inter, sans-serif';
  const labW = ctx.measureText('Lab').width;
  const gap = 30;
  const totalW = reynoW + gap + labW;
  const startX = (w - totalW) * 0.5;

  ctx.textAlign = 'left';
  ctx.font = '800 112px "Space Grotesk", Inter, sans-serif';
  ctx.fillText('REYNO', startX, h * 0.53);

  ctx.font = '500 108px "Space Grotesk", Inter, sans-serif';
  ctx.globalAlpha = 0.88;
  ctx.fillText('Lab', startX + reynoW + gap, h * 0.53);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Generates a soft realistic studio contact shadow texture. */
export function createGroundShadowTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const broad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.48);
  broad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  broad.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
  broad.addColorStop(0.75, 'rgba(0, 0, 0, 0.08)');
  broad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = broad;
  ctx.fillRect(0, 0, size, size);

  const core = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.02, size * 0.5, size * 0.5, size * 0.34);
  core.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  core.addColorStop(0.7, 'rgba(0, 0, 0, 0.42)');
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.save();
  ctx.scale(1, 0.42);
  ctx.translate(0, size * 0.69);
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  return new THREE.CanvasTexture(canvas);
}
