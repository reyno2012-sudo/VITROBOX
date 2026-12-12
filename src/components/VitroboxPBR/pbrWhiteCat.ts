/**
 * [INPUT]: depends on three, CABINET_DIMS from pbrCabinetGeometry, createWhiteCatTextures from pbrWhiteCatTextures
 * [OUTPUT]: exports PBRWhiteCatController, createPBRWhiteCat
 * [POS]: true 3D volumetric 6-shell fluffy snow-white mochi puffball cat (<= 2/3 height, ~0.88 units) inspired by the user's kawaii puffball cats — featuring backlit cotton-fur shells, rosy blushes, glossy glass-button eyes, 5 active mimetic states, optional plush burgundy Santa hat in christmas mode, plus pause-triggered leap into the bottom-right transparent speaker bore to curl up and snore with a translucent snore bubble and floating Zzz sprites
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';
import { CABINET_DIMS } from './pbrCabinetGeometry';
import { createWhiteCatTextures } from './pbrWhiteCatTextures';

/** Under-damped elastic mochi spring for bouncy, silky, non-stiff animation. */
class Spring {
  pos: number;
  vel = 0;
  readonly stiffness: number;
  readonly damping: number;

  constructor(initial: number, stiffness: number, damping: number) {
    this.pos = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target: number, dt: number): number {
    const accel = (target - this.pos) * this.stiffness - this.vel * this.damping;
    this.vel += accel * dt;
    this.pos += this.vel * dt;
    return this.pos;
  }
}

export interface CatUpdateInput {
  isPlaying: boolean;
  bass: number;
  bpm?: number;
  visible: boolean;
  showSpeakers?: boolean;
  christmasHat?: boolean;
}

export interface PBRWhiteCatController {
  root: THREE.Group;
  catHitObjects: THREE.Object3D[];
  floorHitMesh: THREE.Mesh;
  setPointerTarget: (localX: number, localY: number, active: boolean, hoveringCat: boolean) => void;
  triggerCatInteract: () => void;
  spawnBubbleAt: (localX: number, localY?: number, isLure?: boolean) => void;
  update: (dt: number, nowSec: number, input: CatUpdateInput) => void;
  dispose: () => void;
}

const CORRIDOR_MIN_X = -2.92;
const CORRIDOR_MAX_X = 0.98;
const FLOOR_Y = -CABINET_DIMS.innerHalfH + 0.012;
const CAT_Z = 0.05;

// Pause-time cozy speaker nest coordinates derived directly from bottom-right woofer bore CAD geometry
const SPEAKER_LAUNCH_X = CABINET_DIMS.wooferBR.x - CABINET_DIMS.wooferBR.r - 0.30;
const SPEAKER_REST_X = CABINET_DIMS.wooferBR.x;
const SPEAKER_REST_Y = CABINET_DIMS.wooferBR.y - CABINET_DIMS.wooferBR.r * 0.545 - FLOOR_Y;
const SPEAKER_REST_Z = 0.11; // world Z = 0.16: nestled inside copper bore, strictly behind concave diaphragm (Z >= 0.454)
const SPEAKER_NAP_SCALE = 0.84;

// =========================================================================
// VOLUMETRIC MULTI-SHELL FLUFFY BACKLIT SNOW-WHITE FUR SHADER
// =========================================================================
const FUR_SHELL_VERTEX = /* glsl */ `
  uniform float uShellHeight;
  uniform float uFurLength;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec3 n = normalize(normal);
    // Subtle micro-flutter & soft gravity droop on outer cotton-fur tips
    float droop = uShellHeight * uShellHeight * 0.012;
    float sway = sin(uTime * 2.4 + position.x * 9.0 + position.y * 7.0) * 0.003 * uShellHeight;
    vec3 displaced = position + n * (uShellHeight * uFurLength) + vec3(sway, -droop, 0.0);

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * n);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FUR_SHELL_FRAGMENT = /* glsl */ `
  uniform float uShellHeight;
  uniform float uDensity;
  uniform float uFaceClear;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float rim = pow(1.0 - ndv, 1.75);

    // High-density procedural micro-hair cells tapering smoothly toward outer cotton tips
    vec2 gridUv = vUv * vec2(uDensity * 1.85, uDensity);
    vec2 cellId = floor(gridUv);
    vec2 cellLocal = fract(gridUv) - 0.5;

    float rnd = hash21(cellId);
    vec2 jitter = vec2(hash21(cellId + 19.3) - 0.5, hash21(cellId + 73.1) - 0.5) * 0.34;
    float dist = length(cellLocal - jitter);

    // Individual hair strand height variation + tapering cone thickness
    float strandMaxH = 0.42 + rnd * 0.58;
    float taperR = max(0.0, (1.0 - uShellHeight / strandMaxH) * 0.46);

    // Keep silhouette rim extra plush & fuzzy like backlit angora cotton!
    float mask = 1.0 - smoothstep(taperR * 0.45, taperR + 0.06 + rim * 0.14, dist);
    if (mask < 0.04) discard;

    // Keep central eyes/nose/mouth razor-clear while preserving full fluffy cotton halo everywhere else
    float faceKeep = 1.0;
    if (uFaceClear > 0.5 && vLocalPos.z > 0.12) {
      float fDist = length(vec2(vLocalPos.x / 0.185, (vLocalPos.y + 0.025) / 0.12));
      faceKeep = smoothstep(0.68, 1.18, fDist);
    }

    // Soft studio overhead lighting + warm-ivory backlit cotton rim glow
    vec3 keyDir = normalize(vec3(-0.32, 0.72, 0.62));
    float diff = dot(N, keyDir) * 0.5 + 0.5;
    float ao = mix(0.84, 1.0, uShellHeight);

    vec3 shadowTint = vec3(0.85, 0.89, 0.94);
    vec3 litWhite = vec3(1.0, 0.996, 0.99);
    vec3 col = mix(shadowTint, litWhite, smoothstep(0.12, 0.88, diff)) * ao;
    col = mix(col, vec3(1.0, 0.998, 0.992), rim * 0.88);

    float alpha = mask * faceKeep * (0.24 + rim * 0.68) * (1.0 - uShellHeight * 0.44);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
  }
`;

/** Wraps any rounded plush mesh geometry with 6 concentric volumetric cotton-fur shells. */
function attachVolumetricFurShells(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  furLength: number,
  density: number,
  shellMats: THREE.ShaderMaterial[],
  faceClear = false,
) {
  const layers = 6;
  for (let i = 1; i <= layers; i++) {
    const h = i / layers;
    const mat = new THREE.ShaderMaterial({
      vertexShader: FUR_SHELL_VERTEX,
      fragmentShader: FUR_SHELL_FRAGMENT,
      uniforms: {
        uShellHeight: { value: h },
        uFurLength: { value: furLength },
        uDensity: { value: density },
        uFaceClear: { value: faceClear ? 1.0 : 0.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const shell = new THREE.Mesh(geo, mat);
    shell.renderOrder = 2 + i * 0.1;
    parent.add(shell);
    shellMats.push(mat);
  }
}

/** Builds a cute tiny plush puffball ear (snow-white fuzzy outer + warm coral-pink hollow). */
function buildMiniPlushEar(
  coreMat: THREE.Material,
  pinkMat: THREE.Material,
  shellMats: THREE.ShaderMaterial[],
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const ear = new THREE.Group();

  const outerGeo = track(new THREE.ConeGeometry(0.072, 0.135, 16));
  outerGeo.scale(1.05, 1.0, 0.56);
  outerGeo.translate(0, 0.052, 0);
  ear.add(new THREE.Mesh(outerGeo, coreMat));
  attachVolumetricFurShells(ear, outerGeo, 0.022, 42, shellMats);

  const innerGeo = track(new THREE.ConeGeometry(0.044, 0.088, 14));
  innerGeo.scale(1.0, 1.0, 0.34);
  innerGeo.translate(0, 0.046, 0.022);
  ear.add(new THREE.Mesh(innerGeo, pinkMat));

  return ear;
}

/** Builds a glossy translucent pearlescent 3D `?` question mark directly from the reference image! */
function buildPearlQuestionMark(
  pearlMat: THREE.Material,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const qGroup = new THREE.Group();

  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.055, 0.145, 0),
    new THREE.Vector3(-0.042, 0.195, 0),
    new THREE.Vector3(0.015, 0.210, 0),
    new THREE.Vector3(0.062, 0.178, 0),
    new THREE.Vector3(0.052, 0.125, 0),
    new THREE.Vector3(0.008, 0.095, 0),
    new THREE.Vector3(0.002, 0.058, 0),
  ]);
  const hookGeo = track(new THREE.TubeGeometry(hookCurve, 20, 0.022, 12, false));
  const hook = new THREE.Mesh(hookGeo, pearlMat);
  hook.renderOrder = 7;
  qGroup.add(hook);

  const dotGeo = track(new THREE.SphereGeometry(0.024, 14, 12));
  const dot = new THREE.Mesh(dotGeo, pearlMat);
  dot.position.set(0.002, 0.012, 0);
  dot.renderOrder = 7;
  qGroup.add(dot);

  return qGroup;
}

/** Builds a gracefully curved conical Santa hat geometry tapering along a drooping spine curve. */
function buildCurvedSantaConeGeo(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  radialSegs: number,
  baseRadius: number,
  tipRadius: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, pt);
    // Gentle plush bell taper from wide cuff to cute narrow tip
    const r = THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(t, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      v.copy(pt)
        .addScaledVector(N, cosT * r)
        .addScaledVector(B, sinT * r);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface BokehMote {
  sprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  vy: number;
  baseScale: number;
  phase: number;
}

export function createPBRWhiteCat(): PBRWhiteCatController {
  const root = new THREE.Group();
  root.position.set(0, FLOOR_Y, CAT_Z);

  const disposables: THREE.BufferGeometry[] = [];
  const shellMats: THREE.ShaderMaterial[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const textures = createWhiteCatTextures();

  // =========================================================================
  // 1. PURE SNOW-WHITE COTTON MOCHI MATERIALS
  // =========================================================================
  const bodyCoreMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fbfcfe'),
    roughness: 0.90,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.46,
  });

  const headCoreMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.headBlushMap,
    roughness: 0.89,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.48,
  });

  const pinkMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f7a8b8'),
    emissive: new THREE.Color('#f28fa4'),
    emissiveIntensity: 0.14,
    roughness: 0.52,
    sheen: 0.6,
    sheenColor: new THREE.Color('#ffe4ea'),
  });

  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f38a9e'),
    roughness: 0.28,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: textures.eyeMap,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.7,
  });

  const lineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#47353d'),
    roughness: 0.5,
  });

  const mouthCavMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b2636'),
    roughness: 0.8,
  });

  const blushSoftMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff9db4'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const whiskerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eef2f8'),
    emissive: new THREE.Color('#dce4ef'),
    emissiveIntensity: 0.2,
    roughness: 0.4,
  });

  const pearlQMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f7dfb4'),
    emissive: new THREE.Color('#e3b464'),
    emissiveIntensity: 0.34,
    roughness: 0.12,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.72,
    iridescenceIOR: 1.38,
    transparent: true,
    opacity: 0.94,
    envMapIntensity: 2.0,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.catShadowMap,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  // Translucent sky-aqua iridescent snore bubble (鼻涕泡 / 呼噜泡泡) — complementary cool tint pops against warm amber speaker glow
  const snoreBubbleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#9edfff'),
    emissive: new THREE.Color('#5ec8ff'),
    emissiveIntensity: 0.34,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 1.0,
    iridescenceIOR: 1.38,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    envMapIntensity: 2.4,
  });

  const snoreSpecMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });

  // Plush burgundy-crimson knit velvet material for the optional Christmas mini Santa hat
  const santaVelvetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#a6182e'),
    emissive: new THREE.Color('#420610'),
    emissiveIntensity: 0.24,
    roughness: 0.84,
    metalness: 0.02,
    sheen: 1.0,
    sheenRoughness: 0.44,
    sheenColor: new THREE.Color('#ff8aa0'),
    envMapIntensity: 0.65,
  });

  // =========================================================================
  // 2. SNOW-WHITE MOCHI PUFFBALL CAT RIG (Compact Height ~0.88 units <= 2/3!)
  // =========================================================================
  const catMover = new THREE.Group();
  catMover.position.set(-0.78, 0, 0);
  root.add(catMover);

  // Grounded soft ambient shadow right on the glass shelf
  const shadowGeo = track(new THREE.PlaneGeometry(0.86, 0.72));
  const groundShadow = new THREE.Mesh(shadowGeo, shadowMat);
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.set(0, 0.006, 0.0);
  catMover.add(groundShadow);

  const catBounceAnchor = new THREE.Group();
  catMover.add(catBounceAnchor);

  const mochiBodyPivot = new THREE.Group();
  mochiBodyPivot.position.set(0, 0.23, 0);
  catBounceAnchor.add(mochiBodyPivot);

  // 2a. Plump Marshmallow Mochi Lower Body (wrapped in 6 volumetric cotton-fur shells!)
  const torsoGeo = track(new THREE.SphereGeometry(0.245, 32, 24));
  torsoGeo.scale(1.12, 0.94, 1.02);
  const torsoMesh = new THREE.Mesh(torsoGeo, bodyCoreMat);
  mochiBodyPivot.add(torsoMesh);
  attachVolumetricFurShells(mochiBodyPivot, torsoGeo, 0.052, 68, shellMats);

  // Tiny stubby cute grounded little feet peeking underneath (exact bottom-left/bottom-right look!)
  const footGeo = track(new THREE.SphereGeometry(0.058, 16, 12));
  footGeo.scale(1.12, 0.68, 1.38);
  const footL = new THREE.Mesh(footGeo, bodyCoreMat);
  footL.position.set(-0.135, -0.205, 0.095);
  footL.rotation.y = 0.20;
  const footR = new THREE.Mesh(footGeo, bodyCoreMat);
  footR.position.set(0.135, -0.205, 0.095);
  footR.rotation.y = -0.20;
  mochiBodyPivot.add(footL, footR);

  // Cute tiny plush pom-pom tail bobbing behind
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.09, -0.24);
  mochiBodyPivot.add(tailPivot);
  const tailGeo = track(new THREE.SphereGeometry(0.088, 18, 14));
  tailGeo.scale(0.95, 1.0, 1.35);
  tailGeo.translate(0, 0.02, -0.05);
  tailPivot.add(new THREE.Mesh(tailGeo, bodyCoreMat));
  attachVolumetricFurShells(tailPivot, tailGeo, 0.036, 48, shellMats);

  // 2b. Two Stubby Plush White Mittens / Paws (Clasps excitedly under chin in claspJoy, waves in bigLaugh!)
  const buildMittenPaw = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.20, 0.09, 0.145);

    const armGeo = track(new THREE.CapsuleGeometry(0.066, 0.095, 10, 18));
    armGeo.translate(0, -0.045, 0);
    const armMesh = new THREE.Mesh(armGeo, bodyCoreMat);
    pivot.add(armMesh);
    attachVolumetricFurShells(pivot, armGeo, 0.028, 44, shellMats);

    // Subtle soft pale-pink bean pad tucked on the palm side
    const padGeo = track(new THREE.SphereGeometry(0.026, 10, 8));
    padGeo.scale(1.0, 0.85, 0.42);
    const pad = new THREE.Mesh(padGeo, pinkMat);
    pad.position.set(-side * 0.012, -0.095, 0.052);
    pivot.add(pad);

    return pivot;
  };
  const pawL = buildMittenPaw(-1);
  const pawR = buildMittenPaw(1);
  mochiBodyPivot.add(pawL, pawR);

  // 2c. Ultra-Fluffy Round Snow-White Mochi Head (Seamless plush cloud!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.255, 0.02);
  mochiBodyPivot.add(headPivot);

  const headCenter = new THREE.Group();
  headCenter.position.set(0, 0.115, 0);
  headPivot.add(headCenter);

  const headGeo = track(new THREE.SphereGeometry(0.275, 36, 28));
  headGeo.scale(1.16, 0.94, 0.98);
  // Rotate core head Y by -PI/2 so equirectangular rosy cheek blushes at u=0.5 face straight +Z!
  const headMesh = new THREE.Mesh(headGeo, headCoreMat);
  headMesh.rotation.y = -Math.PI / 2;
  headCenter.add(headMesh);
  attachVolumetricFurShells(headCenter, headGeo, 0.062, 74, shellMats, true);

  // Soft extra cheek puff cushions for chubby rosy smile bounce
  const cheekBlushGeo = track(new THREE.CircleGeometry(0.058, 20));
  const blushL = new THREE.Mesh(cheekBlushGeo, blushSoftMat);
  blushL.position.set(-0.185, -0.065, 0.228);
  blushL.rotation.y = -0.52;
  const blushR = new THREE.Mesh(cheekBlushGeo, blushSoftMat);
  blushR.position.set(0.185, -0.065, 0.228);
  blushR.rotation.y = 0.52;
  headCenter.add(blushL, blushR);

  // 2d. Cute Tiny Perched Triangular Ears (matching exact small-ear puffball ratio!)
  const earLPivot = new THREE.Group();
  earLPivot.position.set(-0.195, 0.185, 0.01);
  earLPivot.rotation.set(0.06, -0.18, 0.42);
  earLPivot.add(buildMiniPlushEar(bodyCoreMat, pinkMat, shellMats, disposables));
  headCenter.add(earLPivot);

  const earRPivot = new THREE.Group();
  earRPivot.position.set(0.195, 0.185, 0.01);
  earRPivot.rotation.set(0.06, 0.18, -0.42);
  earRPivot.add(buildMiniPlushEar(bodyCoreMat, pinkMat, shellMats, disposables));
  headCenter.add(earRPivot);

  // 2d-xmas. Optional Mini Plush Burgundy Santa Hat (strictly visible ONLY in christmas mode!)
  // Perched jauntily between the two pink ears so both ears stay adorably visible.
  const santaHatGroup = new THREE.Group();
  santaHatGroup.position.set(0.0, 0.228, 0.014);
  santaHatGroup.rotation.set(-0.08, 0, -0.15);
  santaHatGroup.visible = false;
  headCenter.add(santaHatGroup);

  const hatCuffGeo = track(new THREE.TorusGeometry(0.132, 0.040, 14, 28));
  hatCuffGeo.rotateX(Math.PI / 2);
  hatCuffGeo.scale(1.06, 0.92, 0.96);
  santaHatGroup.add(new THREE.Mesh(hatCuffGeo, bodyCoreMat));
  attachVolumetricFurShells(santaHatGroup, hatCuffGeo, 0.024, 48, shellMats);

  const hatConeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.012, 0.0),
    new THREE.Vector3(0.014, 0.115, -0.008),
    new THREE.Vector3(0.068, 0.198, -0.014),
    new THREE.Vector3(0.152, 0.205, -0.005),
    new THREE.Vector3(0.214, 0.138, 0.014),
  ]);
  const hatConeGeo = track(buildCurvedSantaConeGeo(hatConeCurve, 22, 20, 0.132, 0.016));
  const hatConeMesh = new THREE.Mesh(hatConeGeo, santaVelvetMat);
  santaHatGroup.add(hatConeMesh);

  const santaPomPivot = new THREE.Group();
  santaPomPivot.position.set(0.218, 0.128, 0.016);
  santaHatGroup.add(santaPomPivot);
  const pomGeo = track(new THREE.SphereGeometry(0.048, 18, 14));
  santaPomPivot.add(new THREE.Mesh(pomGeo, bodyCoreMat));
  attachVolumetricFurShells(santaPomPivot, pomGeo, 0.024, 44, shellMats);

  // 2e. Iconic Glossy Dark Button Eyes + Cute Expressive Brows + Cozy Closed Squint (-  -)
  const eyeGroupOpen = new THREE.Group();
  headCenter.add(eyeGroupOpen);

  const eyeRadius = 0.056;
  const eyeGeo = track(new THREE.SphereGeometry(eyeRadius, 28, 22));
  const eyeLPivot = new THREE.Group();
  eyeLPivot.position.set(-0.105, -0.008, 0.246);
  const eyeLMesh = new THREE.Mesh(eyeGeo, eyeMat);
  eyeLMesh.rotation.y = -Math.PI / 2;
  eyeLPivot.add(eyeLMesh);

  const eyeRPivot = new THREE.Group();
  eyeRPivot.position.set(0.105, -0.008, 0.246);
  const eyeRMesh = new THREE.Mesh(eyeGeo, eyeMat);
  eyeRMesh.rotation.y = -Math.PI / 2;
  eyeRPivot.add(eyeRMesh);
  eyeGroupOpen.add(eyeLPivot, eyeRPivot);

  // Tiny adorable floating horizontal puzzled eyebrows (exact top-left puffball detail!)
  const browGeo = track(new THREE.CapsuleGeometry(0.0065, 0.028, 6, 8));
  browGeo.rotateZ(Math.PI / 2);
  const browL = new THREE.Mesh(browGeo, lineMat);
  browL.position.set(-0.102, 0.095, 0.258);
  const browR = new THREE.Mesh(browGeo, lineMat);
  browR.position.set(0.102, 0.095, 0.258);
  const browGroup = new THREE.Group();
  browGroup.add(browL, browR);
  headCenter.add(browGroup);

  // Cozy closed-eye squint lines (-   - from bottom-left marshmallow cat!)
  const eyeGroupSquint = new THREE.Group();
  eyeGroupSquint.visible = false;
  headCenter.add(eyeGroupSquint);

  const squintL = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.148, -0.004, 0.278),
    new THREE.Vector3(-0.105, -0.015, 0.296),
    new THREE.Vector3(-0.062, -0.003, 0.288),
  );
  const squintR = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.062, -0.003, 0.288),
    new THREE.Vector3(0.105, -0.015, 0.296),
    new THREE.Vector3(0.148, -0.004, 0.278),
  );
  eyeGroupSquint.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(squintL, 10, 0.0076, 6, false)), lineMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(squintR, 10, 0.0076, 6, false)), lineMat),
  );

  // Peaceful downward-curved sleeping eyelids (◡  ◡) used during deep speaker-bore snoring naps
  const eyeGroupSleep = new THREE.Group();
  eyeGroupSleep.visible = false;
  headCenter.add(eyeGroupSleep);

  const sleepL = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.146, 0.002, 0.278),
    new THREE.Vector3(-0.105, -0.032, 0.298),
    new THREE.Vector3(-0.064, 0.002, 0.288),
  );
  const sleepR = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.064, 0.002, 0.288),
    new THREE.Vector3(0.105, -0.032, 0.298),
    new THREE.Vector3(0.146, 0.002, 0.278),
  );
  eyeGroupSleep.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(sleepL, 12, 0.0076, 6, false)), lineMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(sleepR, 12, 0.0076, 6, false)), lineMat),
  );

  // 2f. Tiny Coral-Pink Nose & 3 Switchable Mimetic Mouths (:3 / ◡ω◡ / :D open happy smile!)
  const noseGeo = track(new THREE.SphereGeometry(0.022, 16, 12));
  noseGeo.scale(1.22, 0.78, 0.85);
  const noseMesh = new THREE.Mesh(noseGeo, noseMat);
  noseMesh.position.set(0, -0.044, 0.288);
  headCenter.add(noseMesh);

  // Mouth A: Sweet dainty :3 smile (curious / bottom-right puffball)
  const mouthCalm = new THREE.Group();
  mouthCalm.position.set(0, -0.064, 0.280);
  headCenter.add(mouthCalm);
  const mCL = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.052, -0.006, -0.006),
    new THREE.Vector3(-0.024, -0.026, 0.006),
    new THREE.Vector3(0, -0.002, 0.009),
  );
  const mCR = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.002, 0.009),
    new THREE.Vector3(0.024, -0.026, 0.006),
    new THREE.Vector3(0.052, -0.006, -0.006),
  );
  const mStem = new THREE.LineCurve3(new THREE.Vector3(0, 0.016, 0.008), new THREE.Vector3(0, -0.002, 0.009));
  mouthCalm.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(mCL, 10, 0.0055, 6, false)), lineMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(mCR, 10, 0.0055, 6, false)), lineMat),
    new THREE.Mesh(track(new THREE.TubeGeometry(mStem, 4, 0.0045, 6, false)), lineMat),
  );

  // Mouth B: Wide cozy wiggly -ω- smile (bottom-left marshmallow cat!)
  const mouthCozy = new THREE.Group();
  mouthCozy.position.set(0, -0.056, 0.296);
  mouthCozy.visible = false;
  headCenter.add(mouthCozy);
  const wSmile = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.105, -0.004, -0.015),
    new THREE.Vector3(-0.058, -0.028, 0.004),
    new THREE.Vector3(-0.024, -0.007, 0.010),
    new THREE.Vector3(0.0, -0.022, 0.012),
    new THREE.Vector3(0.024, -0.007, 0.010),
    new THREE.Vector3(0.058, -0.028, 0.004),
    new THREE.Vector3(0.105, -0.004, -0.015),
  ]);
  mouthCozy.add(new THREE.Mesh(track(new THREE.TubeGeometry(wSmile, 24, 0.0072, 6, false)), lineMat));

  // Mouth C: Joyful open rosy :D smile with cute pink tongue (center claspJoy & top-right bigLaugh!)
  const mouthOpen = new THREE.Group();
  mouthOpen.position.set(0, -0.088, 0.274);
  mouthOpen.visible = false;
  headCenter.add(mouthOpen);
  const cavGeo = track(new THREE.SphereGeometry(0.052, 18, 14));
  cavGeo.scale(1.22, 0.96, 0.42);
  mouthOpen.add(new THREE.Mesh(cavGeo, mouthCavMat));

  const openArch = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.068, 0.018, 0.010),
    new THREE.Vector3(0, 0.044, 0.020),
    new THREE.Vector3(0.068, 0.018, 0.010),
  );
  mouthOpen.add(new THREE.Mesh(track(new THREE.TubeGeometry(openArch, 12, 0.0062, 6, false)), lineMat));

  const tongueGeo = track(new THREE.SphereGeometry(0.036, 14, 10));
  tongueGeo.scale(1.12, 0.65, 0.65);
  const tongue = new THREE.Mesh(tongueGeo, pinkMat);
  tongue.position.set(0, -0.024, 0.015);
  mouthOpen.add(tongue);

  // Mouth D: Tiny cute round sleepy "o" snore mouth for peak snoring breaths
  const mouthSnore = new THREE.Group();
  mouthSnore.position.set(0, -0.072, 0.284);
  mouthSnore.visible = false;
  headCenter.add(mouthSnore);
  const snoreOvalGeo = track(new THREE.SphereGeometry(0.022, 14, 12));
  snoreOvalGeo.scale(1.0, 1.15, 0.45);
  mouthSnore.add(new THREE.Mesh(snoreOvalGeo, mouthCavMat));

  // Translucent 3D iridescent snore bubble anchored beside nose/cheek in head space (extends into amber bore background!)
  const snoreBubbleAnchor = new THREE.Group();
  snoreBubbleAnchor.position.set(0.068, -0.042, 0.302);
  snoreBubbleAnchor.visible = false;
  headCenter.add(snoreBubbleAnchor);

  const snoreBubbleGeo = track(new THREE.SphereGeometry(0.112, 22, 18));
  // Offset bubble center outward-right from anchor so scaling expands smoothly out from the cheek into warm speaker glow!
  snoreBubbleGeo.translate(0.095, 0.022, 0.020);
  const snoreBubbleMesh = new THREE.Mesh(snoreBubbleGeo, snoreBubbleMat);
  snoreBubbleMesh.renderOrder = 8;
  snoreBubbleAnchor.add(snoreBubbleMesh);

  const snoreSpecGeo = track(new THREE.SphereGeometry(0.024, 12, 10));
  snoreSpecGeo.scale(1.25, 0.72, 0.5);
  const snoreSpecMesh = new THREE.Mesh(snoreSpecGeo, snoreSpecMat);
  snoreSpecMesh.position.set(0.064, 0.078, 0.106);
  snoreSpecMesh.rotation.z = 0.45;
  snoreSpecMesh.renderOrder = 8.2;
  snoreBubbleAnchor.add(snoreSpecMesh);

  // Delicate ultra-fine whiskers
  for (const side of [-1, 1] as const) {
    for (const dy of [-0.04, -0.065]) {
      const wc = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.14, dy, 0.23),
        new THREE.Vector3(side * 0.25, dy - 0.01, 0.20),
        new THREE.Vector3(side * 0.34, dy - 0.03, 0.16),
      );
      headCenter.add(new THREE.Mesh(track(new THREE.TubeGeometry(wc, 8, 0.0022, 5, false)), whiskerMat));
    }
  }

  // =========================================================================
  // 3. FLOATING GLOSSY PEARL `?` MARKS + WARM GOLDEN BOKEH FAIRY LIGHTS
  // =========================================================================
  const qMarkMain = buildPearlQuestionMark(pearlQMat, disposables);
  qMarkMain.position.set(0.42, 0.82, 0.05);
  qMarkMain.scale.setScalar(0.001);
  catMover.add(qMarkMain);

  const qMarkMini = buildPearlQuestionMark(pearlQMat, disposables);
  qMarkMini.position.set(-0.44, 0.72, 0.02);
  qMarkMini.rotation.z = 0.26;
  qMarkMini.scale.setScalar(0.001);
  catMover.add(qMarkMini);

  // Lure pearl `?` mark when user clicks the bottom glass floor to beckon the puffball cat!
  const lureQMark = buildPearlQuestionMark(pearlQMat, disposables);
  lureQMark.visible = false;
  root.add(lureQMark);

  // Three staggered floating cream-gold "Z z z" sprites rising gracefully during speaker-bore naps
  const snoreZGroup = new THREE.Group();
  snoreZGroup.visible = false;
  catMover.add(snoreZGroup);
  const snoreZItems: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial; offset: number }> = [];
  for (let i = 0; i < 3; i++) {
    const zMat = new THREE.SpriteMaterial({
      map: textures.snoreZMap,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const zSprite = new THREE.Sprite(zMat);
    zSprite.renderOrder = 9;
    snoreZGroup.add(zSprite);
    snoreZItems.push({ sprite: zSprite, mat: zMat, offset: i / 3 });
  }

  // Warm dreamy golden bokeh fairy motes drifting softly inside the glass chamber
  const bokehGroup = new THREE.Group();
  root.add(bokehGroup);
  const bokehMotes: BokehMote[] = [];
  const bokehSpriteMat = new THREE.SpriteMaterial({
    map: textures.bokehSpriteMap,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(bokehSpriteMat);
    const baseScale = 0.12 + Math.random() * 0.16;
    sp.scale.set(baseScale, baseScale, 1);
    const x = CORRIDOR_MIN_X + Math.random() * (CORRIDOR_MAX_X - CORRIDOR_MIN_X + 0.8);
    const y = 0.25 + Math.random() * 2.2;
    const z = -0.18 + Math.random() * 0.36;
    sp.position.set(x, y, z);
    bokehGroup.add(sp);
    bokehMotes.push({
      sprite: sp,
      x,
      y,
      z,
      vy: 0.08 + Math.random() * 0.12,
      baseScale,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Invisible raycast hit sphere & glass floor click target
  const catHitGeo = track(new THREE.SphereGeometry(0.56, 14, 12));
  const catHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const catHitMesh = new THREE.Mesh(catHitGeo, catHitMat);
  catHitMesh.position.set(0, 0.44, 0.04);
  catHitMesh.userData = { action: 'cat' };
  catMover.add(catHitMesh);

  const floorHitGeo = track(new THREE.PlaneGeometry(CORRIDOR_MAX_X - CORRIDOR_MIN_X + 1.4, 2.0));
  const floorHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const floorHitMesh = new THREE.Mesh(floorHitGeo, floorHitMat);
  floorHitMesh.position.set((CORRIDOR_MIN_X + CORRIDOR_MAX_X) * 0.5, 0.95, 0);
  floorHitMesh.userData = { action: 'cat-floor' };
  root.add(floorHitMesh);

  // =========================================================================
  // 4. ELASTIC MOCHI SPRING PHYSICS & 5 MIMETIC PERSONALITY STATES
  // =========================================================================
  const sBodyYaw = new Spring(0, 54, 9.5);
  const sHeadYaw = new Spring(0, 76, 10.5);
  const sHeadPitch = new Spring(0, 72, 10.5);
  const sHeadRoll = new Spring(0, 66, 9.2);
  const sSquash = new Spring(1, 145, 10.0); // Bouncy soft mochi squish!
  const sBallMorph = new Spring(0, 42, 8.8); // 0 = peanut mochi, 1 = ultra-round cotton ball!
  const sClasp = new Spring(1, 88, 10.2); // 1 = paws clasped under chin (center kitty!)
  const sWave = new Spring(0, 92, 10.0); // 1 = paws cheering/waving (top-right laugh!)
  const sQuestion = new Spring(0, 82, 8.2); // Pop-in spring for pearl `?` marks
  const sEarL = new Spring(0, 110, 9.5);
  const sEarR = new Spring(0, 110, 9.5);
  const sEyeYaw = new Spring(0, 150, 16.0);
  const sEyePitch = new Spring(0, 150, 16.0);
  const sNapBlend = new Spring(0, 52, 9.5); // Smooth blend into curled speaker-bore snoring pose
  const sHatBob = new Spring(0, 95, 6.2); // Playful secondary bounce for the mini Santa hat pom-pom!

  type MochiState =
    | 'claspJoy'
    | 'curious'
    | 'cozySquint'
    | 'bigLaugh'
    | 'hopWalk'
    | 'runToSpeaker'
    | 'leapToSpeaker'
    | 'speakerNap'
    | 'leapFromSpeaker';

  const ai = {
    x: -0.78,
    posY: 0,
    posZ: 0,
    scale: 1,
    targetX: -0.78,
    dir: 1,
    state: 'claspJoy' as MochiState, // Opens on the iconic center clasp-paws kitty!
    stateTimer: 4.5,
    actionPhase: 0,
    hopY: 0,
    hopVel: 0,
    walkBouncePhase: 0,
    idlePausedSec: 0,
    wasPlaying: true,
    leapProgress: 0,
    leapStartX: -0.78,
    leapStartY: 0,
    leapStartZ: 0,
    leapStartScale: 1,
    leapTargetX: 0.68,
    pendingWakeToLure: false,
    snoreCycle: 0,
    snoreStirTimer: 0,
    clickLockTimer: 0,
    lureX: 0,
    lureActive: false,
    blinkTimer: 2.5,
    blinkProgress: 0,
    earTimerL: 1.8,
    earTimerR: 2.9,
    earTargetL: 0,
    earTargetR: 0,
    pointerX: 0,
    pointerY: 0.4,
    pointerActive: false,
    hoveringCat: false,
  };

  const beginLeapOutOfSpeaker = (targetX: number, wakeToLure: boolean) => {
    ai.state = 'leapFromSpeaker';
    ai.leapProgress = 0;
    ai.leapStartX = ai.x;
    ai.leapStartY = ai.posY;
    ai.leapStartZ = ai.posZ;
    ai.leapStartScale = ai.scale;
    ai.leapTargetX = Math.max(CORRIDOR_MIN_X + 0.3, Math.min(CORRIDOR_MAX_X, targetX));
    ai.pendingWakeToLure = wakeToLure;
    ai.hopY = 0;
    ai.hopVel = 0;
    ai.actionPhase = 0;
    sSquash.vel -= 3.2;
  };

  const triggerCatInteract = () => {
    // Clicking the napping kitty inside the speaker bore triggers a cute sleepy stir & extra snore pop!
    if (ai.state === 'speakerNap') {
      ai.snoreStirTimer = 1.45;
      sSquash.vel -= 3.4;
      ai.earTargetL = 0.24;
      ai.earTargetR = -0.22;
      return;
    }
    if (ai.state === 'leapToSpeaker' || ai.state === 'leapFromSpeaker') return;

    ai.idlePausedSec = 0;
    const cycle: MochiState[] = ['claspJoy', 'bigLaugh', 'curious', 'cozySquint'];
    const nextIdx = (cycle.indexOf(ai.state) + 1) % cycle.length;
    ai.state = cycle[nextIdx];
    ai.stateTimer = 4.6;
    ai.clickLockTimer = 4.6; // Prevent hover-to-cozy from masking clicked bigLaugh / curious states!
    ai.actionPhase = 0;
    // Soft mochi anticipation squish -> buoyant joy hop!
    ai.hopVel = ai.state === 'cozySquint' ? 1.15 : 2.35;
    sSquash.vel -= 3.8;
  };

  const spawnBubbleAt = (localX: number) => {
    const clampedX = Math.max(CORRIDOR_MIN_X, Math.min(CORRIDOR_MAX_X, localX));
    ai.lureX = clampedX;
    ai.lureActive = true;
    ai.targetX = clampedX;
    ai.idlePausedSec = 0;
    lureQMark.visible = true;
    lureQMark.position.set(clampedX, 0.52, 0.10);

    // If curled up napping in the speaker, wake up and hop out onto the glass floor to investigate!
    if (ai.state === 'speakerNap' || ai.state === 'leapToSpeaker') {
      beginLeapOutOfSpeaker(0.72, true);
      return;
    }
    if (ai.state === 'leapFromSpeaker') {
      ai.pendingWakeToLure = true;
      return;
    }

    ai.state = Math.abs(clampedX - ai.x) > 0.35 ? 'hopWalk' : 'curious';
    ai.stateTimer = 5.0;
    ai.actionPhase = 0;
    sSquash.vel -= 2.4;
  };

  const setPointerTarget = (localX: number, localY: number, active: boolean, hoveringCat: boolean) => {
    ai.pointerX = localX;
    ai.pointerY = localY;
    ai.pointerActive = active;
    ai.hoveringCat = hoveringCat;
  };

  const update = (dt: number, nowSec: number, input: CatUpdateInput) => {
    root.visible = input.visible;
    if (!input.visible) return;

    const { isPlaying, bass } = input;
    const showSpeakers = input.showSpeakers ?? true;
    const bpm = input.bpm ?? 112;
    const beatRad = (nowSec * bpm * Math.PI * 2) / 60;
    const synthBeat = isPlaying ? Math.pow(Math.max(0, Math.sin(beatRad)), 2.5) : 0;
    const groove = isPlaying ? Math.max(synthBeat * 0.62, bass) : 0;

    // Detect fresh user Pause transition so kitty immediately gets ready to run to the speaker nest
    if (ai.wasPlaying && !isPlaying) {
      ai.clickLockTimer = 0;
      ai.lureActive = false;
      lureQMark.visible = false;
      ai.idlePausedSec = 0.2;
    }
    ai.wasPlaying = isPlaying;

    // Update fur shell flutter time
    for (const sm of shellMats) {
      sm.uniforms.uTime.value = nowSec;
    }

    ai.actionPhase += dt;
    ai.stateTimer -= dt;
    ai.clickLockTimer = Math.max(0, ai.clickLockTimer - dt);
    ai.snoreStirTimer = Math.max(0, ai.snoreStirTimer - dt);

    // 1. Drift warm golden bokeh motes softly upward
    for (const m of bokehMotes) {
      m.y += m.vy * dt;
      m.phase += dt * 1.8;
      if (m.y > 2.65) {
        m.y = 0.18;
        m.x = CORRIDOR_MIN_X + Math.random() * (CORRIDOR_MAX_X - CORRIDOR_MIN_X + 0.8);
      }
      const pulse = 0.78 + Math.sin(m.phase) * 0.25 + groove * 0.22;
      m.sprite.position.set(m.x + Math.sin(m.phase * 0.7) * 0.08, m.y, m.z);
      m.sprite.scale.setScalar(m.baseScale * pulse);
    }

    // Lure pearl `?` hover bobbing
    if (ai.lureActive) {
      lureQMark.position.y = 0.56 + Math.sin(nowSec * 4.2) * 0.06;
      lureQMark.rotation.y = Math.sin(nowSec * 2.4) * 0.32;
    }

    const inSpeakerAirOrNap =
      ai.state === 'leapToSpeaker' || ai.state === 'speakerNap' || ai.state === 'leapFromSpeaker';

    // 2. Elastic mochi hop gravity (active when moving on the glass floor)
    if (!inSpeakerAirOrNap && (ai.hopY > 0 || ai.hopVel > 0)) {
      ai.hopY += ai.hopVel * dt;
      ai.hopVel -= 10.5 * dt;
      if (ai.hopY <= 0) {
        ai.hopY = 0;
        ai.hopVel = 0;
        sSquash.vel -= 4.4; // Signature soft marshmallow jelly wobble on landing!
      }
    }

    // 3. Autonomous expressive mimetic cycle + Pause-to-Speaker-Nap choreography!
    const isFloorState =
      ai.state === 'claspJoy' ||
      ai.state === 'curious' ||
      ai.state === 'cozySquint' ||
      ai.state === 'bigLaugh' ||
      ai.state === 'hopWalk';

    if (!isPlaying && !ai.lureActive && ai.clickLockTimer <= 0) {
      if (isFloorState) {
        ai.idlePausedSec += dt;
        if (showSpeakers && ai.idlePausedSec >= 0.75) {
          // Head right over to the bottom-right transparent speaker bore to rest!
          if (Math.abs(ai.x - SPEAKER_LAUNCH_X) < 0.14) {
            ai.state = 'leapToSpeaker';
            ai.leapProgress = 0;
            ai.leapStartX = ai.x;
            ai.leapStartY = ai.hopY;
            ai.leapStartZ = ai.posZ;
            ai.leapStartScale = ai.scale;
            ai.hopY = 0;
            ai.hopVel = 0;
          } else {
            ai.state = 'runToSpeaker';
            ai.targetX = SPEAKER_LAUNCH_X;
            ai.dir = SPEAKER_LAUNCH_X >= ai.x ? 1 : -1;
          }
          ai.actionPhase = 0;
        } else if (!showSpeakers && ai.idlePausedSec > 2.5 && ai.state !== 'cozySquint') {
          ai.state = 'cozySquint';
          ai.stateTimer = 8.0;
        }
      }
    } else if (isPlaying) {
      ai.idlePausedSec = 0;
    }

    // State-specific kinematics
    if (ai.state === 'runToSpeaker') {
      if (isPlaying || !showSpeakers) {
        ai.state = 'claspJoy';
        ai.stateTimer = 4.0;
        ai.actionPhase = 0;
      } else {
        const dx = SPEAKER_LAUNCH_X - ai.x;
        if (Math.abs(dx) < 0.09) {
          ai.x = SPEAKER_LAUNCH_X;
          ai.dir = 1;
          ai.state = 'leapToSpeaker';
          ai.leapProgress = 0;
          ai.leapStartX = ai.x;
          ai.leapStartY = ai.hopY;
          ai.leapStartZ = ai.posZ;
          ai.leapStartScale = ai.scale;
          ai.hopY = 0;
          ai.hopVel = 0;
          ai.actionPhase = 0;
          sSquash.vel -= 3.0;
        } else {
          ai.dir = dx >= 0 ? 1 : -1;
          ai.x += Math.sign(dx) * 1.65 * dt;
          ai.walkBouncePhase += dt * 13.5;
          if (ai.hopY === 0 && Math.sin(ai.walkBouncePhase) > 0.8) {
            ai.hopVel = 1.32;
            sSquash.vel -= 2.2;
          }
        }
      }
    } else if (ai.state === 'leapToSpeaker') {
      ai.leapProgress += dt;
      const crouchDur = 0.18;
      const airDur = 0.62;
      if ((isPlaying || !showSpeakers) && ai.leapProgress < crouchDur) {
        ai.state = 'claspJoy';
        ai.stateTimer = 4.0;
        ai.actionPhase = 0;
      } else if (isPlaying || !showSpeakers) {
        // Music resumed mid-leap: smoothly redirect out back onto the floor with zero pop
        beginLeapOutOfSpeaker(0.72, false);
      } else if (ai.leapProgress >= crouchDur) {
        const u = Math.min(1, (ai.leapProgress - crouchDur) / airDur);
        const s = u * u * (3 - 2 * u);
        ai.x = THREE.MathUtils.lerp(ai.leapStartX, SPEAKER_REST_X, s);
        ai.posY = THREE.MathUtils.lerp(ai.leapStartY, SPEAKER_REST_Y, s) + Math.sin(u * Math.PI) * 0.66;
        ai.posZ = THREE.MathUtils.lerp(ai.leapStartZ, SPEAKER_REST_Z, u * u);
        ai.scale = THREE.MathUtils.lerp(ai.leapStartScale, SPEAKER_NAP_SCALE, s);

        if (u >= 1) {
          ai.x = SPEAKER_REST_X;
          ai.posY = SPEAKER_REST_Y;
          ai.posZ = SPEAKER_REST_Z;
          ai.scale = SPEAKER_NAP_SCALE;
          ai.state = 'speakerNap';
          ai.snoreCycle = 0;
          ai.actionPhase = 0;
          sSquash.vel -= 4.8; // Plush marshmallow pillow-plop settle!
        }
      }
    } else if (ai.state === 'speakerNap') {
      ai.x = SPEAKER_REST_X;
      ai.posY = SPEAKER_REST_Y;
      ai.posZ = SPEAKER_REST_Z;
      ai.scale = SPEAKER_NAP_SCALE;
      ai.snoreCycle += dt;
      if (isPlaying || !showSpeakers) {
        beginLeapOutOfSpeaker(0.68, false);
      }
    } else if (ai.state === 'leapFromSpeaker') {
      ai.leapProgress += dt;
      const crouchDur = 0.16;
      const airDur = 0.56;
      if (ai.leapProgress >= crouchDur) {
        const u = Math.min(1, (ai.leapProgress - crouchDur) / airDur);
        const s = u * u * (3 - 2 * u);
        ai.x = THREE.MathUtils.lerp(ai.leapStartX, ai.leapTargetX, s);
        ai.posY = THREE.MathUtils.lerp(ai.leapStartY, 0, s) + Math.sin(u * Math.PI) * 0.60;
        ai.posZ = THREE.MathUtils.lerp(ai.leapStartZ, 0, Math.sqrt(u));
        ai.scale = THREE.MathUtils.lerp(ai.leapStartScale, 1.0, s);

        if (u >= 1) {
          ai.x = ai.leapTargetX;
          ai.posY = 0;
          ai.posZ = 0;
          ai.scale = 1.0;
          sSquash.vel -= 4.6;
          if (ai.pendingWakeToLure && ai.lureActive) {
            ai.pendingWakeToLure = false;
            ai.state = Math.abs(ai.lureX - ai.x) > 0.35 ? 'hopWalk' : 'curious';
            ai.stateTimer = 4.6;
          } else {
            ai.state = 'claspJoy';
            ai.stateTimer = 4.5;
            ai.hopVel = 1.25;
          }
          ai.actionPhase = 0;
        }
      }
    } else if (ai.state === 'hopWalk') {
      const dx = ai.targetX - ai.x;
      if (Math.abs(dx) < 0.08) {
        ai.x = ai.targetX;
        if (ai.lureActive) {
          ai.lureActive = false;
          lureQMark.visible = false;
          ai.state = 'claspJoy';
          ai.hopVel = 2.0;
          sSquash.vel -= 3.2;
        } else {
          ai.state = Math.random() < 0.5 ? 'curious' : 'claspJoy';
        }
        ai.stateTimer = 4.2;
        ai.actionPhase = 0;
      } else {
        ai.dir = dx >= 0 ? 1 : -1;
        ai.x = Math.max(CORRIDOR_MIN_X, Math.min(CORRIDOR_MAX_X, ai.x + Math.sign(dx) * 1.15 * dt));
        ai.walkBouncePhase += dt * 11.5;
        if (ai.hopY === 0 && Math.sin(ai.walkBouncePhase) > 0.85) {
          ai.hopVel = 1.35;
          sSquash.vel -= 2.2;
        }
      }
    } else if (ai.stateTimer <= 0) {
      const r = Math.random();
      if (r < 0.26) {
        ai.state = 'hopWalk';
        ai.targetX = CORRIDOR_MIN_X + 0.28 + Math.random() * (CORRIDOR_MAX_X - CORRIDOR_MIN_X - 0.56);
        ai.stateTimer = 6.0;
      } else if (r < 0.50) {
        ai.state = 'claspJoy';
        ai.stateTimer = 4.2;
        ai.hopVel = 1.4;
      } else if (r < 0.72) {
        ai.state = 'curious';
        ai.stateTimer = 4.4;
      } else if (r < 0.88) {
        ai.state = 'bigLaugh';
        ai.stateTimer = 3.6;
        ai.hopVel = 1.8;
      } else {
        ai.state = 'cozySquint';
        ai.stateTimer = 4.8;
      }
      ai.actionPhase = 0;
    }

    // 4. Blinking & independent ear micro-flicks
    if (ai.blinkProgress > 0) {
      ai.blinkProgress += dt * 10.5;
      if (ai.blinkProgress >= Math.PI) {
        ai.blinkProgress = 0;
        ai.blinkTimer = 2.5 + Math.random() * 3.2;
      }
    } else {
      ai.blinkTimer -= dt;
      if (ai.blinkTimer <= 0) ai.blinkProgress = 0.01;
    }

    ai.earTimerL -= dt;
    if (ai.earTimerL <= 0) {
      ai.earTargetL = Math.random() < 0.6 ? (Math.random() - 0.5) * 0.25 : 0;
      ai.earTimerL = 1.5 + Math.random() * 2.8;
    }
    ai.earTimerR -= dt;
    if (ai.earTimerR <= 0) {
      ai.earTargetR = Math.random() < 0.6 ? (Math.random() - 0.5) * 0.25 : 0;
      ai.earTimerR = 1.7 + Math.random() * 3.1;
    }

    // 5. Compute Mimetic Targets across Active + Speaker-Bore Snoring Nap States!
    const isSpeakerNap = ai.state === 'speakerNap';
    const isRunningToSpeaker = ai.state === 'runToSpeaker';
    const isLeapingToSpeaker = ai.state === 'leapToSpeaker';
    const isLeapingFromSpeaker = ai.state === 'leapFromSpeaker';
    const isCrouchingToLeap =
      (isLeapingToSpeaker && ai.leapProgress < 0.18) || (isLeapingFromSpeaker && ai.leapProgress < 0.16);
    const isMidLeap =
      (isLeapingToSpeaker && ai.leapProgress >= 0.18) || (isLeapingFromSpeaker && ai.leapProgress >= 0.16);

    const isCozy =
      !isSpeakerNap &&
      !isRunningToSpeaker &&
      !isLeapingToSpeaker &&
      !isLeapingFromSpeaker &&
      (ai.state === 'cozySquint' || (ai.hoveringCat && ai.clickLockTimer <= 0 && ai.state !== 'hopWalk'));
    const isClasp = !isCozy && !isSpeakerNap && ai.state === 'claspJoy';
    const isCurious = !isCozy && !isSpeakerNap && ai.state === 'curious';
    const isLaugh = !isCozy && !isSpeakerNap && ai.state === 'bigLaugh';
    const isHopWalk = ai.state === 'hopWalk' || isRunningToSpeaker;

    // Asymmetric 2.8s snoring breath cycle (deep cozy inhale -> brief peak -> vibrating snore exhale)
    const snorePeriod = 2.8;
    const snoreIdx = Math.floor(ai.snoreCycle / snorePeriod);
    const snoreT = (ai.snoreCycle % snorePeriod) / snorePeriod;
    let snoreBreath = 0;
    let snoreExhaleFactor = 0;
    if (snoreT < 0.52) {
      const p = snoreT / 0.52;
      snoreBreath = 0.5 - 0.5 * Math.cos(p * Math.PI);
    } else if (snoreT < 0.62) {
      snoreBreath = 1.0;
    } else {
      const p = (snoreT - 0.62) / 0.38;
      snoreBreath = 0.5 + 0.5 * Math.cos(p * Math.PI);
      snoreExhaleFactor = Math.sin(p * Math.PI);
    }
    // Every 3rd breath (or when poked while napping), the snore bubble pops adorably at peak!
    const isBubblePopWindow = isSpeakerNap && ((snoreIdx % 3 === 2 && snoreT >= 0.55 && snoreT < 0.69) || ai.snoreStirTimer > 1.15);
    const snoreRumble = isSpeakerNap ? Math.sin(nowSec * 30) * 0.008 * snoreExhaleFactor : 0;

    const lookDx = isRunningToSpeaker || isLeapingToSpeaker
      ? 0.92
      : isLeapingFromSpeaker
      ? -0.82
      : ai.lureActive
      ? Math.max(-1, Math.min(1, (ai.lureX - ai.x) * 0.7))
      : ai.pointerActive
      ? Math.max(-1, Math.min(1, (ai.pointerX - ai.x) * 0.42))
      : Math.sin(nowSec * 0.75) * 0.22;
    const lookDy = isRunningToSpeaker || isLeapingToSpeaker
      ? 0.48
      : ai.pointerActive
      ? Math.max(-0.4, Math.min(0.65, (ai.pointerY - (FLOOR_Y + 0.55)) * 0.35))
      : isCurious
      ? 0.25
      : 0.04;

    const bodyYaw = sBodyYaw.step(
      isSpeakerNap
        ? -0.14 + Math.sin(nowSec * 0.7) * 0.03
        : isLeapingToSpeaker
        ? 0.52
        : isLeapingFromSpeaker
        ? -0.52
        : isHopWalk
        ? ai.dir * 0.45
        : lookDx * 0.22,
      dt,
    );
    const headYaw = sHeadYaw.step(
      isSpeakerNap
        ? -0.08 + Math.sin(nowSec * 0.85) * 0.04
        : isCozy
        ? Math.sin(nowSec * 1.1) * 0.12
        : lookDx * 0.34,
      dt,
    );
    const headPitch = sHeadPitch.step(
      isSpeakerNap
        ? 0.16 - snoreBreath * 0.11 + snoreRumble * 2.2
        : isCrouchingToLeap
        ? -0.22
        : isLaugh
        ? -0.14
        : -lookDy * 0.24 + groove * 0.08,
      dt,
    );
    const headRoll = sHeadRoll.step(
      isSpeakerNap
        ? 0.22 + snoreBreath * 0.06 + (ai.snoreStirTimer > 0 ? Math.sin(nowSec * 9) * 0.08 : 0)
        : isCurious
        ? 0.22 + Math.sin(nowSec * 1.8) * 0.06
        : isLaugh
        ? Math.sin(nowSec * 6.0) * 0.16
        : isCozy
        ? Math.sin(nowSec * 1.6) * 0.08
        : Math.sin(nowSec * (isPlaying ? 3.2 : 1.1)) * (isPlaying ? 0.11 : 0.04) - lookDx * 0.10,
      dt,
    );

    const squash = sSquash.step(
      isCrouchingToLeap
        ? 0.73
        : isMidLeap || ai.hopY > 0.04
        ? 1.13
        : isSpeakerNap
        ? 0.78 + snoreBreath * 0.13 + snoreRumble * 1.2
        : isCozy
        ? 0.88 + Math.sin(nowSec * 2.1) * 0.03
        : 1.0 - groove * 0.085 + Math.sin(nowSec * 2.4) * 0.02,
      dt,
    );

    // Smooth morph between round cotton puffball, speaker-nap loaf, and bouncy peanut mochi!
    const napBlend = sNapBlend.step(isSpeakerNap ? 1.0 : 0.0, dt);
    const ballMorph = sBallMorph.step(isCozy || isCurious || isSpeakerNap ? 1.0 : 0.0, dt);
    const claspAmt = sClasp.step(isClasp ? 1.0 : 0.0, dt);
    const waveAmt = sWave.step(isLaugh ? 1.0 : 0.0, dt);
    const qScale = sQuestion.step(isCurious ? 1.0 : 0.0, dt);
    const snoreEarTwitch = isSpeakerNap ? snoreBreath * 0.12 + (isBubblePopWindow ? 0.18 : 0) : 0;
    const earL = sEarL.step(ai.earTargetL + groove * 0.18 + snoreEarTwitch, dt);
    const earR = sEarR.step(ai.earTargetR + groove * 0.18 - snoreEarTwitch * 0.7, dt);
    const eyeYaw = sEyeYaw.step(Math.max(-0.34, Math.min(0.34, lookDx * 0.38 - headYaw * 0.25)), dt);
    const eyePitch = sEyePitch.step(Math.max(-0.28, Math.min(0.28, -lookDy * 0.30 - headPitch * 0.25)), dt);

    // 6. Apply Plush Mochi Geometry & Mimetic Expressions
    const purrBuzz = ai.hoveringCat ? Math.sin(nowSec * 38) * 0.005 : 0;
    catMover.position.set(ai.x + purrBuzz + snoreRumble, ai.posY, ai.posZ);
    catBounceAnchor.position.y = ai.hopY;
    catBounceAnchor.rotation.y = bodyYaw;
    catBounceAnchor.scale.setScalar(ai.scale);

    // Jelly volume-preserving squash & stretch (extra wide cozy marshmallow loaf during speakerNap!)
    const invSqrt = 1 / Math.sqrt(Math.max(0.68, squash));
    const napBreatheWide = napBlend * (0.06 + snoreBreath * 0.055);
    mochiBodyPivot.scale.set(
      invSqrt * (1 + ballMorph * 0.18 + napBreatheWide),
      squash * (1 - ballMorph * 0.06),
      invSqrt * (1 + ballMorph * 0.14 + napBreatheWide * 0.8),
    );
    mochiBodyPivot.position.y = 0.23 * squash;
    mochiBodyPivot.rotation.z = isMidLeap
      ? (isLeapingToSpeaker ? -0.18 : 0.18)
      : isHopWalk
      ? Math.sin(ai.walkBouncePhase) * 0.10
      : headRoll * 0.28;

    // Head settles cozily onto tucked front paws during speakerNap
    headPivot.position.set(
      napBlend * 0.02,
      0.255 - ballMorph * 0.125 - napBlend * 0.022 + napBlend * snoreBreath * 0.022,
      0.02 + ballMorph * 0.015 + napBlend * 0.025,
    );
    headPivot.rotation.order = 'YXZ';
    headPivot.rotation.set(headPitch, headYaw, headRoll);

    // Expressive stubby white mittens:
    // - speakerNap: both paws tuck warmly right under its chin/cheek like a cozy marshmallow pillow!
    // - claspJoy: both paws press adorably together right beneath the mouth/chin
    // - bigLaugh: both paws lift outward & bounce enthusiastically
    const claspWiggle = isClasp ? Math.sin(nowSec * 7.5) * 0.08 : 0;
    const cheerWave = isLaugh ? Math.sin(nowSec * 9.5) * 0.36 : 0;

    pawL.position.set(
      -0.20 + claspAmt * 0.132 - waveAmt * 0.045 + napBlend * 0.095,
      0.09 + claspAmt * 0.198 + waveAmt * 0.13 - ballMorph * 0.05 + napBlend * 0.085,
      0.145 + claspAmt * 0.155 + napBlend * 0.085,
    );
    pawL.rotation.set(
      -0.28 - claspAmt * 1.72 - waveAmt * 2.02 + claspWiggle - napBlend * 1.15,
      claspAmt * 0.48 + napBlend * 0.38,
      0.18 + claspAmt * 0.46 + waveAmt * 0.62 + cheerWave + napBlend * 0.58,
    );
    pawL.visible = ballMorph < 0.82 || napBlend > 0.35;

    pawR.position.set(
      0.20 - claspAmt * 0.132 + waveAmt * 0.045 - napBlend * 0.095,
      0.09 + claspAmt * 0.198 + waveAmt * 0.13 - ballMorph * 0.05 + napBlend * 0.085,
      0.145 + claspAmt * 0.155 + napBlend * 0.085,
    );
    pawR.rotation.set(
      -0.28 - claspAmt * 1.72 - waveAmt * 2.02 - claspWiggle - napBlend * 1.15,
      -claspAmt * 0.48 - napBlend * 0.38,
      -0.18 - claspAmt * 0.46 - waveAmt * 0.62 - cheerWave - napBlend * 0.58,
    );
    pawR.visible = ballMorph < 0.82 || napBlend > 0.35;

    // Tiny feet kick playfully when hopping/leaping, and tuck snugly inside the round loaf when napping
    const footKick = isMidLeap ? 0.06 : isHopWalk ? Math.sin(ai.walkBouncePhase) * 0.05 : ai.hopY > 0.05 ? 0.04 : 0;
    footL.position.set(
      -0.135 * (1 - napBlend * 0.22),
      -0.205 + Math.max(0, footKick) + napBlend * 0.04,
      0.095 + footKick * 0.8 - napBlend * 0.04,
    );
    footR.position.set(
      0.135 * (1 - napBlend * 0.22),
      -0.205 + Math.max(0, -footKick) + napBlend * 0.04,
      0.095 - footKick * 0.8 - napBlend * 0.04,
    );

    // Cute pom-pom tail wags happily when awake, or gives slow sleepy twitches during nap
    tailPivot.rotation.y = isSpeakerNap
      ? 0.35 + Math.sin(nowSec * 1.2) * 0.10
      : Math.sin(nowSec * (isLaugh || isClasp ? 8.5 : 3.4)) * 0.35;
    tailPivot.rotation.x = isSpeakerNap ? 0.18 : Math.cos(nowSec * 3.4) * 0.12;

    // Ears perk alert when jumping/playing, and droop softly outward when napping
    const earRelax = isSpeakerNap ? 0.36 : isCozy ? 0.25 : 0;
    earLPivot.rotation.z = 0.42 + earRelax + earL - headRoll * 0.25;
    earRPivot.rotation.z = -0.42 - earRelax - earR - headRoll * 0.25;

    // Optional mini plush Santa hat in Christmas mode (bouncy pom-pom follows hops, groove & snoring!)
    const wearSantaHat = Boolean(input.christmasHat);
    santaHatGroup.visible = wearSantaHat;
    if (wearSantaHat) {
      const hatTargetBob =
        -ai.hopVel * 0.018 +
        groove * 0.036 +
        (isSpeakerNap ? snoreBreath * 0.022 : 0) +
        (isLaugh ? Math.sin(nowSec * 9.5) * 0.028 : 0);
      const hatBob = sHatBob.step(hatTargetBob, dt);
      santaHatGroup.rotation.z = -0.15 - headRoll * 0.22 + hatBob * 1.1;
      santaPomPivot.position.set(0.218 + hatBob * 0.16, 0.128 + hatBob * 0.65, 0.016);
      const pomSquish = 1 + Math.abs(hatBob) * 0.85;
      santaPomPivot.scale.set(1 / Math.sqrt(pomSquish), pomSquish, 1 / Math.sqrt(pomSquish));
    }

    // Eyes: glossy button gaze / cozy -  - squint / peaceful sleeping ◡  ◡ lids
    eyeLPivot.rotation.set(eyePitch, eyeYaw, 0);
    eyeRPivot.rotation.set(eyePitch, eyeYaw, 0);
    const blinkSquish = ai.blinkProgress > 0 ? Math.max(0.08, 1 - Math.sin(ai.blinkProgress)) : 1;
    eyeLPivot.scale.y = blinkSquish;
    eyeRPivot.scale.y = blinkSquish;

    eyeGroupOpen.visible = !isCozy && !isSpeakerNap;
    eyeGroupSquint.visible = isCozy;
    eyeGroupSleep.visible = isSpeakerNap;

    // Tiny horizontal puzzled brows pop gently on curious / clasp states
    browGroup.visible = isCurious || isClasp;
    browL.position.y = 0.095 + (isCurious ? 0.012 : 0);
    browR.position.y = 0.095 + (isCurious ? 0.016 : 0);
    browL.rotation.z = isCurious ? 0.14 : 0.05;
    browR.rotation.z = isCurious ? -0.14 : -0.05;

    // Mimetic mouths: open rosy :D vs tiny round sleepy "o" snore mouth vs cozy -ω- vs sweet :3
    const showSnoreMouth = isSpeakerNap && snoreBreath > 0.44 && !isBubblePopWindow;
    const showOpenMouth = isClasp || isLaugh;
    mouthOpen.visible = showOpenMouth;
    mouthSnore.visible = showSnoreMouth;
    mouthCozy.visible = isCozy || (isSpeakerNap && !showSnoreMouth);
    mouthCalm.visible = !showOpenMouth && !isCozy && !isSpeakerNap;
    if (showOpenMouth) {
      const mScale = isLaugh ? 1.22 + groove * 0.18 : 0.96 + groove * 0.22;
      mouthOpen.scale.set(mScale, mScale, 1);
    }
    if (showSnoreMouth) {
      const sM = 0.85 + snoreBreath * 0.38;
      mouthSnore.scale.set(sM, sM, 1);
    }

    // Rosy blushes glow warmer when cozy, laughing, or napping snugly
    blushSoftMat.opacity = isCozy || isLaugh || isSpeakerNap ? 0.46 : 0.28;

    // 7. Snoring Visuals inside the Speaker Bore: Glossy Iridescent Snore Bubble + Rising "Z z z"
    if (napBlend > 0.35 && !isBubblePopWindow) {
      snoreBubbleAnchor.visible = true;
      const bubbleWobble = 1 + Math.sin(nowSec * 8.5) * 0.045;
      const bubbleS = napBlend * (0.28 + snoreBreath * 0.88) * bubbleWobble;
      snoreBubbleAnchor.scale.set(bubbleS * 1.05, bubbleS * 0.96, bubbleS);
      snoreBubbleMat.opacity = 0.76 * napBlend;
    } else {
      snoreBubbleAnchor.visible = false;
    }

    snoreZGroup.visible = napBlend > 0.2;
    if (snoreZGroup.visible) {
      const zCycleDur = 3.3;
      for (let i = 0; i < snoreZItems.length; i++) {
        const item = snoreZItems[i];
        const p = ((ai.snoreCycle / zCycleDur) + item.offset) % 1;
        const fadeIn = THREE.MathUtils.smoothstep(p, 0.0, 0.16);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.72, 1.0);
        const alpha = fadeIn * fadeOut * napBlend * 0.96;
        const sizeScale = 0.12 + p * 0.16;
        item.sprite.position.set(
          0.11 + p * 0.14 + Math.sin(p * Math.PI * 2.2 + i) * 0.055,
          0.54 + p * 0.46,
          0.10,
        );
        item.sprite.scale.set(sizeScale, sizeScale, 1);
        item.mat.opacity = alpha;
        item.mat.rotation = -0.14 + Math.sin(p * Math.PI * 2 + i * 1.1) * 0.18;
      }
    }

    // Glossy pearlescent `?` question marks pop & bob playfully beside head in `curious` state!
    const qS = Math.max(0.001, qScale);
    qMarkMain.visible = qS > 0.03;
    qMarkMini.visible = qS > 0.03;
    qMarkMain.scale.setScalar(qS * 1.05);
    qMarkMain.position.y = 0.78 + Math.sin(nowSec * 3.2) * 0.045;
    qMarkMain.rotation.z = -0.18 + Math.sin(nowSec * 2.2) * 0.10;
    qMarkMini.scale.setScalar(qS * 0.72);
    qMarkMini.position.y = 0.68 + Math.cos(nowSec * 3.0) * 0.04;
    qMarkMini.rotation.z = 0.24 - Math.sin(nowSec * 2.2) * 0.08;

    // Grounded contact shadow adapts smoothly to bouncy floor hops, hides in mid-leap, softens inside speaker cradle
    const shadowScale = ai.scale * (1 + ballMorph * 0.14) * Math.max(0.6, 1 - ai.hopY * 0.42);
    groundShadow.scale.setScalar(shadowScale);
    groundShadow.visible = !isMidLeap;
    shadowMat.opacity = isSpeakerNap ? 0.52 : Math.max(0.22, 0.85 - ai.hopY * 0.48);
  };

  return {
    root,
    catHitObjects: [catHitMesh],
    floorHitMesh,
    setPointerTarget,
    triggerCatInteract,
    spawnBubbleAt,
    update,
    dispose() {
      disposables.forEach(g => g.dispose());
      shellMats.forEach(m => m.dispose());
      snoreZItems.forEach(item => item.mat.dispose());
      textures.dispose();
      [
        bodyCoreMat, headCoreMat, pinkMat, noseMat, eyeMat, lineMat, mouthCavMat,
        blushSoftMat, whiskerMat, pearlQMat, shadowMat, snoreBubbleMat, snoreSpecMat,
        santaVelvetMat, bokehSpriteMat, catHitMat, floorHitMat,
      ].forEach(m => m.dispose());
    },
  };
}
