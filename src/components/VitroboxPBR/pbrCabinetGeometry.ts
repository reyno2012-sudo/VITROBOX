/**
 * [INPUT]: depends on three and PBRMaterialPack from pbrMaterials
 * [OUTPUT]: exports CABINET_DIMS, PBRCabinetRig, buildPBRCabinetRig
 * [POS]: pure Three.js CAD geometry builder for the MORROR ART A2 inspired CNC aluminum unibody, beveled AR optical glass, coaxial copper-coil transparent speakers, and side hardware controls
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';
import type { PBRMaterialPack } from './pbrMaterials';

/** Exact 1:100 scaled dimensions matching GeminiCabinet (850 x 503 x 130 CSS px). */
export const CABINET_DIMS = {
  width: 8.5,
  height: 5.03,
  depth: 1.3,
  outerRadius: 0.16,
  bezelWidth: 0.32,
  innerWidth: 7.86,
  innerHeight: 4.39,
  innerRadius: 0.045,
  halfW: 4.25,
  halfH: 2.515,
  halfD: 0.65,
  innerHalfW: 3.93,
  innerHalfH: 2.195,
  frontGlassZ: 0.595,
  rearGlassZ: -0.595,
  wooferTL: { x: -2.73, y: 0.715, r: 0.98, side: 'left' as const },
  wooferBR: { x: 2.73, y: -1.155, r: 0.98, side: 'right' as const },
} as const;

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false);
  s.lineTo(hw, hh - cr);
  s.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false);
  s.lineTo(-hw + cr, hh);
  s.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false);
  s.lineTo(-hw, -hh + cr);
  s.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false);
  return s;
}

function createRoundedRectHolePath(w: number, h: number, r: number): THREE.Path {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const p = new THREE.Path();
  // Clockwise hole winding inside counter-clockwise outer shape
  p.moveTo(-hw + cr, hh);
  p.lineTo(hw - cr, hh);
  p.absarc(hw - cr, hh - cr, cr, Math.PI / 2, 0, true);
  p.lineTo(hw, -hh + cr);
  p.absarc(hw - cr, -hh + cr, cr, 0, -Math.PI / 2, true);
  p.lineTo(-hw + cr, -hh);
  p.absarc(-hw + cr, -hh + cr, cr, -Math.PI / 2, -Math.PI, true);
  p.lineTo(-hw, hh - cr);
  p.absarc(-hw + cr, hh - cr, cr, Math.PI, Math.PI / 2, true);
  return p;
}

function createHollowFrameGeo(
  outerW: number,
  outerH: number,
  outerR: number,
  innerW: number,
  innerH: number,
  innerR: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments: number,
): THREE.ExtrudeGeometry {
  // Compensate for ExtrudeGeometry expanding outer edges and shrinking inner holes by bevelSize
  const adjOuterW = Math.max(0.05, outerW - bevelSize * 2);
  const adjOuterH = Math.max(0.05, outerH - bevelSize * 2);
  const adjOuterR = Math.max(0.01, outerR - bevelSize);
  const adjInnerW = innerW + bevelSize * 2;
  const adjInnerH = innerH + bevelSize * 2;
  const adjInnerR = Math.max(0.01, innerR + bevelSize);

  const shape = createRoundedRectShape(adjOuterW, adjOuterH, adjOuterR);
  shape.holes.push(createRoundedRectHolePath(adjInnerW, adjInnerH, adjInnerR));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelOffset: 0,
    bevelSegments,
    curveSegments: 20,
  });
  // Normalize tri-planar UVs cleanly onto cabinet width/height/depth so fluted ribs, brushed grain, and sandblast stay uniform
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    if (Math.abs(nx) > 0.7) {
      uv.setXY(i, (pz / CABINET_DIMS.depth) * 0.25 + 0.5, (py + outerH / 2) / outerH);
    } else if (Math.abs(ny) > 0.7) {
      uv.setXY(i, (px + outerW / 2) / outerW, (pz / CABINET_DIMS.depth) * 0.25 + 0.5);
    } else {
      uv.setXY(i, (px + outerW / 2) / outerW, (py + outerH / 2) / outerH);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds a flat optical glass pane geometry with normalized [0..1] UVs,
 * optionally cutting clean circular apertures for the coaxial speaker units.
 */
function createOpticalGlassPlaneGeo(
  w: number,
  h: number,
  cutouts: ReadonlyArray<{ x: number; y: number; r: number }>,
): THREE.ShapeGeometry {
  const shape = createRoundedRectShape(w, h, 0.02);
  for (const hole of cutouts) {
    const p = new THREE.Path();
    p.absarc(hole.x, hole.y, hole.r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  const geo = new THREE.ShapeGeometry(shape, 40);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

export interface WooferRigHandle {
  group: THREE.Group;
  surround: THREE.Mesh;
  innerClamp: THREE.Mesh;
  diaphragm: THREE.Mesh;
  diaphragmMat: THREE.ShaderMaterial;
  hitMesh: THREE.Mesh;
  baseSurroundZ: number;
  baseInnerClampZ: number;
  baseDiaphragmZ: number;
}

export interface PBRCabinetRig {
  backRoot: THREE.Group;
  frontRoot: THREE.Group;
  cavityLightTL: THREE.PointLight;
  cavityLightBR: THREE.PointLight;
  woofers: WooferRigHandle[];
  speakersGroup: THREE.Group;
  frontGlassWithCutouts: THREE.Mesh;
  frontGlassSolid: THREE.Mesh;
  knobInteractive: THREE.Object3D;
  knobRing: THREE.Mesh;
  groundShadowMesh: THREE.Mesh;
  setTranslucentCore: (visible: boolean, tlHex: string, brHex: string) => void;
  dispose: () => void;
}

/**
 * Builds a single MORROR ART A2 coaxial transparent acoustic driver assembly:
 * - Milled horizontal cantilever mounting arm to inner anodized wall
 * - Deep rear cylindrical metal shroud extending into cavity
 * - Brushed warm copper-bronze voice-coil ring visible inside the open bore
 * - Stepped matte-black outer retainer flange
 * - Sculpted matte elastomer half-roll surround (bass excursion animated)
 * - Inverted spherical-cap concave transparent glass diaphragm (bass excursion animated)
 */
function buildCoaxialWoofer(
  cfg: { x: number; y: number; r: number; side: 'left' | 'right' },
  mats: PBRMaterialPack,
  disposables: THREE.BufferGeometry[],
): WooferRigHandle {
  const { x, y, r, side } = cfg;
  const group = new THREE.Group();
  group.position.set(x, y, 0);

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // 1. Horizontal milled cantilever mounting bridge from inner cavity wall into barrel
  const wallX = side === 'left' ? -CABINET_DIMS.innerHalfW : CABINET_DIMS.innerHalfW;
  const barrelJoinX = side === 'left' ? x - r * 0.88 : x + r * 0.88;
  const armLen = Math.abs(barrelJoinX - wallX) + 0.08;
  const armCenterX = (wallX + barrelJoinX) / 2 - x;
  const armGeo = track(new THREE.BoxGeometry(armLen, r * 0.28, 0.36));
  const armMesh = new THREE.Mesh(armGeo, mats.speakerBarrel);
  armMesh.position.set(armCenterX, 0, 0.34);
  group.add(armMesh);

  // Subtle top chamfer accent strip on the cantilever arm
  const armHighlightGeo = track(new THREE.BoxGeometry(armLen - 0.02, 0.014, 0.34));
  const armHighlight = new THREE.Mesh(armHighlightGeo, mats.cncChamfer);
  armHighlight.position.set(armCenterX, r * 0.142, 0.34);
  group.add(armHighlight);

  // 2. Deep cylindrical machined barrel projecting backward into cavity (Z: +0.58 -> +0.02)
  const barrelProfile = [
    new THREE.Vector2(r * 0.64, 0.02),
    new THREE.Vector2(r * 0.83, 0.02),
    new THREE.Vector2(r * 0.88, 0.07),
    new THREE.Vector2(r * 0.90, 0.44),
    new THREE.Vector2(r * 1.0, 0.50),
    new THREE.Vector2(r * 1.0, 0.595),
    new THREE.Vector2(r * 0.96, 0.618), // Outer front beveled retainer lip
    new THREE.Vector2(r * 0.81, 0.618),
    new THREE.Vector2(r * 0.78, 0.585),
    new THREE.Vector2(r * 0.65, 0.56),
    new THREE.Vector2(r * 0.64, 0.02),
  ];
  const barrelGeo = track(new THREE.LatheGeometry(barrelProfile, 64));
  barrelGeo.rotateX(Math.PI / 2); // Lathe revolves around Y -> map Y to +Z
  const barrelMesh = new THREE.Mesh(barrelGeo, mats.speakerBarrel);
  group.add(barrelMesh);

  // Crisp subtle CNC machined highlight micro-ring on the outer retainer bevel
  const bezelLipGeo = track(new THREE.TorusGeometry(r * 0.965, 0.009, 12, 72));
  const bezelLip = new THREE.Mesh(bezelLipGeo, mats.cncChamfer);
  bezelLip.position.z = 0.616;
  group.add(bezelLip);

  // 3. MORROR A2 Signature Copper-Bronze Voice-Coil / Magnet Ring inside open barrel bore
  const coilGeo = track(new THREE.CylinderGeometry(r * 0.625, r * 0.625, 0.34, 64, 1, true));
  coilGeo.rotateX(Math.PI / 2);
  const coilMesh = new THREE.Mesh(coilGeo, mats.copperVoiceCoil);
  coilMesh.position.z = 0.34;
  group.add(coilMesh);

  // Front chamfered copper coil collar ring visible when peering slightly off-axis
  const coilCollarGeo = track(new THREE.TorusGeometry(r * 0.615, 0.018, 12, 64));
  const coilCollar = new THREE.Mesh(coilCollarGeo, mats.copperVoiceCoil);
  coilCollar.position.z = 0.505;
  group.add(coilCollar);

  // 4 tiny symmetrical internal mounting posts around the copper voice coil (from exploded diagram)
  const postGeo = track(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 10));
  postGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const post = new THREE.Mesh(postGeo, mats.screwMetal);
    post.position.set(Math.cos(ang) * r * 0.72, Math.sin(ang) * r * 0.72, 0.45);
    group.add(post);
  }

  // 4. Sculpted Matte Elastomer Half-Roll Suspension Surround (animated with bass excursion)
  const surroundGeo = track(new THREE.TorusGeometry(r * 0.70, r * 0.105, 24, 72));
  surroundGeo.scale(1, 1, 0.58);
  const surround = new THREE.Mesh(surroundGeo, mats.speakerSurround);
  const baseSurroundZ = 0.602;
  surround.position.z = baseSurroundZ;
  group.add(surround);

  // Inner matte clamping ring between rubber surround and concave glass diaphragm (moves with cone!)
  const innerClampGeo = track(new THREE.TorusGeometry(r * 0.585, 0.016, 12, 64));
  const innerClamp = new THREE.Mesh(innerClampGeo, mats.steppedBezelDark);
  const baseInnerClampZ = 0.596;
  innerClamp.position.z = baseInnerClampZ;
  group.add(innerClamp);

  // 5. Inverted Concave Spherical-Cap Transparent Glass Diaphragm (center stays crystal clear)
  const bowlR = r * 0.578;
  const segments = 48;
  const rings = 14;
  const bowlGeo = track(new THREE.CircleGeometry(bowlR, segments));
  // Rebuild as concentric radial grid so we can dish Z inward cleanly with smooth normals
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const dishDepth = r * 0.145;

  for (let ri = 0; ri <= rings; ri++) {
    const t = ri / rings;
    const rad = t * bowlR;
    // Smooth spherical-parabolic concavity: deepest at center (-dishDepth), flush (0) at rim
    const zOffset = -dishDepth * (1 - t * t);
    for (let si = 0; si <= segments; si++) {
      const theta = (si / segments) * Math.PI * 2;
      const px = Math.cos(theta) * rad;
      const py = Math.sin(theta) * rad;
      positions.push(px, py, zOffset);
      uvs.push(0.5 + (px / bowlR) * 0.5, 0.5 + (py / bowlR) * 0.5);
    }
  }
  const stride = segments + 1;
  for (let ri = 0; ri < rings; ri++) {
    for (let si = 0; si < segments; si++) {
      const a = ri * stride + si;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const concaveGeo = track(new THREE.BufferGeometry());
  concaveGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  concaveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  concaveGeo.setIndex(indices);
  concaveGeo.computeVertexNormals();
  bowlGeo.dispose();

  // Dedicated cloned shader per woofer so Left & Right glass diaphragms respond independently to stereo L/R audio!
  const diaphragmMat = mats.concaveGlassDiaphragm.clone();
  const diaphragm = new THREE.Mesh(concaveGeo, diaphragmMat);
  const baseDiaphragmZ = 0.596;
  diaphragm.position.z = baseDiaphragmZ;
  diaphragm.renderOrder = 14;
  group.add(diaphragm);

  // Invisible hit disc for click-to-pulse raycasting
  const hitGeo = track(new THREE.CircleGeometry(r, 32));
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.z = 0.625;
  hitMesh.userData = { action: 'pulse' };
  group.add(hitMesh);

  return {
    group,
    surround,
    innerClamp,
    diaphragm,
    diaphragmMat,
    hitMesh,
    baseSurroundZ,
    baseInnerClampZ,
    baseDiaphragmZ,
  };
}

/**
 * Constructs the dual-pass industrial MORROR ART A2 PBR hardware rig:
 * - backRoot: rear unibody aluminum housing, inner cavity walls, rear optical glass,
 *   side emerald rotary knob, Torx screws, vertical branding, recessed I/O cutout,
 *   isolation feet, and grounded studio contact shadow.
 * - frontRoot: precision CNC beveled front bezel, 3-tier inner stepped rabbet,
 *   5mm beveled AR optical glass pane, and coaxial transparent glass speakers.
 */
export function buildPBRCabinetRig(mats: PBRMaterialPack): PBRCabinetRig {
  const backRoot = new THREE.Group();
  const frontRoot = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const {
    width, height, outerRadius, innerWidth, innerHeight, innerRadius,
    halfW, halfH, halfD, innerHalfW, innerHalfH, frontGlassZ, rearGlassZ,
  } = CABINET_DIMS;

  // =========================================================================
  // BACK ROOT (Rendered behind the clipped live DOM chamber)
  // =========================================================================

  // 1. Main Rear Unibody Aluminum Shell (Z: -0.65 -> +0.365) with smooth CNC rear bevel
  const rearShellGeo = track(
    createHollowFrameGeo(
      width, height, outerRadius,
      innerWidth, innerHeight, innerRadius,
      0.975, 0.018, 0.016, 4,
    ),
  );
  const rearShell = new THREE.Mesh(rearShellGeo, mats.bodyMetal);
  rearShell.position.z = -halfD + 0.018;
  backRoot.add(rearShell);

  // Recessed 0.8mm CNC assembly parting seam collar between rear unibody and front bezel
  const partingGeo = track(
    createHollowFrameGeo(
      width - 0.022, height - 0.022, Math.max(0.02, outerRadius - 0.011),
      innerWidth + 0.02, innerHeight + 0.02, innerRadius,
      0.03, 0, 0, 1,
    ),
  );
  const partingMesh = new THREE.Mesh(partingGeo, mats.steppedBezelDark);
  partingMesh.position.z = 0.358;
  backRoot.add(partingMesh);

  // 2. Four Satin-Anodized Inner Cavity Walls (catch real dynamic colored aura bounce!)
  const wallDepth = 1.18;
  const topBottomGeo = track(new THREE.PlaneGeometry(innerWidth, wallDepth));
  const leftRightGeo = track(new THREE.PlaneGeometry(wallDepth, innerHeight));

  const innerTop = new THREE.Mesh(topBottomGeo, mats.innerWallMetal);
  innerTop.rotation.x = Math.PI / 2;
  innerTop.position.set(0, innerHalfH - 0.002, 0.0);
  backRoot.add(innerTop);

  const innerBottom = new THREE.Mesh(topBottomGeo, mats.innerWallMetal);
  innerBottom.rotation.x = -Math.PI / 2;
  innerBottom.position.set(0, -innerHalfH + 0.002, 0.0);
  backRoot.add(innerBottom);

  const innerLeft = new THREE.Mesh(leftRightGeo, mats.innerWallMetal);
  innerLeft.rotation.y = Math.PI / 2;
  innerLeft.position.set(-innerHalfW + 0.002, 0, 0.0);
  backRoot.add(innerLeft);

  const innerRight = new THREE.Mesh(leftRightGeo, mats.innerWallMetal);
  innerRight.rotation.y = -Math.PI / 2;
  innerRight.position.set(innerHalfW - 0.002, 0, 0.0);
  backRoot.add(innerRight);

  // Dynamic interior cavity bounce lights driven by active AURA theme colors
  const cavityLightTL = new THREE.PointLight('#38bdf8', 5.2, 11, 1.55);
  cavityLightTL.position.set(-2.4, 0.72, -0.05);
  backRoot.add(cavityLightTL);

  const cavityLightBR = new THREE.PointLight('#fb923c', 4.6, 11, 1.55);
  cavityLightBR.position.set(2.4, -0.9, -0.05);
  backRoot.add(cavityLightBR);

  // 3. Rear Translucent Optical Backlight Glass Pane (Z = -0.595)
  const rearGlassGeo = track(new THREE.PlaneGeometry(innerWidth - 0.01, innerHeight - 0.01));
  const rearGlass = new THREE.Mesh(rearGlassGeo, mats.rearBacklightGlass);
  rearGlass.position.z = rearGlassZ;
  backRoot.add(rearGlass);

  // Rear dark optical rim gasket framing the back glass
  const rearRimGeo = track(
    createHollowFrameGeo(
      innerWidth + 0.04, innerHeight + 0.04, innerRadius + 0.01,
      innerWidth - 0.04, innerHeight - 0.04, innerRadius,
      0.04, 0, 0, 1,
    ),
  );
  const rearRim = new THREE.Mesh(rearRimGeo, mats.rubberGasket);
  rearRim.position.z = rearGlassZ - 0.02;
  backRoot.add(rearRim);

  // 4. Right-Flank Industrial Micro-Details (MORROR ART A2 signature hardware)
  const rightFlank = new THREE.Group();
  rightFlank.position.set(halfW + 0.015, 0, 0);
  rightFlank.rotation.y = Math.PI / 2;
  backRoot.add(rightFlank);

  // 4a. Anodized Emerald-Green Radial-Knurled Rotary Knob (clickable Play/Pause)
  const knobGroup = new THREE.Group();
  knobGroup.position.set(0.02, 0.48, 0.0);
  rightFlank.add(knobGroup);

  // Dark chamfered housing well around knob
  const knobWellGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.016, 48));
  knobWellGeo.rotateX(Math.PI / 2);
  const knobWell = new THREE.Mesh(knobWellGeo, mats.steppedBezelDark);
  knobWell.position.z = 0.004;
  knobGroup.add(knobWell);

  // Emerald anodized knurled outer ring
  const knobRingGeo = track(new THREE.CylinderGeometry(0.37, 0.385, 0.075, 64, 1, false));
  knobRingGeo.rotateX(Math.PI / 2);
  const knobRing = new THREE.Mesh(knobRingGeo, mats.knurledKnobRing);
  knobRing.position.z = 0.036;
  knobRing.userData = { action: 'play' };
  knobGroup.add(knobRing);

  // Recessed matte-black central tactile push-button
  const knobCapGeo = track(new THREE.CylinderGeometry(0.24, 0.25, 0.068, 48));
  knobCapGeo.rotateX(Math.PI / 2);
  const knobCap = new THREE.Mesh(knobCapGeo, mats.knobCenterCap);
  knobCap.position.z = 0.042;
  knobCap.userData = { action: 'play' };
  knobGroup.add(knobCap);

  // Thin crisp metallic ring between emerald knurl & central cap
  const knobSeamGeo = track(new THREE.TorusGeometry(0.248, 0.008, 10, 48));
  const knobSeam = new THREE.Mesh(knobSeamGeo, mats.steppedBezelDark);
  knobSeam.position.z = 0.075;
  knobGroup.add(knobSeam);

  // 4b. Two Precision Recessed Countersunk Hex/Torx Screws near top corners of right flank
  const screwRimGeo = track(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 20));
  screwRimGeo.rotateX(Math.PI / 2);
  const screwSocketGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 6));
  screwSocketGeo.rotateX(Math.PI / 2);
  for (const [sx, sy] of [[-0.36, 1.98], [0.36, 1.98], [0.0, -1.98]] as const) {
    const rim = new THREE.Mesh(screwRimGeo, mats.screwMetal);
    rim.position.set(sx, sy, 0.006);
    rightFlank.add(rim);
    const socket = new THREE.Mesh(screwSocketGeo, mats.ioPortDark);
    socket.position.set(sx, sy, 0.008);
    rightFlank.add(socket);
  }

  // 4c. Vertical Laser-Etched Branding on right flank
  const brandGeo = track(new THREE.PlaneGeometry(0.32, 1.32));
  const brandMesh = new THREE.Mesh(brandGeo, mats.sideEngraving);
  brandMesh.position.set(0.02, -0.78, 0.006);
  rightFlank.add(brandMesh);

  // 4c-2. Precision Machined "REYNO Lab" Micro-Plaque on lower-rear corner of right flank
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0.295, -2.205, 0.004);
  rightFlank.add(plaqueGroup);

  const plaqueBaseGeo = track(new THREE.BoxGeometry(0.495, 0.146, 0.010));
  const plaqueBase = new THREE.Mesh(plaqueBaseGeo, mats.cncChamfer);
  plaqueBase.position.z = 0.002;
  plaqueGroup.add(plaqueBase);

  const plaqueFaceGeo = track(new THREE.PlaneGeometry(0.482, 0.136));
  const plaqueFace = new THREE.Mesh(plaqueFaceGeo, mats.reynoLabBadge);
  plaqueFace.position.z = 0.0085;
  plaqueGroup.add(plaqueFace);

  // 4d. Hidden Lower Pill-Shaped Recessed I/O Cutout with Emerald Trim (left flank lower)
  const leftFlank = new THREE.Group();
  leftFlank.position.set(-halfW - 0.015, 0, 0);
  leftFlank.rotation.y = -Math.PI / 2;
  backRoot.add(leftFlank);

  const ioTrimShape = createRoundedRectShape(0.86, 0.24, 0.11);
  ioTrimShape.holes.push(createRoundedRectHolePath(0.78, 0.16, 0.075));
  const ioTrimGeo = track(new THREE.ExtrudeGeometry(ioTrimShape, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }));
  const ioTrim = new THREE.Mesh(ioTrimGeo, mats.ioTrimGreen);
  ioTrim.position.set(0.0, -1.85, 0.0);
  leftFlank.add(ioTrim);

  const ioBackGeo = track(new THREE.PlaneGeometry(0.76, 0.15));
  const ioBack = new THREE.Mesh(ioBackGeo, mats.ioPortDark);
  ioBack.position.set(0.0, -1.85, 0.003);
  leftFlank.add(ioBack);

  // Miniature DC jack + USB-C + dual rectangular acoustic/data ports inside the recessed pill
  const dcGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 18));
  dcGeo.rotateX(Math.PI / 2);
  const dcPort = new THREE.Mesh(dcGeo, mats.screwMetal);
  dcPort.position.set(-0.25, -1.85, 0.006);
  leftFlank.add(dcPort);

  const usbGeo = track(new THREE.BoxGeometry(0.11, 0.042, 0.01));
  const usbPort = new THREE.Mesh(usbGeo, mats.screwMetal);
  usbPort.position.set(-0.04, -1.85, 0.006);
  leftFlank.add(usbPort);

  const portGeo = track(new THREE.BoxGeometry(0.12, 0.055, 0.01));
  const portA = new THREE.Mesh(portGeo, mats.screwMetal);
  portA.position.set(0.13, -1.85, 0.006);
  leftFlank.add(portA);
  const portB = new THREE.Mesh(portGeo, mats.screwMetal);
  portB.position.set(0.28, -1.85, 0.006);
  leftFlank.add(portB);

  // 5. Four Low-Profile Dark Cylindrical Isolation Feet beneath the cabinet
  const footGeo = track(new THREE.CylinderGeometry(0.22, 0.24, 0.075, 28));
  for (const fx of [-3.35, 3.35]) {
    for (const fz of [-0.32, 0.32]) {
      const foot = new THREE.Mesh(footGeo, mats.isolationFoot);
      foot.position.set(fx, -halfH - 0.042, fz);
      backRoot.add(foot);
    }
  }

  // 6. Grounded Studio Tabletop Contact Shadow Plane right under the feet
  const shadowGeo = track(new THREE.PlaneGeometry(width * 1.24, 3.6));
  const groundShadowMesh = new THREE.Mesh(shadowGeo, mats.groundShadow);
  groundShadowMesh.rotation.x = -Math.PI / 2;
  groundShadowMesh.position.set(0, -halfH - 0.085, 0.04);
  backRoot.add(groundShadowMesh);

  // =========================================================================
  // FRONT ROOT (Rendered IN FRONT of the live DOM display with hardware Z-buffer)
  // =========================================================================

  // 1. Front Precision CNC Anodized Bezel Frame (Z: +0.382 -> +0.635) with real multi-segment bevel
  const frontBezelGeo = track(
    createHollowFrameGeo(
      width, height, outerRadius,
      innerWidth, innerHeight, innerRadius,
      0.22, 0.022, 0.02, 5,
    ),
  );
  const frontBezel = new THREE.Mesh(frontBezelGeo, mats.bodyMetal);
  frontBezel.position.z = 0.398;
  frontRoot.add(frontBezel);

  // 2. Dedicated 45-degree Diamond-Cut Outer CNC Chamfer Ring (catches directional HDRI softbox highlights!)
  const outerChamferGeo = track(
    createHollowFrameGeo(
      width + 0.006, height + 0.006, outerRadius + 0.003,
      width - 0.054, height - 0.054, Math.max(0.02, outerRadius - 0.027),
      0.008, 0.009, 0.008, 3,
    ),
  );
  const outerChamfer = new THREE.Mesh(outerChamferGeo, mats.cncChamfer);
  outerChamfer.position.z = 0.629;
  frontRoot.add(outerChamfer);

  // 3. Three-Tier Stepped Inner Aperture Bezel (matches MORROR A2 macro close-ups)
  //    Tier A: Crisp micro-beveled inner aperture lip catching grazing light
  const innerChamferLipGeo = track(
    createHollowFrameGeo(
      innerWidth + 0.062, innerHeight + 0.062, innerRadius + 0.031,
      innerWidth + 0.004, innerHeight + 0.004, innerRadius + 0.002,
      0.012, 0.008, 0.007, 3,
    ),
  );
  const innerChamferLip = new THREE.Mesh(innerChamferLipGeo, mats.cncChamfer);
  innerChamferLip.position.z = 0.625;
  frontRoot.add(innerChamferLip);

  //    Tier B: Recessed dark anodized step descending to the glass plane
  const innerStepGeo = track(
    createHollowFrameGeo(
      innerWidth + 0.028, innerHeight + 0.028, innerRadius + 0.012,
      innerWidth - 0.026, innerHeight - 0.026, Math.max(0.01, innerRadius - 0.012),
      0.042, 0.004, 0.004, 2,
    ),
  );
  const innerStep = new THREE.Mesh(innerStepGeo, mats.steppedBezelDark);
  innerStep.position.z = 0.578;
  frontRoot.add(innerStep);

  //    Tier C: Matte black rubber optical sealing gasket seating the 5mm glass slab
  const gasketGeo = track(
    createHollowFrameGeo(
      innerWidth - 0.012, innerHeight - 0.012, Math.max(0.01, innerRadius - 0.006),
      innerWidth - 0.046, innerHeight - 0.046, Math.max(0.01, innerRadius - 0.018),
      0.036, 0, 0, 1,
    ),
  );
  const gasketMesh = new THREE.Mesh(gasketGeo, mats.rubberGasket);
  gasketMesh.position.z = 0.564;
  frontRoot.add(gasketMesh);

  // 4. Front 5mm Beveled AR Optical Glass Slab (Z: +0.55 -> +0.598)
  //    4a. Main AR Optical Glass surface (cutout version when speakers are active, solid when hidden)
  const glassW = innerWidth - 0.024;
  const glassH = innerHeight - 0.024;
  const glassCutoutGeo = track(
    createOpticalGlassPlaneGeo(glassW, glassH, [
      { x: CABINET_DIMS.wooferTL.x, y: CABINET_DIMS.wooferTL.y, r: CABINET_DIMS.wooferTL.r * 0.94 },
      { x: CABINET_DIMS.wooferBR.x, y: CABINET_DIMS.wooferBR.y, r: CABINET_DIMS.wooferBR.r * 0.94 },
    ]),
  );
  const frontGlassWithCutouts = new THREE.Mesh(glassCutoutGeo, mats.frontOpticalGlass);
  frontGlassWithCutouts.position.z = frontGlassZ;
  frontGlassWithCutouts.renderOrder = 10;
  frontRoot.add(frontGlassWithCutouts);

  const glassSolidGeo = track(createOpticalGlassPlaneGeo(glassW, glassH, []));
  const frontGlassSolid = new THREE.Mesh(glassSolidGeo, mats.frontOpticalGlass);
  frontGlassSolid.position.z = frontGlassZ;
  frontGlassSolid.renderOrder = 10;
  frontGlassSolid.visible = false;
  frontRoot.add(frontGlassSolid);

  //    4b. Physical 5mm Glass Slab Beveled Edges (visible crystal thickness & TIR when rotated!)
  const glassThickness = 0.052;
  const edgeW = innerWidth - 0.036;
  const edgeH = innerHeight - 0.036;
  const hEdgeGeo = track(new THREE.BoxGeometry(edgeW, 0.016, glassThickness));
  const vEdgeGeo = track(new THREE.BoxGeometry(0.016, edgeH, glassThickness));

  const gEdgeTop = new THREE.Mesh(hEdgeGeo, mats.glassEdgeBevel);
  gEdgeTop.position.set(0, edgeH / 2 - 0.006, frontGlassZ - glassThickness / 2);
  gEdgeTop.renderOrder = 11;
  frontRoot.add(gEdgeTop);

  const gEdgeBottom = new THREE.Mesh(hEdgeGeo, mats.glassEdgeBevel);
  gEdgeBottom.position.set(0, -edgeH / 2 + 0.006, frontGlassZ - glassThickness / 2);
  gEdgeBottom.renderOrder = 11;
  frontRoot.add(gEdgeBottom);

  const gEdgeLeft = new THREE.Mesh(vEdgeGeo, mats.glassEdgeBevel);
  gEdgeLeft.position.set(-edgeW / 2 + 0.006, 0, frontGlassZ - glassThickness / 2);
  gEdgeLeft.renderOrder = 11;
  frontRoot.add(gEdgeLeft);

  const gEdgeRight = new THREE.Mesh(vEdgeGeo, mats.glassEdgeBevel);
  gEdgeRight.position.set(edgeW / 2 - 0.006, 0, frontGlassZ - glassThickness / 2);
  gEdgeRight.renderOrder = 11;
  frontRoot.add(gEdgeRight);

  // 5. Dual Asymmetric Coaxial Transparent Glass Speaker Units
  const speakersGroup = new THREE.Group();
  frontRoot.add(speakersGroup);

  const wooferTL = buildCoaxialWoofer(CABINET_DIMS.wooferTL, mats, disposables);
  const wooferBR = buildCoaxialWoofer(CABINET_DIMS.wooferBR, mats, disposables);
  speakersGroup.add(wooferTL.group, wooferBR.group);

  // 6. Dual-pass Translucent Shell Optical Core Bars (strictly active for Fluted Glass 017 & Frosted Glass 018!)
  // Embedded exclusively inside the bezel rim outside the inner glass aperture so they never enter the clear display.
  const coreTLMat = new THREE.MeshBasicMaterial({ color: '#22c7ff' });
  const coreBRMat = new THREE.MeshBasicMaterial({ color: '#ff7a29' });
  const coreBackGroup = new THREE.Group();
  const coreFrontGroup = new THREE.Group();
  coreBackGroup.visible = false;
  coreFrontGroup.visible = false;
  backRoot.add(coreBackGroup);
  frontRoot.add(coreFrontGroup);

  const buildCoreBars = (target: THREE.Group, zPos: number, zThick: number) => {
    const leftBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 3.6, zThick)), coreTLMat);
    leftBar.position.set(-halfW + 0.16, 0.35, zPos);
    const topLBar = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.14, zThick)), coreTLMat);
    topLBar.position.set(-2.0, halfH - 0.16, zPos);
    const rightBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 3.6, zThick)), coreBRMat);
    rightBar.position.set(halfW - 0.16, -0.35, zPos);
    const botRBar = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.14, zThick)), coreBRMat);
    botRBar.position.set(1.9, -halfH + 0.16, zPos);
    target.add(leftBar, topLBar, rightBar, botRBar);
  };
  buildCoreBars(coreBackGroup, -0.05, 0.52);
  buildCoreBars(coreFrontGroup, 0.44, 0.08);

  return {
    backRoot,
    frontRoot,
    cavityLightTL,
    cavityLightBR,
    woofers: [wooferTL, wooferBR],
    speakersGroup,
    frontGlassWithCutouts,
    frontGlassSolid,
    knobInteractive: knobGroup,
    knobRing,
    groundShadowMesh,
    setTranslucentCore(visible: boolean, tlHex: string, brHex: string) {
      coreBackGroup.visible = visible;
      coreFrontGroup.visible = visible;
      coreTLMat.color.set(tlHex);
      coreBRMat.color.set(brHex);
    },
    dispose() {
      disposables.forEach(g => g.dispose());
      coreTLMat.dispose();
      coreBRMat.dispose();
      [wooferTL, wooferBR].forEach(w => {
        w.diaphragmMat.dispose();
        if (w.hitMesh.material instanceof THREE.Material) w.hitMesh.material.dispose();
      });
    },
  };
}
