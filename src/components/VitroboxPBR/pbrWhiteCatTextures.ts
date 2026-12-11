/**
 * [INPUT]: depends on three (CanvasTexture, SRGBColorSpace)
 * [OUTPUT]: exports WhiteCatTexturePack, createWhiteCatTextures
 * [POS]: procedural texture factory for the snow-white mochi puffball cat (glossy dark-espresso glass button eyes, soft airbrushed rosy cheek blush face map, warm golden bokeh glow sprite, floating snoring Z glyph sprite, and grounded contact shadow)
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';

export interface WhiteCatTexturePack {
  eyeMap: THREE.CanvasTexture;
  headBlushMap: THREE.CanvasTexture;
  bokehSpriteMap: THREE.CanvasTexture;
  snoreZMap: THREE.CanvasTexture;
  catShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates the iconic glossy dark glass-button kitten eye texture from the reference art:
 * clean bright white sclera rim -> deep warm espresso-obsidian iris -> subtle honey-slate lower gleam
 * -> large glossy jet-black pupil -> crisp studio skylight catchlight + secondary sparkle.
 * Placed at u = 0.5 so rotating SphereGeometry Y by -PI/2 aims the iris straight +Z.
 */
function createGlossyButtonEyeTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size * 2;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  // Clean pearly white sclera
  const sclera = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.2, W * 0.5, H * 0.5, H * 0.54);
  sclera.addColorStop(0.0, '#FFFFFF');
  sclera.addColorStop(0.72, '#F7F8FA');
  sclera.addColorStop(1.0, '#E3E7EE');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const cy = H * 0.5;
  // Plump round kawaii button-eye iris covering ~36% of sphere height
  const irisR = H * 0.365;

  // 1. Deep dark espresso-navy outer iris rim
  const outerIris = ctx.createRadialGradient(cx, cy + irisR * 0.24, irisR * 0.12, cx, cy, irisR * 1.02);
  outerIris.addColorStop(0.0, '#3C4658');
  outerIris.addColorStop(0.55, '#242228');
  outerIris.addColorStop(0.86, '#141318');
  outerIris.addColorStop(1.0, '#0B0B0F');
  ctx.fillStyle = outerIris;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 1.01, 0, Math.PI * 2);
  ctx.fill();

  // 2. Subtle warm-amber / cool-slate lower iris crescent glow (gives liquid glass-bead depth!)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.94, 0, Math.PI * 2);
  ctx.clip();

  const lowerGleam = ctx.createRadialGradient(cx, cy + irisR * 0.56, 4, cx, cy + irisR * 0.54, irisR * 0.62);
  lowerGleam.addColorStop(0.0, 'rgba(182, 166, 144, 0.72)');
  lowerGleam.addColorStop(0.55, 'rgba(116, 134, 158, 0.32)');
  lowerGleam.addColorStop(1.0, 'rgba(80, 96, 120, 0)');
  ctx.fillStyle = lowerGleam;
  ctx.fillRect(cx - irisR, cy - irisR, irisR * 2, irisR * 2);

  // 3. Large glossy jet-black pupil center
  const pupilR = irisR * 0.72;
  ctx.fillStyle = '#07080C';
  ctx.beginPath();
  ctx.arc(cx, cy - irisR * 0.04, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // 4. Crisp iconic dual studio catchlights (big round main sparkle + tiny warm lower bounce dot)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.30, cy - irisR * 0.28, irisR * 0.21, irisR * 0.17, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 248, 238, 0.88)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy + irisR * 0.28, irisR * 0.088, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a pure snow-white equirectangular head map with soft airbrushed rosy cheek blushes
 * symmetrically positioned below the outer corners of the eyes (u = 0.5 faces +Z when rotated -PI/2).
 */
function createHeadBlushMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size * 2;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  // Luminous pure snow-white base with whisper-soft cool underside gradient
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0.0, '#FFFFFF');
  base.addColorStop(0.72, '#FCFDFE');
  base.addColorStop(1.0, '#EEF2F7');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Soft airbrushed warm coral-pink cheek blushes (signature kawaii puffball charm!)
  const paintBlush = (bx: number, by: number, rx: number, ry: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
    g.addColorStop(0.0, 'rgba(255, 162, 182, 0.56)');
    g.addColorStop(0.55, 'rgba(255, 182, 198, 0.26)');
    g.addColorStop(1.0, 'rgba(255, 195, 210, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  paintBlush(W * 0.422, H * 0.59, W * 0.052, H * 0.068);
  paintBlush(W * 0.578, H * 0.59, W * 0.052, H * 0.068);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Warm golden dreamy bokeh orb sprite matching the fairy lights in the reference art. */
function createWarmBokehSprite(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0.0, 'rgba(255, 250, 224, 0.98)');
  g.addColorStop(0.35, 'rgba(255, 224, 152, 0.72)');
  g.addColorStop(0.70, 'rgba(255, 198, 112, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 198, 112, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft luminous hand-rounded cream-gold "Z" glyph for cozy snoring animation. */
function createSnoreZTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle dreamy warm-gold halo behind the Z
  const glow = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.06, size * 0.5, size * 0.5, size * 0.46);
  glow.addColorStop(0.0, 'rgba(255, 242, 206, 0.58)');
  glow.addColorStop(0.55, 'rgba(255, 214, 152, 0.22)');
  glow.addColorStop(1.0, 'rgba(255, 214, 152, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Draw a plump, friendly rounded "Z" path with soft cocoa-caramel rim for high contrast on any theme
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const padX = size * 0.27;
  const padY = size * 0.25;
  const drawZPath = () => {
    ctx.beginPath();
    ctx.moveTo(padX, padY);
    ctx.lineTo(size - padX, padY);
    ctx.lineTo(padX, size - padY);
    ctx.lineTo(size - padX, size - padY);
  };

  // Soft dark warm outline for crisp visibility against bright amber/white backgrounds
  drawZPath();
  ctx.strokeStyle = 'rgba(78, 56, 48, 0.62)';
  ctx.lineWidth = size * 0.165;
  ctx.stroke();

  // Warm cream-white main stroke
  drawZPath();
  const fillGrad = ctx.createLinearGradient(0, padY, 0, size - padY);
  fillGrad.addColorStop(0.0, '#FFFFFF');
  fillGrad.addColorStop(0.6, '#FFF7E8');
  fillGrad.addColorStop(1.0, '#FDE3B8');
  ctx.strokeStyle = fillGrad;
  ctx.lineWidth = size * 0.115;
  ctx.stroke();

  // Delicate glossy highlight ribbon on top bar
  ctx.beginPath();
  ctx.moveTo(padX + size * 0.04, padY - size * 0.015);
  ctx.lineTo(size - padX - size * 0.08, padY - size * 0.015);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = size * 0.025;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft grounded ambient occlusion shadow directly beneath the puffball cat. */
function createCatShadowTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.06, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0.0, 'rgba(28, 34, 48, 0.52)');
  g.addColorStop(0.50, 'rgba(28, 34, 48, 0.24)');
  g.addColorStop(0.80, 'rgba(28, 34, 48, 0.06)');
  g.addColorStop(1.0, 'rgba(28, 34, 48, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

export function createWhiteCatTextures(): WhiteCatTexturePack {
  const eyeMap = createGlossyButtonEyeTexture(512);
  const headBlushMap = createHeadBlushMap(512);
  const bokehSpriteMap = createWarmBokehSprite(128);
  const snoreZMap = createSnoreZTexture(256);
  const catShadowMap = createCatShadowTexture(256);

  return {
    eyeMap,
    headBlushMap,
    bokehSpriteMap,
    snoreZMap,
    catShadowMap,
    dispose() {
      eyeMap.dispose();
      headBlushMap.dispose();
      bokehSpriteMap.dispose();
      snoreZMap.dispose();
      catShadowMap.dispose();
    },
  };
}
