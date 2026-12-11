/**
 * [INPUT]: depends on three (WebGLRenderer, PMREMGenerator, Scene, Mesh, CanvasTexture, DataTexture)
 * [OUTPUT]: exports createStudioEnvironment, createMicroBlastMaps, createBrushedMetalMap, createSideEngravingTexture, createKnurlBumpMap
 * [POS]: procedural studio lighting & micro-surface texture factory for VitroboxPBR, zero external HDRI/image dependencies
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';

/**
 * Builds a KeyShot-style industrial product photography studio environment map.
 * High-contrast softboxes paired with matte black negative-fill flags create crisp
 * specular transitions across CNC chamfers and anodized bead-blasted aluminum.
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

  // Base ambient studio dome: neutral dark-warm studio floor & architectural walls
  const domeGeo = new THREE.SphereGeometry(28, 32, 24);
  const domeMat = new THREE.MeshBasicMaterial({
    color: isLightRoom ? new THREE.Color('#2c2e33') : new THREE.Color('#13161b'),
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

  // 1. Primary overhead architectural softbox (drives top CNC edge & smooth front sweep)
  addPanel(22, 8.5, [-2.5, 11.2, 8.8], [0, 0, 0], '#fffcf7', isLightRoom ? 3.4 : 2.9);

  // 1b. Broad graduated front-left studio cyclorama diffuser (+Z behind camera)
  //     Essential in product photography so flat front-facing anodized aluminum (metalness ~0.9)
  //     reveals silky satin tonal gradation & micro-beadblast texture even at 0-degree front view.
  addPanel(16, 13, [-7.5, 4.2, 18.5], [0, 0, 0], '#f6f3ee', isLightRoom ? 1.85 : 1.45);
  addPanel(14, 11, [1.5, 1.0, 21.5], [0, 0, 0], '#a5abb4', isLightRoom ? 1.15 : 0.88);

  // 2. Crisp narrow key-rim strip upper-left (catches the 45-degree CNC chamfer sharply)
  addPanel(15, 1.45, [-9.2, 6.4, 10.2], [0, 0, 0], '#ffffff', isLightRoom ? 4.8 : 4.2);

  // 3. Soft warm-neutral fill panel on right flank (illuminates emerald knurled knob & side bevel)
  addPanel(10, 11, [13.5, 1.8, 6.2], [0, 0, 0], '#f4efe6', isLightRoom ? 2.3 : 1.85);

  // 4. Cool architectural side rim on far left (gives subtle metallic edge separation)
  addPanel(8, 12, [-14.0, 0.8, 4.8], [0, 0, 0], '#dce8f2', isLightRoom ? 2.1 : 1.7);

  // 5. Negative-fill black flags beside the key light — THE industrial rendering secret
  //    that creates razor-sharp contrast transitions on anodized metal & chamfers.
  addPanel(14, 4.0, [7.8, 6.8, 11.0], [0, 0, 0], '#030405', 1.0);
  addPanel(16, 4.8, [4.5, -6.2, 12.0], [0, 0, 0], '#040507', 1.0);

  // 6. Subtle tabletop bounce card underneath (picks up the user's selected room backdrop tone)
  const floorBounce = roomColor.clone().lerp(new THREE.Color('#b8b2a8'), 0.35);
  addPanel(24, 14, [0, -10.5, 3.0], [0, 0, 0], `#${floorBounce.getHexString()}`, isLightRoom ? 1.15 : 0.45);

  // 7. Rear studio wall glow panel (illuminates back edges & rear glass reflections)
  addPanel(18, 12, [0, 1.0, -14.0], [0, 0, 0], isLightRoom ? '#f5efe6' : '#252c36', isLightRoom ? 1.6 : 0.9);

  const rt = pmrem.fromScene(envScene, 0.025);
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

/**
 * Generates seamless 256x256 micro-bead-blasted anodized aluminum maps
 * (180-220# zircon-bead feel): subtle high-frequency normal perturbation
 * plus micro-roughness variation so light produces silky satin shimmer.
 */
export function createMicroBlastMaps(size = 256): MicroBlastMaps {
  const rand = mulberry32(20260412);
  const heights = new Float32Array(size * size);

  // Combine fine micro-grit with tiny sub-grain clusters so it stays crisp at 1x-2x zoom
  for (let i = 0; i < heights.length; i++) {
    const fine = rand();
    const sparkle = rand() > 0.92 ? 0.35 : 0;
    heights[i] = fine * 0.72 + sparkle;
  }

  // Light 3x3 cross smoothing pass to prevent harsh pixel aliasing while preserving micro-grain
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

  const normalData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const strength = 1.65;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (smooth[y * size + xp] - smooth[y * size + xm]) * strength;
      const dy = (smooth[yp * size + x] - smooth[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const p = (y * size + x) * 4;
      normalData[p] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalData[p + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normalData[p + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normalData[p + 3] = 255;

      // Roughness micro-modulation centered around ~0.88..1.0 so material.roughness scales it cleanly
      const rVal = Math.round((0.84 + smooth[y * size + x] * 0.16) * 255);
      roughData[p] = rVal;
      roughData[p + 1] = rVal;
      roughData[p + 2] = rVal;
      roughData[p + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(9, 5.4);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 5.4);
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

/**
 * Generates fine circular lathe/brushed roughness streaks for the copper voice-coil ring
 * and machined rotary knob core.
 */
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

/**
 * Generates high-precision radial knurling bump map for the MORROR A2 signature
 * emerald-green anodized rotary control ring on the right flank.
 */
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

/**
 * Generates the crisp vertical silkscreen / laser-etched right-side branding texture
 * ("VITROBOX") inspired by MORROR ART A2's right-flank typography.
 */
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

  const text = 'V I T R O B O X';
  ctx.fillText(text, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a soft realistic studio contact shadow + subtle aura tabletop reflection texture.
 */
export function createGroundShadowTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Broad soft ambient occlusion footprint
  const broad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.48);
  broad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  broad.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
  broad.addColorStop(0.75, 'rgba(0, 0, 0, 0.08)');
  broad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = broad;
  ctx.fillRect(0, 0, size, size);

  // Tight dark core directly beneath the 9.25kg chassis & isolation feet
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

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
