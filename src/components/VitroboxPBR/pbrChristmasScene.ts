/**
 * [INPUT]: depends on three, CABINET_DIMS from pbrCabinetGeometry
 * [OUTPUT]: exports PBRChristmasSceneController, ChristmasSceneInput, createPBRChristmasScene
 * [POS]: 3D Nordic Winter Snowglobe diorama mounted inside VitroboxPBRStage for the `christmas` mode — sculpted snow-flocked fluted spruce tree, spiral champagne micro-fairy lights, blown-glass metallic baubles, rotating 8-point crystal star, matte-luxury wrapped gifts, and interactive shake-reactive 3D snowfall
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';
import { CABINET_DIMS } from './pbrCabinetGeometry';

export interface ChristmasSceneInput {
  visible: boolean;
  isPlaying: boolean;
  bass: number;
  treble: number;
}

export interface PBRChristmasSceneController {
  root: THREE.Group;
  treeHitMesh: THREE.Mesh;
  giftHitMeshes: THREE.Mesh[];
  triggerTreeWave: () => void;
  triggerGiftPop: () => void;
  shakeSnow: (impulse: number) => void;
  update: (dt: number, nowSec: number, input: ChristmasSceneInput) => void;
  dispose: () => void;
}

const FLOOR_Y = -CABINET_DIMS.innerHalfH + 0.012;
const TREE_X = 0.82;
const TREE_Z = -0.30;
const TREE_DEPTH_SCALE = 0.36;

// =========================================================================
// PROCEDURAL SNOWGLOBE CANVAS TEXTURES
// =========================================================================
function createCrystalSnowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const halo = ctx.createRadialGradient(c, c, 2, c, c, c * 0.92);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.28, 'rgba(232, 246, 255, 0.55)');
  halo.addColorStop(0.7, 'rgba(195, 228, 255, 0.12)');
  halo.addColorStop(1, 'rgba(195, 228, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -40);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    for (const [y, len] of [
      [-17, 10],
      [-28, 12],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-len * 0.72, y - len * 0.68);
      ctx.moveTo(0, y);
      ctx.lineTo(len * 0.72, y - len * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftRadialTexture(
  stops: ReadonlyArray<readonly [number, string]>,
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const core = ctx.createRadialGradient(c, c, 0, c, c, c);
  core.addColorStop(0, 'rgba(255, 250, 224, 1)');
  core.addColorStop(0.22, 'rgba(255, 228, 152, 0.85)');
  core.addColorStop(0.55, 'rgba(244, 189, 98, 0.24)');
  core.addColorStop(1, 'rgba(244, 189, 98, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  for (const [angle, len, w] of [
    [0, 86, 5.5],
    [Math.PI / 2, 86, 5.5],
    [Math.PI / 4, 56, 3.2],
    [(3 * Math.PI) / 4, 56, 3.2],
  ] as const) {
    ctx.save();
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(-len, 0, len, 0);
    rg.addColorStop(0, 'rgba(255, 240, 196, 0)');
    rg.addColorStop(0.5, 'rgba(255, 248, 220, 0.82)');
    rg.addColorStop(1, 'rgba(255, 240, 196, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-len, -w / 2, len * 2, w);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// SCULPTED FLUTED NORDIC PINE BOUGH TIER GEOMETRY (WITH VERTEX COLOR AO + FROST)
// =========================================================================
function buildFlutedPineTierGeometry(
  bottomRadius: number,
  topRadius: number,
  height: number,
  lobes: number,
  phaseOffset: number,
  snowTipMix: number,
): THREE.BufferGeometry {
  const radialSegs = Math.max(36, lobes * 6);
  const heightSegs = 10;
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const deepPine = new THREE.Color('#09261b');
  const midSpruce = new THREE.Color('#144732');
  const brightNeedle = new THREE.Color('#25694b');
  const snowFrost = new THREE.Color('#e4eff8');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1); // 0 = bottom fringe, 1 = upper collar
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);

    if (r > 0.0001) {
      const lobeWave = Math.cos(angle * lobes + phaseOffset);
      const subWave = Math.sin(angle * (lobes * 2 + 1) - phaseOffset * 1.4);
      const skirtCurve = Math.pow(1 - t, 0.82); // Gracefully flared pine skirt
      const fluteAmt = 1 + (0.145 * lobeWave + 0.042 * subWave) * (0.28 + 0.72 * skirtCurve);
      const droop = -Math.max(0, lobeWave) * 0.055 * (1 - t);
      const bowFlare = 1 + Math.sin(t * Math.PI) * 0.06;

      const scaleR = fluteAmt * bowFlare;
      pos.setXYZ(i, x * scaleR, y + droop, z * scaleR);

      // Rich organic pine shading: shadowed inner bough crevices -> lush spruce -> snow-frosted outer branch tips
      const crevice = THREE.MathUtils.clamp(lobeWave * 0.5 + 0.5, 0, 1);
      tmpColor.copy(deepPine).lerp(midSpruce, 0.35 + crevice * 0.45 + t * 0.25);
      tmpColor.lerp(brightNeedle, crevice * (1 - t * 0.35) * 0.52);

      // Crisp dusting of Nordic snow near outer branch tips while preserving lush deep emerald-spruce body
      const frostMask =
        THREE.MathUtils.smoothstep(crevice, 0.58, 0.96) *
        (0.24 + 0.76 * Math.pow(1 - Math.abs(t - 0.26), 1.8)) *
        snowTipMix *
        0.72;
      tmpColor.lerp(snowFrost, THREE.MathUtils.clamp(frostMask, 0, 0.62));
    } else {
      tmpColor.copy(deepPine);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a faceted 3D 8-point crystalline Nordic champagne star topper. */
function buildNordicStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const points = 8;
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const isMajor = i % 4 === 0;
    const isOuter = i % 2 === 0;
    const r = isOuter ? (isMajor ? outerR : outerR * 0.72) : innerR;
    const a = (i * Math.PI) / points + Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.7,
    bevelSize: innerR * 0.26,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/** Builds a matte-luxury wrapped gift box with cross satin ribbon and sculpted top bow loops. */
function buildLuxuryGiftBox(
  w: number,
  h: number,
  d: number,
  boxMat: THREE.Material,
  ribbonMat: THREE.Material,
  track: <T extends THREE.BufferGeometry>(g: T) => T,
): { group: THREE.Group; lidGroup: THREE.Group; hitMesh: THREE.Mesh } {
  const group = new THREE.Group();

  const bodyGeo = track(new THREE.BoxGeometry(w, h * 0.82, d));
  const body = new THREE.Mesh(bodyGeo, boxMat);
  body.position.y = h * 0.41;
  group.add(body);

  const ribbonW = Math.min(w, d) * 0.17;
  const bodyRib1 = new THREE.Mesh(track(new THREE.BoxGeometry(ribbonW, h * 0.828, d + 0.008)), ribbonMat);
  bodyRib1.position.y = h * 0.41;
  const bodyRib2 = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.008, h * 0.828, ribbonW)), ribbonMat);
  bodyRib2.position.y = h * 0.41;
  group.add(bodyRib1, bodyRib2);

  // Separate lid group so clicking triggers an adorable lid pop!
  const lidGroup = new THREE.Group();
  lidGroup.position.y = h * 0.82;
  group.add(lidGroup);

  const lidH = h * 0.22;
  const lid = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.022, lidH, d + 0.022)), boxMat);
  lid.position.y = lidH * 0.5;
  lidGroup.add(lid);

  const lidRib1 = new THREE.Mesh(track(new THREE.BoxGeometry(ribbonW * 1.04, lidH + 0.008, d + 0.03)), ribbonMat);
  lidRib1.position.y = lidH * 0.5;
  const lidRib2 = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.03, lidH + 0.008, ribbonW * 1.04)), ribbonMat);
  lidRib2.position.y = lidH * 0.5;
  lidGroup.add(lidRib1, lidRib2);

  // Sculpted double-loop satin bow on top
  const bowGeo = track(new THREE.TorusGeometry(ribbonW * 0.92, ribbonW * 0.24, 10, 18));
  const bowL = new THREE.Mesh(bowGeo, ribbonMat);
  bowL.position.set(-ribbonW * 0.82, lidH + ribbonW * 0.52, 0);
  bowL.rotation.set(0.35, 0.2, 0.55);
  const bowR = new THREE.Mesh(bowGeo, ribbonMat);
  bowR.position.set(ribbonW * 0.82, lidH + ribbonW * 0.52, 0);
  bowR.rotation.set(0.35, -0.2, -0.55);
  const knot = new THREE.Mesh(track(new THREE.SphereGeometry(ribbonW * 0.44, 12, 10)), ribbonMat);
  knot.position.set(0, lidH + ribbonW * 0.28, 0);
  lidGroup.add(bowL, bowR, knot);

  const hitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(w + 0.14, h + 0.18, d + 0.18)),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = h * 0.55;
  hitMesh.userData = { action: 'christmas-gift' };
  group.add(hitMesh);

  return { group, lidGroup, hitMesh };
}

interface FairyLightNode {
  bulb: THREE.Mesh;
  bulbMat: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  heightNorm: number;
  phase: number;
  speed: number;
  baseScale: number;
}

interface SnowflakeParticle {
  sprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spinSpeed: number;
  baseScale: number;
}

interface GiftBurstSpark {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

export function createPBRChristmasScene(): PBRChristmasSceneController {
  const root = new THREE.Group();
  root.visible = false;

  const disposables: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // =========================================================================
  // 1. PROCEDURAL TEXTURES & LUXURY NORDIC MATERIALS
  // =========================================================================
  const crystalSnowTex = createCrystalSnowTexture();
  const softSnowTex = createSoftRadialTexture([
    [0, 'rgba(255, 255, 255, 0.96)'],
    [0.36, 'rgba(232, 244, 255, 0.65)'],
    [0.75, 'rgba(195, 224, 250, 0.16)'],
    [1, 'rgba(195, 224, 250, 0)'],
  ]);
  const warmHaloTex = createSoftRadialTexture([
    [0, 'rgba(255, 248, 222, 1)'],
    [0.24, 'rgba(255, 214, 134, 0.72)'],
    [0.62, 'rgba(236, 166, 74, 0.18)'],
    [1, 'rgba(236, 166, 74, 0)'],
  ]);
  const starFlareTex = createStarFlareTexture();
  const floorGlowTex = createSoftRadialTexture(
    [
      [0, 'rgba(14, 20, 26, 0.72)'],
      [0.36, 'rgba(255, 200, 118, 0.24)'],
      [0.7, 'rgba(240, 182, 92, 0.08)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ],
    256,
  );
  textures.push(crystalSnowTex, softSnowTex, warmHaloTex, starFlareTex, floorGlowTex);

  const pineMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      sheen: 0.85,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color('#cfe6f8'),
      envMapIntensity: 0.72,
    }),
  );

  const snowCapMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eef6fc'),
      roughness: 0.68,
      metalness: 0.02,
      sheen: 1.0,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#ffffff'),
      envMapIntensity: 0.85,
    }),
  );

  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b2418'),
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const brushedGoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e4c27c'),
      emissive: new THREE.Color('#664312'),
      emissiveIntensity: 0.22,
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.6,
    }),
  );

  const baubleBurgundyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#96182d'),
      emissive: new THREE.Color('#3c0711'),
      emissiveIntensity: 0.24,
      metalness: 0.78,
      roughness: 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.9,
    }),
  );

  const baubleGoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e7c77e'),
      emissive: new THREE.Color('#5a3d10'),
      emissiveIntensity: 0.25,
      metalness: 0.90,
      roughness: 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.95,
    }),
  );

  const baublePearlMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f4f0e8'),
      emissive: new THREE.Color('#423d34'),
      emissiveIntensity: 0.14,
      metalness: 0.25,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.45,
      envMapIntensity: 1.65,
    }),
  );

  const starMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fff2c4'),
      emissive: new THREE.Color('#ffca62'),
      emissiveIntensity: 1.15,
      metalness: 0.78,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.8,
    }),
  );

  const wireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cfa862'),
      metalness: 0.85,
      roughness: 0.35,
    }),
  );

  const giftPineMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#163c2e'),
      roughness: 0.72,
      metalness: 0.05,
      sheen: 0.75,
      sheenColor: new THREE.Color('#3c785f'),
    }),
  );

  const giftCreamMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f3ece0'),
      roughness: 0.76,
      metalness: 0.02,
      sheen: 0.65,
      sheenColor: new THREE.Color('#ffffff'),
    }),
  );

  const giftBurgundyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#801729'),
      roughness: 0.70,
      metalness: 0.06,
      sheen: 0.85,
      sheenColor: new THREE.Color('#d44d66'),
    }),
  );

  const ribbonBurgundyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9e1b31'),
      metalness: 0.35,
      roughness: 0.26,
      clearcoat: 0.7,
    }),
  );

  // =========================================================================
  // 2. SCULPTED 3D NORDIC FROSTED SPRUCE CHRISTMAS TREE
  // =========================================================================
  const treeAnchor = new THREE.Group();
  treeAnchor.position.set(TREE_X, FLOOR_Y, TREE_Z);
  root.add(treeAnchor);

  // Warm fireplace/fairy-light floor bounce + grounded shadow disc on glass shelf
  const floorGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: floorGlowTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const floorGlow = new THREE.Mesh(track(new THREE.PlaneGeometry(2.15, 0.95)), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(0, 0.005, 0.04);
  floorGlow.renderOrder = 0.5;
  treeAnchor.add(floorGlow);

  // Sway container rotates tree + ornaments + star together; nested pineDepthGroup compresses only bough Z depth
  const treeSwayPivot = new THREE.Group();
  treeAnchor.add(treeSwayPivot);

  const pineDepthGroup = new THREE.Group();
  pineDepthGroup.scale.set(1, 1, TREE_DEPTH_SCALE);
  treeSwayPivot.add(pineDepthGroup);

  // Brushed brass tree stand collar + cedarwood trunk
  const standPlinth = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 24)), brushedGoldMat);
  standPlinth.position.y = 0.04;
  const standRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.31, 0.022, 12, 28)), brushedGoldMat);
  standRing.rotation.x = Math.PI / 2;
  standRing.position.y = 0.075;
  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.135, 0.38, 16)), trunkMat);
  trunk.position.y = 0.22;
  pineDepthGroup.add(standPlinth, standRing, trunk);

  // 7 stacked fluted Nordic pine tiers + delicate frosted snow-cap rims
  const tierSpecs = [
    { y: 0.56, rBot: 0.78, rTop: 0.34, h: 0.56, lobes: 11, phase: 0.1, snow: 0.72 },
    { y: 0.92, rBot: 0.68, rTop: 0.28, h: 0.52, lobes: 10, phase: 0.65, snow: 0.78 },
    { y: 1.25, rBot: 0.57, rTop: 0.22, h: 0.48, lobes: 9, phase: 1.2, snow: 0.84 },
    { y: 1.55, rBot: 0.46, rTop: 0.16, h: 0.43, lobes: 9, phase: 1.85, snow: 0.88 },
    { y: 1.81, rBot: 0.36, rTop: 0.11, h: 0.38, lobes: 8, phase: 2.4, snow: 0.92 },
    { y: 2.04, rBot: 0.25, rTop: 0.06, h: 0.32, lobes: 7, phase: 3.1, snow: 0.96 },
    { y: 2.23, rBot: 0.15, rTop: 0.008, h: 0.26, lobes: 6, phase: 3.7, snow: 1.0 },
  ];

  for (const spec of tierSpecs) {
    const tierGeo = track(
      buildFlutedPineTierGeometry(spec.rBot, spec.rTop, spec.h, spec.lobes, spec.phase, spec.snow),
    );
    const tierMesh = new THREE.Mesh(tierGeo, pineMat);
    tierMesh.position.y = spec.y;
    pineDepthGroup.add(tierMesh);

    // Sculpted delicate snow-frost rim along the upper-outer shoulder (leaves rich emerald pine visible!)
    const snowCollarGeo = track(
      buildFlutedPineTierGeometry(
        spec.rBot * 0.84,
        spec.rTop * 1.03,
        spec.h * 0.20,
        spec.lobes,
        spec.phase + 0.05,
        1.0,
      ),
    );
    const snowCollar = new THREE.Mesh(snowCollarGeo, snowCapMat);
    snowCollar.position.y = spec.y + spec.h * 0.25;
    pineDepthGroup.add(snowCollar);
  }

  // Helper returning outer pine envelope radius at height y (0.36 .. 2.34)
  const treeRadiusAt = (y: number): number => {
    const u = THREE.MathUtils.clamp((y - 0.32) / 2.04, 0, 1);
    return Math.max(0.05, (1 - Math.pow(u, 0.94)) * 0.78 + 0.03);
  };

  // =========================================================================
  // 3. SPIRAL CHAMPAGNE MICRO-FAIRY LIGHTS + BLOWN-GLASS METALLIC BAUBLES
  // =========================================================================
  const wirePts: THREE.Vector3[] = [];
  const totalTurns = 4.6;
  const wireSteps = 96;
  for (let i = 0; i <= wireSteps; i++) {
    const u = i / wireSteps;
    const y = 0.42 + u * 1.84;
    const r = treeRadiusAt(y) * 0.99;
    const theta = u * Math.PI * 2 * totalTurns - 0.55;
    wirePts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
  }
  const wireCurve = new THREE.CatmullRomCurve3(wirePts);
  const wireMesh = new THREE.Mesh(track(new THREE.TubeGeometry(wireCurve, 120, 0.0085, 6, false)), wireMat);
  pineDepthGroup.add(wireMesh);

  // 42 glowing champagne fairy light bulbs + warm additive halo sprites (attached to treeSwayPivot so they stay spherical AND sway with tree)
  const fairyNodes: FairyLightNode[] = [];
  const bulbGeo = track(new THREE.SphereGeometry(0.024, 10, 8));
  const fairyCount = 42;
  for (let i = 0; i < fairyCount; i++) {
    const u = (i + 0.35) / fairyCount;
    const pt = wireCurve.getPoint(u);
    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#fff5d8'),
        emissive: new THREE.Color(i % 4 === 0 ? '#ffd88a' : '#ffebb8'),
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    );
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(pt.x, pt.y, pt.z * TREE_DEPTH_SCALE + 0.014);
    treeSwayPivot.add(bulb);

    const haloMat = trackMat(
      new THREE.SpriteMaterial({
        map: warmHaloTex,
        color: new THREE.Color(i % 3 === 0 ? '#ffe09b' : '#fff0c4'),
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const halo = new THREE.Sprite(haloMat);
    const baseScale = 0.14 + (i % 3) * 0.032;
    halo.position.copy(bulb.position);
    halo.scale.setScalar(baseScale);
    halo.renderOrder = 4.2;
    treeSwayPivot.add(halo);

    fairyNodes.push({
      bulb,
      bulbMat,
      halo,
      haloMat,
      heightNorm: u,
      phase: i * 1.17 + Math.sin(i * 3.1),
      speed: 2.2 + (i % 5) * 0.45,
      baseScale,
    });
  }

  // 18 blown-glass metallic ornaments placed mostly on the viewer-facing hemisphere (-15deg..195deg)
  const baubleGeo = track(new THREE.SphereGeometry(1, 20, 16));
  const capGeo = track(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 10));
  const baublePalette = [baubleBurgundyMat, baubleGoldMat, baublePearlMat] as const;
  const baubleSpecs: ReadonlyArray<readonly [number, number, number, number]> = [
    // [height y, angle deg (90 = straight +Z front), radius, paletteIdx]
    [0.52, 42, 0.068, 0],
    [0.54, 88, 0.072, 1],
    [0.50, 134, 0.066, 2],
    [0.62, 168, 0.062, 0],
    [0.64, 14, 0.060, 2],
    [0.86, 62, 0.064, 2],
    [0.88, 114, 0.068, 0],
    [0.92, 152, 0.058, 1],
    [0.95, 28, 0.060, 1],
    [1.18, 48, 0.058, 0],
    [1.22, 96, 0.062, 1],
    [1.20, 142, 0.056, 2],
    [1.48, 72, 0.054, 0],
    [1.52, 124, 0.054, 2],
    [1.54, 24, 0.050, 1],
    [1.76, 56, 0.048, 1],
    [1.79, 108, 0.050, 0],
    [2.00, 82, 0.044, 2],
  ];

  for (const [by, deg, r, matIdx] of baubleSpecs) {
    const rad = THREE.MathUtils.degToRad(deg);
    const envR = treeRadiusAt(by) * 0.96;
    const ornament = new THREE.Group();
    ornament.position.set(Math.cos(rad) * envR, by, Math.sin(rad) * envR * TREE_DEPTH_SCALE + 0.025);

    const sphere = new THREE.Mesh(baubleGeo, baublePalette[matIdx]);
    sphere.scale.setScalar(r);
    const cap = new THREE.Mesh(capGeo, brushedGoldMat);
    cap.scale.setScalar(r);
    cap.position.y = r * 1.02;
    ornament.add(sphere, cap);
    treeSwayPivot.add(ornament);
  }

  // =========================================================================
  // 4. CRYSTALLINE 8-POINT CHAMPAGNE STAR TOPPER
  // =========================================================================
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 2.43, 0.01);
  treeSwayPivot.add(starGroup);

  const starMesh = new THREE.Mesh(track(buildNordicStarGeometry(0.19, 0.062, 0.04)), starMat);
  starGroup.add(starMesh);

  const starFlareMat = trackMat(
    new THREE.SpriteMaterial({
      map: starFlareTex,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const starFlare = new THREE.Sprite(starFlareMat);
  starFlare.scale.setScalar(0.68);
  starFlare.position.z = 0.04;
  starFlare.renderOrder = 4.6;
  starGroup.add(starFlare);

  // Subtle local warm point light emanating from the Christmas tree onto nearby snow & white cat fur!
  const treeWarmLight = new THREE.PointLight('#ffcf86', 1.45, 4.6, 1.8);
  treeWarmLight.position.set(0, 1.25, 0.34);
  treeAnchor.add(treeWarmLight);

  // Invisible click collider around the tree silhouette
  const treeHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const treeHitMesh = new THREE.Mesh(track(new THREE.ConeGeometry(0.84, 2.52, 12)), treeHitMat);
  treeHitMesh.position.set(0, 1.28, 0.04);
  treeHitMesh.userData = { action: 'christmas-tree' };
  treeAnchor.add(treeHitMesh);

  // =========================================================================
  // 5. THREE MATTE-LUXURY WRAPPED GIFT BOXES AROUND THE TREE BASE
  // =========================================================================
  const giftHitMeshes: THREE.Mesh[] = [];
  const giftEntries: Array<{
    group: THREE.Group;
    lidGroup: THREE.Group;
    baseY: number;
    baseLidY: number;
    phase: number;
  }> = [];

  const giftConfigs = [
    { x: -0.46, z: 0.16, w: 0.34, h: 0.27, d: 0.22, rotY: 0.22, boxMat: giftBurgundyMat, ribMat: brushedGoldMat },
    { x: 0.36, z: 0.18, w: 0.38, h: 0.24, d: 0.24, rotY: -0.18, boxMat: giftCreamMat, ribMat: ribbonBurgundyMat },
    { x: -0.04, z: 0.22, w: 0.26, h: 0.20, d: 0.19, rotY: 0.08, boxMat: giftPineMat, ribMat: brushedGoldMat },
  ];

  giftConfigs.forEach((cfg, idx) => {
    const gift = buildLuxuryGiftBox(cfg.w, cfg.h, cfg.d, cfg.boxMat, cfg.ribMat, track);
    gift.group.position.set(cfg.x, 0, cfg.z);
    gift.group.rotation.y = cfg.rotY;
    treeAnchor.add(gift.group);
    giftHitMeshes.push(gift.hitMesh);
    materials.push(gift.hitMesh.material as THREE.Material);
    giftEntries.push({
      group: gift.group,
      lidGroup: gift.lidGroup,
      baseY: 0,
      baseLidY: cfg.h * 0.82,
      phase: idx * 0.65,
    });
  });

  // Burst gold sparkle motes emitted when user clicks a gift box!
  const giftSparks: GiftBurstSpark[] = [];
  for (let i = 0; i < 18; i++) {
    const sMat = trackMat(
      new THREE.SpriteMaterial({
        map: i % 2 === 0 ? starFlareTex : warmHaloTex,
        color: new THREE.Color(i % 3 === 0 ? '#fff5d1' : '#ffd27a'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const sp = new THREE.Sprite(sMat);
    sp.visible = false;
    sp.renderOrder = 8.4;
    treeAnchor.add(sp);
    giftSparks.push({
      sprite: sp,
      mat: sMat,
      x: 0,
      y: 0.25,
      z: 0.18,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      baseScale: 0.14 + (i % 4) * 0.045,
    });
  }

  // =========================================================================
  // 6. INTERACTIVE SNOWGLOBE PHYSICS SNOWFALL (~165 DUAL-DEPTH SNOWFLAKES)
  // =========================================================================
  const snowGroup = new THREE.Group();
  root.add(snowGroup);

  const snowCrystalMat = trackMat(
    new THREE.SpriteMaterial({
      map: crystalSnowTex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.NormalBlending,
      depthWrite: false,
    }),
  );

  const snowSoftMat = trackMat(
    new THREE.SpriteMaterial({
      map: softSnowTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const snowBoundsX = CABINET_DIMS.innerHalfW - 0.16;
  const snowBoundsY = CABINET_DIMS.innerHalfH - 0.12;
  const snowflakes: SnowflakeParticle[] = [];
  const totalFlakes = 164;

  for (let i = 0; i < totalFlakes; i++) {
    const isHeroCrystal = i < 38;
    const isNearLayer = i < 76;
    const sprite = new THREE.Sprite(isHeroCrystal ? snowCrystalMat : snowSoftMat);
    const x = (Math.random() * 2 - 1) * snowBoundsX;
    const y = (Math.random() * 2 - 1) * snowBoundsY;
    const z = isNearLayer ? 0.06 + Math.random() * 0.34 : -0.44 + Math.random() * 0.44;
    const baseScale = isHeroCrystal
      ? 0.095 + Math.random() * 0.065
      : isNearLayer
      ? 0.062 + Math.random() * 0.048
      : 0.036 + Math.random() * 0.036;

    sprite.position.set(x, y, z);
    sprite.scale.setScalar(baseScale);
    sprite.renderOrder = isNearLayer ? 8.2 : 1.4;
    snowGroup.add(sprite);

    snowflakes.push({
      sprite,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      fallSpeed: isHeroCrystal ? 0.24 + Math.random() * 0.14 : 0.16 + Math.random() * 0.20,
      swayAmp: 0.12 + Math.random() * 0.22,
      swayFreq: 0.65 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 1.4,
      baseScale,
    });
  }

  // =========================================================================
  // 7. INTERACTIVE ANIMATION STATE (TREE WAVE, GIFT POP, SNOWGLOBE SHAKE)
  // =========================================================================
  const fx = {
    waveTime: -1, // 0..1.45s ascending gold sparkle wave along fairy lights
    treeSwayVel: 0,
    treeSwayAngle: 0,
    giftPopTime: -1, // 0..1.1s elastic bounce & lid pop
    swirlEnergy: 0,
  };

  const triggerTreeWave = () => {
    fx.waveTime = 0;
    fx.treeSwayVel += 0.34;
    shakeSnow(0.65);
  };

  const triggerGiftPop = () => {
    fx.giftPopTime = 0;
    fx.treeSwayVel -= 0.18;
    shakeSnow(0.5);
    for (let i = 0; i < giftSparks.length; i++) {
      const sp = giftSparks[i];
      const ang = (i / giftSparks.length) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.55 + Math.random() * 0.95;
      sp.x = (Math.random() - 0.5) * 0.72;
      sp.y = 0.24 + Math.random() * 0.08;
      sp.z = 0.20 + Math.random() * 0.08;
      sp.vx = Math.cos(ang) * spd * 0.9;
      sp.vy = 1.05 + Math.random() * 1.15;
      sp.vz = (Math.random() - 0.4) * 0.35;
      sp.maxLife = 0.85 + Math.random() * 0.55;
      sp.life = sp.maxLife;
      sp.sprite.visible = true;
    }
  };

  const shakeSnow = (impulse: number) => {
    const power = THREE.MathUtils.clamp(impulse, 0.1, 1.5);
    fx.swirlEnergy = Math.min(2.2, fx.swirlEnergy + power);
    for (const f of snowflakes) {
      const radialAngle = Math.atan2(f.y, f.x) + (Math.random() - 0.5) * 1.2;
      const kick = power * (0.6 + Math.random() * 1.1);
      // Upward snowglobe swirl + gentle tangential whirl
      f.vx += (-Math.sin(radialAngle) * 0.75 + (Math.random() - 0.5) * 0.9) * kick;
      f.vy += (0.55 + Math.random() * 0.95) * kick;
      f.vz += (Math.random() - 0.5) * 0.22 * kick;
    }
  };

  // =========================================================================
  // 8. 60FPS ANIMATION UPDATE LOOP
  // =========================================================================
  const update = (dt: number, nowSec: number, input: ChristmasSceneInput) => {
    root.visible = input.visible;
    if (!input.visible) return;

    const { isPlaying, bass, treble } = input;
    // Last Christmas groove = 108 BPM
    const beatRad = (nowSec * 108 * Math.PI * 2) / 60;
    const synthPulse = isPlaying ? Math.pow(Math.max(0, Math.sin(beatRad)), 2.2) : 0;
    const groove = isPlaying ? Math.max(bass, synthPulse * 0.48) : 0;
    const shimmer = isPlaying ? Math.max(treble, Math.pow(Math.max(0, Math.sin(beatRad * 2 + 0.7)), 3) * 0.45) : 0;

    // 1. Tree elastic gentle sway (from clicks or music groove)
    const swayAccel = -fx.treeSwayAngle * 38 - fx.treeSwayVel * 5.8;
    fx.treeSwayVel += swayAccel * dt;
    fx.treeSwayAngle += fx.treeSwayVel * dt;
    treeSwayPivot.rotation.z = fx.treeSwayAngle + Math.sin(nowSec * 1.1) * 0.008;

    // 2. Ascending golden sparkle wave + sleigh-bell fairy light twinkle
    let waveFront = -1;
    if (fx.waveTime >= 0) {
      fx.waveTime += dt;
      waveFront = fx.waveTime / 1.15;
      if (fx.waveTime > 1.55) fx.waveTime = -1;
    }

    for (const node of fairyNodes) {
      const baseTwinkle = 0.58 + 0.42 * Math.sin(nowSec * node.speed + node.phase);
      const waveBoost =
        waveFront >= 0 ? Math.exp(-Math.pow((node.heightNorm - waveFront) * 5.4, 2)) * 2.2 : 0;
      const intensity = 0.75 + baseTwinkle * 0.85 + shimmer * 0.75 + waveBoost;

      node.bulbMat.emissiveIntensity = intensity;
      node.haloMat.opacity = THREE.MathUtils.clamp(0.32 + baseTwinkle * 0.36 + shimmer * 0.25 + waveBoost * 0.4, 0.2, 1);
      const s = node.baseScale * (0.82 + baseTwinkle * 0.32 + shimmer * 0.22 + waveBoost * 0.55);
      node.halo.scale.setScalar(s);
    }

    // 3. Crystalline 8-point Star Topper pulse & stately sway
    const starBoost = waveFront >= 0.75 ? Math.exp(-Math.pow((waveFront - 1.0) * 4.5, 2)) * 1.4 : 0;
    starMesh.rotation.y = Math.sin(nowSec * 0.9) * 0.32;
    starMesh.rotation.z = Math.sin(nowSec * 1.4) * 0.04;
    starMat.emissiveIntensity = 1.05 + groove * 0.75 + starBoost;
    starFlare.scale.setScalar(0.64 + groove * 0.22 + Math.sin(nowSec * 2.6) * 0.05 + starBoost * 0.35);
    starFlareMat.opacity = THREE.MathUtils.clamp(0.76 + groove * 0.2 + starBoost * 0.2, 0.65, 1);
    treeWarmLight.intensity = 1.35 + groove * 0.65 + (waveFront >= 0 ? 0.55 : 0);

    // 4. Luxury Gift Box bounce & lid-pop interaction + gold star motes
    if (fx.giftPopTime >= 0) {
      fx.giftPopTime += dt;
      if (fx.giftPopTime > 1.05) fx.giftPopTime = -1;
    }
    for (const g of giftEntries) {
      if (fx.giftPopTime >= 0) {
        const t = Math.max(0, fx.giftPopTime - g.phase * 0.06);
        const bounce = Math.sin(t * Math.PI * 3.5) * Math.exp(-t * 4.2);
        const hop = Math.max(0, Math.sin(Math.min(1, t * 2.4) * Math.PI)) * 0.14;
        g.group.position.y = g.baseY + hop;
        g.group.scale.set(1 - bounce * 0.12, 1 + bounce * 0.18, 1 - bounce * 0.12);
        g.lidGroup.position.y = g.baseLidY + Math.max(0, bounce) * 0.14;
        g.lidGroup.rotation.z = bounce * 0.28;
      } else {
        g.group.position.y = g.baseY;
        g.group.scale.set(1, 1 + groove * 0.025, 1);
        g.lidGroup.position.y = g.baseLidY;
        g.lidGroup.rotation.z = 0;
      }
    }

    for (const sp of giftSparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.sprite.visible = false;
        continue;
      }
      sp.vy -= 1.85 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      const ratio = sp.life / sp.maxLife;
      sp.sprite.position.set(sp.x, sp.y, sp.z);
      sp.sprite.scale.setScalar(sp.baseScale * (0.4 + ratio * 0.9));
      sp.mat.opacity = Math.min(1, ratio * 1.4);
    }

    // 5. Interactive 3D Snowglobe Snowfall Physics
    fx.swirlEnergy = Math.max(0, fx.swirlEnergy - dt * 0.72);
    const windX = Math.sin(nowSec * 0.38) * 0.14 + groove * 0.08;
    const damp = Math.exp(-dt * 2.1);

    for (const f of snowflakes) {
      f.vx *= damp;
      f.vy *= damp;
      f.vz *= damp;

      // Gentle circular snowglobe eddy when recently shaken
      if (fx.swirlEnergy > 0.02) {
        f.vx += -f.y * 0.18 * fx.swirlEnergy * dt;
        f.vy += f.x * 0.08 * fx.swirlEnergy * dt;
      }

      const driftX = windX + Math.sin(nowSec * f.swayFreq + f.phase) * f.swayAmp;
      const fallY = -f.fallSpeed * (isPlaying ? 1.05 + groove * 0.22 : 0.78);

      f.x += (driftX + f.vx) * dt;
      f.y += (fallY + f.vy) * dt;
      f.z = THREE.MathUtils.clamp(f.z + f.vz * dt, -0.46, 0.42);

      // Wrap cleanly inside the optical glass cavity walls
      if (f.y < -snowBoundsY) {
        f.y = snowBoundsY;
        f.x = (Math.random() * 2 - 1) * snowBoundsX;
        f.vy = 0;
      } else if (f.y > snowBoundsY + 0.15) {
        f.y = snowBoundsY;
        f.vy *= -0.35;
      }
      if (f.x < -snowBoundsX) f.x = snowBoundsX;
      else if (f.x > snowBoundsX) f.x = -snowBoundsX;

      f.sprite.position.set(f.x, f.y, f.z);
      const twinkle = 0.86 + 0.18 * Math.sin(nowSec * 2.4 + f.phase);
      f.sprite.scale.setScalar(f.baseScale * twinkle);
    }
    snowCrystalMat.rotation = Math.sin(nowSec * 0.35) * 0.45;
  };

  return {
    root,
    treeHitMesh,
    giftHitMeshes,
    triggerTreeWave,
    triggerGiftPop,
    shakeSnow,
    update,
    dispose() {
      disposables.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
      textures.forEach(t => t.dispose());
    },
  };
}
