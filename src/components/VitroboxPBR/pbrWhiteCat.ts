/**
 * [INPUT]: depends on three, CABINET_DIMS from pbrCabinetGeometry, createWhiteCatTextures from pbrWhiteCatTextures
 * [OUTPUT]: exports PBRWhiteCatController, createPBRWhiteCat
 * [POS]: true 3D volumetric 6-shell fluffy snow-white mochi puffball cat (<= 2/3 height, ~0.88 units) inspired by the user's kawaii puffball cats — featuring backlit cotton-fur shells, rosy blushes, glossy glass-button eyes, all 5 mimetic states (clasp-paws joy, curious ?, cozy -ω- purr ball, big laugh, bouncy hop), glossy pearl ? pops, and warm golden bokeh sparkles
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

  type MochiState = 'claspJoy' | 'curious' | 'cozySquint' | 'bigLaugh' | 'hopWalk';
  const ai = {
    x: -0.78,
    targetX: -0.78,
    dir: 1,
    state: 'claspJoy' as MochiState, // Opens on the iconic center clasp-paws kitty!
    stateTimer: 4.5,
    actionPhase: 0,
    hopY: 0,
    hopVel: 0,
    walkBouncePhase: 0,
    idlePausedSec: 0,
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

  const triggerCatInteract = () => {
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
    const bpm = input.bpm ?? 112;
    const beatRad = (nowSec * bpm * Math.PI * 2) / 60;
    const synthBeat = isPlaying ? Math.pow(Math.max(0, Math.sin(beatRad)), 2.5) : 0;
    const groove = isPlaying ? Math.max(synthBeat * 0.62, bass) : 0;

    // Update fur shell flutter time
    for (const sm of shellMats) {
      sm.uniforms.uTime.value = nowSec;
    }

    ai.actionPhase += dt;
    ai.stateTimer -= dt;
    ai.clickLockTimer = Math.max(0, ai.clickLockTimer - dt);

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

    // 2. Elastic mochi hop gravity
    if (ai.hopY > 0 || ai.hopVel > 0) {
      ai.hopY += ai.hopVel * dt;
      ai.hopVel -= 10.5 * dt;
      if (ai.hopY <= 0) {
        ai.hopY = 0;
        ai.hopVel = 0;
        sSquash.vel -= 4.4; // Signature soft marshmallow jelly wobble on landing!
      }
    }

    // 3. Autonomous expressive mimetic cycle across all 5 puffball states!
    if (!isPlaying && !ai.hoveringCat && !ai.lureActive) {
      ai.idlePausedSec += dt;
      if (ai.idlePausedSec > 8.0 && ai.state !== 'cozySquint') {
        ai.state = 'cozySquint';
        ai.stateTimer = 8.0;
      }
    } else {
      ai.idlePausedSec = 0;
    }

    if (ai.state === 'hopWalk') {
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

    // 5. Compute Mimetic Targets across the 5 Image Archetypes!
    const isCozy = ai.state === 'cozySquint' || (ai.hoveringCat && ai.clickLockTimer <= 0 && ai.state !== 'hopWalk');
    const isClasp = !isCozy && ai.state === 'claspJoy';
    const isCurious = !isCozy && ai.state === 'curious';
    const isLaugh = !isCozy && ai.state === 'bigLaugh';
    const isHopWalk = ai.state === 'hopWalk';

    const lookDx = ai.lureActive
      ? Math.max(-1, Math.min(1, (ai.lureX - ai.x) * 0.7))
      : ai.pointerActive
      ? Math.max(-1, Math.min(1, (ai.pointerX - ai.x) * 0.42))
      : Math.sin(nowSec * 0.75) * 0.22;
    const lookDy = ai.pointerActive
      ? Math.max(-0.4, Math.min(0.65, (ai.pointerY - (FLOOR_Y + 0.55)) * 0.35))
      : isCurious
      ? 0.25
      : 0.04;

    const bodyYaw = sBodyYaw.step(isHopWalk ? ai.dir * 0.45 : lookDx * 0.22, dt);
    const headYaw = sHeadYaw.step(isCozy ? Math.sin(nowSec * 1.1) * 0.12 : lookDx * 0.34, dt);
    const headPitch = sHeadPitch.step(isLaugh ? -0.14 : -lookDy * 0.24 + groove * 0.08, dt);
    const headRoll = sHeadRoll.step(
      isCurious
        ? 0.22 + Math.sin(nowSec * 1.8) * 0.06
        : isLaugh
        ? Math.sin(nowSec * 6.0) * 0.16
        : isCozy
        ? Math.sin(nowSec * 1.6) * 0.08
        : Math.sin(nowSec * (isPlaying ? 3.2 : 1.1)) * (isPlaying ? 0.11 : 0.04) - lookDx * 0.10,
      dt,
    );

    const squash = sSquash.step(
      ai.hopY > 0.04
        ? 1.12
        : isCozy
        ? 0.88 + Math.sin(nowSec * 2.1) * 0.03
        : 1.0 - groove * 0.085 + Math.sin(nowSec * 2.4) * 0.02,
      dt,
    );

    // Smooth morph between round cotton puffball (bottom-left/right) and bouncy peanut mochi (center/top-right)!
    const ballMorph = sBallMorph.step(isCozy || isCurious ? 1.0 : 0.0, dt);
    const claspAmt = sClasp.step(isClasp ? 1.0 : 0.0, dt);
    const waveAmt = sWave.step(isLaugh ? 1.0 : 0.0, dt);
    const qScale = sQuestion.step(isCurious ? 1.0 : 0.0, dt);
    const earL = sEarL.step(ai.earTargetL + groove * 0.18, dt);
    const earR = sEarR.step(ai.earTargetR + groove * 0.18, dt);
    const eyeYaw = sEyeYaw.step(Math.max(-0.34, Math.min(0.34, lookDx * 0.38 - headYaw * 0.25)), dt);
    const eyePitch = sEyePitch.step(Math.max(-0.28, Math.min(0.28, -lookDy * 0.30 - headPitch * 0.25)), dt);

    // 6. Apply Plush Mochi Geometry & Mimetic Expressions
    const purrBuzz = ai.hoveringCat ? Math.sin(nowSec * 38) * 0.005 : 0;
    catMover.position.set(ai.x + purrBuzz, 0, 0);
    catBounceAnchor.position.y = ai.hopY;
    catBounceAnchor.rotation.y = bodyYaw;

    // Jelly volume-preserving squash & stretch
    const invSqrt = 1 / Math.sqrt(Math.max(0.68, squash));
    mochiBodyPivot.scale.set(
      invSqrt * (1 + ballMorph * 0.18),
      squash * (1 - ballMorph * 0.06),
      invSqrt * (1 + ballMorph * 0.14),
    );
    mochiBodyPivot.position.y = 0.23 * squash;
    mochiBodyPivot.rotation.z = isHopWalk ? Math.sin(ai.walkBouncePhase) * 0.10 : headRoll * 0.28;

    // Head settles cozily deeper into the round cotton ball when ballMorph -> 1 (exact bottom-left/right look!)
    headPivot.position.set(0, 0.255 - ballMorph * 0.125, 0.02 + ballMorph * 0.015);
    headPivot.rotation.order = 'YXZ';
    headPivot.rotation.set(headPitch, headYaw, headRoll);

    // Expressive stubby white mittens:
    // - claspJoy: both paws press adorably together right beneath the mouth/chin (exact center kitty!)
    // - bigLaugh: both paws lift outward & bounce enthusiastically!
    // - round ball (cozy/curious): paws tuck gently down into the plush fluff!
    const claspWiggle = isClasp ? Math.sin(nowSec * 7.5) * 0.08 : 0;
    const cheerWave = isLaugh ? Math.sin(nowSec * 9.5) * 0.36 : 0;

    pawL.position.set(
      -0.20 + claspAmt * 0.132 - waveAmt * 0.045,
      0.09 + claspAmt * 0.198 + waveAmt * 0.13 - ballMorph * 0.05,
      0.145 + claspAmt * 0.155,
    );
    pawL.rotation.set(
      -0.28 - claspAmt * 1.72 - waveAmt * 2.02 + claspWiggle,
      claspAmt * 0.48,
      0.18 + claspAmt * 0.46 + waveAmt * 0.62 + cheerWave,
    );
    pawL.visible = ballMorph < 0.82;

    pawR.position.set(
      0.20 - claspAmt * 0.132 + waveAmt * 0.045,
      0.09 + claspAmt * 0.198 + waveAmt * 0.13 - ballMorph * 0.05,
      0.145 + claspAmt * 0.155,
    );
    pawR.rotation.set(
      -0.28 - claspAmt * 1.72 - waveAmt * 2.02 - claspWiggle,
      -claspAmt * 0.48,
      -0.18 - claspAmt * 0.46 - waveAmt * 0.62 - cheerWave,
    );
    pawR.visible = ballMorph < 0.82;

    // Tiny feet kick playfully when hopping/waddling
    const footKick = isHopWalk ? Math.sin(ai.walkBouncePhase) * 0.05 : ai.hopY > 0.05 ? 0.04 : 0;
    footL.position.set(-0.135, -0.205 + Math.max(0, footKick), 0.095 + footKick * 0.8);
    footR.position.set(0.135, -0.205 + Math.max(0, -footKick), 0.095 - footKick * 0.8);

    // Cute pom-pom tail wags happily behind
    tailPivot.rotation.y = Math.sin(nowSec * (isLaugh || isClasp ? 8.5 : 3.4)) * 0.35;
    tailPivot.rotation.x = Math.cos(nowSec * 3.4) * 0.12;

    // Ears perk and relax gently with follow-through
    const earRelax = isCozy ? 0.25 : 0;
    earLPivot.rotation.z = 0.42 + earRelax + earL - headRoll * 0.25;
    earRPivot.rotation.z = -0.42 - earRelax - earR - headRoll * 0.25;

    // Eyes: glossy button gaze / fast blink squish / cozy -  - squint
    eyeLPivot.rotation.set(eyePitch, eyeYaw, 0);
    eyeRPivot.rotation.set(eyePitch, eyeYaw, 0);
    const blinkSquish = ai.blinkProgress > 0 ? Math.max(0.08, 1 - Math.sin(ai.blinkProgress)) : 1;
    eyeLPivot.scale.y = blinkSquish;
    eyeRPivot.scale.y = blinkSquish;

    eyeGroupOpen.visible = !isCozy;
    eyeGroupSquint.visible = isCozy;
    // Tiny horizontal puzzled brows pop gently on curious / clasp states
    browGroup.visible = isCurious || isClasp;
    browL.position.y = 0.095 + (isCurious ? 0.012 : 0);
    browR.position.y = 0.095 + (isCurious ? 0.016 : 0);
    browL.rotation.z = isCurious ? 0.14 : 0.05;
    browR.rotation.z = isCurious ? -0.14 : -0.05;

    // Mimetic mouths: open rosy :D laugh/gasp vs cozy wide -ω- vs sweet :3
    const showOpenMouth = isClasp || isLaugh;
    mouthOpen.visible = showOpenMouth;
    mouthCozy.visible = isCozy;
    mouthCalm.visible = !showOpenMouth && !isCozy;
    if (showOpenMouth) {
      const mScale = isLaugh ? 1.22 + groove * 0.18 : 0.96 + groove * 0.22;
      mouthOpen.scale.set(mScale, mScale, 1);
    }

    // Rosy blushes glow slightly warmer when cozy/laughing
    blushSoftMat.opacity = isCozy || isLaugh ? 0.44 : 0.28;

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

    // Grounded contact shadow adapts smoothly to bouncy mochi hops
    const shadowScale = (1 + ballMorph * 0.14) * Math.max(0.6, 1 - ai.hopY * 0.42);
    groundShadow.scale.setScalar(shadowScale);
    shadowMat.opacity = Math.max(0.22, 0.85 - ai.hopY * 0.48);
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
      textures.dispose();
      [
        bodyCoreMat, headCoreMat, pinkMat, noseMat, eyeMat, lineMat, mouthCavMat,
        blushSoftMat, whiskerMat, pearlQMat, shadowMat, bokehSpriteMat, catHitMat, floorHitMat,
      ].forEach(m => m.dispose());
    },
  };
}
