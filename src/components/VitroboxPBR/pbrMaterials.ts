/**
 * [INPUT]: depends on three, FrameMaterial from constants/frameMaterials, CMFSurfaceMapPack & CMFSurfaceMapKey from pbrStudioEnv
 * [OUTPUT]: exports PBRFinishPreset, PBR_FINISH_PRESETS, PBRMaterialPack, createPBRMaterialPack, applyFinishToMaterials
 * [POS]: 10-finish industrial CMF material library mapping VITROBOX finishes (Graphite, Anodized Silver, Anisotropic Brushed Steel, Bead-Blasted Tungsten CNC, PVD Champagne Gold, Kiln Ceramic Glaze, Fluted Glass, Frosted Translucent, Liquid Metal, Soft-Touch Vermilion) to Three.js PBR shaders plus REYNO Lab side plaque material
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';
import type { FrameMaterial } from '../../constants/frameMaterials';
import type { CMFSurfaceMapKey, CMFSurfaceMapPack } from './pbrStudioEnv';

export interface PBRFinishPreset {
  mapType: CMFSurfaceMapKey;
  normalScale: number;
  bodyColor: string;
  bodyMetalness: number;
  bodyRoughness: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  anisotropy?: number;
  iridescence?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: string;
  transmission?: number;
  thickness?: number;
  ior?: number;
  attenuationColor?: string;
  attenuationDistance?: number;
  envMapIntensity?: number;
  chamferColor: string;
  chamferMetalness: number;
  chamferRoughness: number;
  chamferClearcoat?: number;
  innerWallColor: string;
  innerWallRoughness: number;
  innerWallMetalness?: number;
  knobRingColor: string;
  knobAccentEmissive: string;
  engravingColor: string;
  badgeInk: string;
  badgeBg: string;
  badgeBorder: string;
  shellGlowRim?: number;
}

/**
 * Calibrated physical CMF values for all 10 VITROBOX industrial finishes.
 */
export const PBR_FINISH_PRESETS: Record<FrameMaterial['id'], PBRFinishPreset> = {
  graphite: {
    mapType: 'blastFine',
    normalScale: 0.055,
    bodyColor: '#2c3037',
    bodyMetalness: 0.88,
    bodyRoughness: 0.34,
    bodyClearcoat: 0.18,
    bodyClearcoatRoughness: 0.40,
    envMapIntensity: 1.45,
    chamferColor: '#7b8491',
    chamferMetalness: 0.95,
    chamferRoughness: 0.19,
    innerWallColor: '#15181d',
    innerWallRoughness: 0.24,
    innerWallMetalness: 0.72,
    knobRingColor: '#2cd663',
    knobAccentEmissive: '#0c401d',
    engravingColor: '#4ef082',
    badgeInk: '#e6edf4',
    badgeBg: '#171a20',
    badgeBorder: 'rgba(230, 237, 244, 0.38)',
  },
  anodized_silver: {
    mapType: 'blastFine',
    normalScale: 0.042,
    bodyColor: '#d4dbe3',
    bodyMetalness: 0.92,
    bodyRoughness: 0.27,
    bodyClearcoat: 0.14,
    bodyClearcoatRoughness: 0.34,
    envMapIntensity: 1.55,
    chamferColor: '#f7fbff',
    chamferMetalness: 0.99,
    chamferRoughness: 0.08,
    chamferClearcoat: 0.35,
    innerWallColor: '#8f99a6',
    innerWallRoughness: 0.26,
    innerWallMetalness: 0.78,
    knobRingColor: '#38bdf8',
    knobAccentEmissive: '#0c3654',
    engravingColor: '#273444',
    badgeInk: '#1c242e',
    badgeBg: '#e4eaf0',
    badgeBorder: 'rgba(28, 36, 46, 0.38)',
  },
  brushed_steel: {
    mapType: 'brushed',
    normalScale: 0.11,
    bodyColor: '#bec5ce',
    bodyMetalness: 0.97,
    bodyRoughness: 0.24,
    bodyClearcoat: 0.22,
    bodyClearcoatRoughness: 0.20,
    anisotropy: 0.95,
    envMapIntensity: 1.72,
    chamferColor: '#f2f6fa',
    chamferMetalness: 1.0,
    chamferRoughness: 0.07,
    chamferClearcoat: 0.40,
    innerWallColor: '#58606b',
    innerWallRoughness: 0.22,
    innerWallMetalness: 0.85,
    knobRingColor: '#d6dde6',
    knobAccentEmissive: '#1e242c',
    engravingColor: '#222830',
    badgeInk: '#181e26',
    badgeBg: '#cfd6df',
    badgeBorder: 'rgba(24, 30, 38, 0.42)',
  },
  beadblast_cnc: {
    mapType: 'blastCoarse',
    normalScale: 0.145,
    bodyColor: '#34373e',
    bodyMetalness: 0.78,
    bodyRoughness: 0.54,
    bodyClearcoat: 0.04,
    bodyClearcoatRoughness: 0.65,
    envMapIntensity: 1.22,
    chamferColor: '#ffffff',
    chamferMetalness: 1.0,
    chamferRoughness: 0.045,
    chamferClearcoat: 0.60,
    innerWallColor: '#1b1e23',
    innerWallRoughness: 0.36,
    innerWallMetalness: 0.65,
    knobRingColor: '#f97316',
    knobAccentEmissive: '#4d1f05',
    engravingColor: '#fb923c',
    badgeInk: '#f4f7fb',
    badgeBg: '#1c1f25',
    badgeBorder: 'rgba(255, 255, 255, 0.48)',
  },
  pvd_champagne: {
    mapType: 'none',
    normalScale: 0.0,
    bodyColor: '#dfc07c',
    bodyMetalness: 1.0,
    bodyRoughness: 0.065,
    bodyClearcoat: 0.72,
    bodyClearcoatRoughness: 0.04,
    anisotropy: 0.25,
    iridescence: 0.14,
    envMapIntensity: 1.88,
    chamferColor: '#fff3ce',
    chamferMetalness: 1.0,
    chamferRoughness: 0.035,
    chamferClearcoat: 0.80,
    innerWallColor: '#2b2217',
    innerWallRoughness: 0.22,
    innerWallMetalness: 0.82,
    knobRingColor: '#efd18a',
    knobAccentEmissive: '#4a3410',
    engravingColor: '#3b280b',
    badgeInk: '#ffeec2',
    badgeBg: '#271e10',
    badgeBorder: 'rgba(255, 232, 176, 0.55)',
  },
  ceramic_glaze: {
    mapType: 'ceramic',
    normalScale: 0.025,
    bodyColor: '#e8e2d6',
    bodyMetalness: 0.0,
    bodyRoughness: 0.16,
    bodyClearcoat: 1.0,
    bodyClearcoatRoughness: 0.05,
    iridescence: 0.06,
    sheen: 0.22,
    sheenRoughness: 0.5,
    sheenColor: '#fffbf2',
    ior: 1.54,
    envMapIntensity: 1.38,
    chamferColor: '#d7be92',
    chamferMetalness: 0.88,
    chamferRoughness: 0.18,
    chamferClearcoat: 0.50,
    innerWallColor: '#cfc8bc',
    innerWallRoughness: 0.28,
    innerWallMetalness: 0.08,
    knobRingColor: '#c8a872',
    knobAccentEmissive: '#3b2b12',
    engravingColor: '#786240',
    badgeInk: '#4e3f2a',
    badgeBg: '#f3ede2',
    badgeBorder: 'rgba(140, 114, 74, 0.48)',
  },
  fluted_glass: {
    mapType: 'fluted',
    normalScale: 0.92,
    bodyColor: '#dce9f0',
    bodyMetalness: 0.05,
    bodyRoughness: 0.10,
    bodyClearcoat: 1.0,
    bodyClearcoatRoughness: 0.04,
    iridescence: 0.26,
    transmission: 0.78,
    thickness: 1.25,
    ior: 1.52,
    attenuationColor: '#d4e8f2',
    attenuationDistance: 2.2,
    envMapIntensity: 1.85,
    chamferColor: '#edf6fb',
    chamferMetalness: 0.25,
    chamferRoughness: 0.08,
    chamferClearcoat: 1.0,
    innerWallColor: '#8ba4b4',
    innerWallRoughness: 0.18,
    innerWallMetalness: 0.35,
    knobRingColor: '#60a5fa',
    knobAccentEmissive: '#10345c',
    engravingColor: '#1f364a',
    badgeInk: '#162838',
    badgeBg: '#e4f0f6',
    badgeBorder: 'rgba(22, 40, 56, 0.42)',
    shellGlowRim: 0.72,
  },
  frosted_poly: {
    mapType: 'frosted',
    normalScale: 0.14,
    bodyColor: '#e6eef2',
    bodyMetalness: 0.0,
    bodyRoughness: 0.44,
    bodyClearcoat: 0.22,
    bodyClearcoatRoughness: 0.38,
    iridescence: 0.08,
    sheen: 0.45,
    sheenRoughness: 0.5,
    sheenColor: '#ffffff',
    transmission: 0.66,
    thickness: 1.4,
    ior: 1.49,
    attenuationColor: '#e4eef5',
    attenuationDistance: 1.8,
    envMapIntensity: 1.35,
    chamferColor: '#f3f8fc',
    chamferMetalness: 0.15,
    chamferRoughness: 0.28,
    chamferClearcoat: 0.35,
    innerWallColor: '#b4c2cc',
    innerWallRoughness: 0.38,
    innerWallMetalness: 0.12,
    knobRingColor: '#fb923c',
    knobAccentEmissive: '#4d2208',
    engravingColor: '#334155',
    badgeInk: '#223040',
    badgeBg: '#edf3f7',
    badgeBorder: 'rgba(34, 48, 64, 0.36)',
    shellGlowRim: 0.85,
  },
  liquid_metal: {
    mapType: 'liquid',
    normalScale: 0.24,
    bodyColor: '#e8eef5',
    bodyMetalness: 1.0,
    bodyRoughness: 0.018,
    bodyClearcoat: 1.0,
    bodyClearcoatRoughness: 0.01,
    iridescence: 0.28,
    envMapIntensity: 2.25,
    chamferColor: '#ffffff',
    chamferMetalness: 1.0,
    chamferRoughness: 0.012,
    chamferClearcoat: 1.0,
    innerWallColor: '#6b7482',
    innerWallRoughness: 0.08,
    innerWallMetalness: 0.98,
    knobRingColor: '#e2e8f0',
    knobAccentEmissive: '#1e293b',
    engravingColor: '#1e2630',
    badgeInk: '#f4f8ff',
    badgeBg: '#171c24',
    badgeBorder: 'rgba(244, 248, 255, 0.56)',
  },
  soft_touch_vermilion: {
    mapType: 'softTouch',
    normalScale: 0.045,
    bodyColor: '#b82b12',
    bodyMetalness: 0.0,
    bodyRoughness: 0.82,
    bodyClearcoat: 0.0,
    bodyClearcoatRoughness: 0.85,
    sheen: 0.42,
    sheenRoughness: 0.72,
    sheenColor: '#eb5e38',
    ior: 1.46,
    envMapIntensity: 0.58,
    chamferColor: '#cb3a1d',
    chamferMetalness: 0.04,
    chamferRoughness: 0.68,
    chamferClearcoat: 0.02,
    innerWallColor: '#611608',
    innerWallRoughness: 0.68,
    innerWallMetalness: 0.04,
    knobRingColor: '#f7f3eb',
    knobAccentEmissive: '#383028',
    engravingColor: '#ffe4d8',
    badgeInk: '#fff4ee',
    badgeBg: '#821c0a',
    badgeBorder: 'rgba(255, 244, 238, 0.48)',
  },
};

const OPTICAL_AR_GLASS_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * Museum-grade AR (anti-reflective) low-iron optical glass shader designed to composite
 * cleanly over live interactive DOM/Canvas media.
 * - Head-on: nearly invisible (~1.5% reflectance) for genuine crystal translucency.
 * - Oblique angles: Schlick Fresnel smoothly reveals softbox studio reflections & subtle AR iridescence.
 * - Edges: crisp 1.5px contact shadow + neutral-crystal Total Internal Reflection (TIR) bevel highlight.
 */
const OPTICAL_AR_GLASS_FRAGMENT = /* glsl */ `
  uniform float uSheen;
  uniform float uRoomLight;
  uniform vec3 uAuraTL;
  uniform vec3 uAuraBR;
  uniform vec2 uGlassSize;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  float softbox(vec3 R, vec3 dir, vec2 halfExt, float softness) {
    vec3 up = abs(dir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(up, dir));
    vec3 orthoUp = cross(dir, right);
    float d = dot(R, dir);
    if (d <= 0.05) return 0.0;
    vec2 proj = vec2(dot(R, right), dot(R, orthoUp)) / d;
    vec2 dist = abs(proj) - halfExt;
    float sdf = length(max(dist, 0.0)) + min(max(dist.x, dist.y), 0.0);
    return 1.0 - smoothstep(-softness, softness, sdf);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(abs(dot(N, V)), 0.0, 1.0);
    vec3 R = reflect(-V, N);

    // True optical AR glass Schlick Fresnel (F0 = 0.022 head-on -> silky grazing reflectance)
    float fresnel = 0.022 + 0.978 * pow(1.0 - NdotV, 3.8);

    // Broad, velvety architectural skylight softbox reflection positioned in front-upper-left
    // hemisphere so even head-on & 18-deg hero views carry authentic optical glass surface sheen
    // that glides smoothly across the pane as the user drags in 3D (zero hard zebra stripes!)
    float keySoftbox = softbox(R, normalize(vec3(-0.24, 0.28, 0.93)), vec2(0.46, 0.24), 0.32);
    float sideWindow = softbox(R, normalize(vec3(0.46, 0.12, 0.88)), vec2(0.22, 0.42), 0.30);
    float horizonBounce = smoothstep(-0.42, -0.05, R.y) * (1.0 - smoothstep(-0.05, 0.24, R.y)) * 0.28;

    // Smooth continuous diagonal studio light falloff across the flat glass face
    vec2 lightOrigin = vec2(0.18 + R.x * 0.55, 0.88 - R.y * 0.42);
    float skylightVeil = exp(-length((vUv - lightOrigin) * vec2(1.15, 1.55)) * 2.15);
    float lowerEdgeGlow = smoothstep(0.18, 0.0, vUv.y) * 0.10 * mix(0.4, 1.0, uRoomLight);
    float softEnv = keySoftbox * 0.62 + sideWindow * 0.26 + horizonBounce * mix(0.45, 1.0, uRoomLight);

    // Museum AR thin-film coating iridescence (whisper-thin emerald/violet at oblique viewing angles)
    float angleBand = smoothstep(0.06, 0.72, 1.0 - NdotV);
    vec3 arCoat = mix(vec3(0.52, 0.96, 0.88), vec3(0.76, 0.68, 0.98), clamp(vUv.x * 0.75 + (1.0 - vUv.y) * 0.35, 0.0, 1.0));

    // Edge distance in normalized glass pixels for crisp contact gasket & TIR glass slab rim
    vec2 pxFromEdge = min(vUv, 1.0 - vUv) * uGlassSize;
    float edgePx = min(pxFromEdge.x, pxFromEdge.y);

    // 1.4px crisp rubber-gasket contact ambient occlusion (ZERO muddy 28px vignette)
    float gasketAO = 1.0 - smoothstep(0.0, 2.0, edgePx);

    // Crisp 2.6px neutral-crystal Total Internal Reflection (TIR) glass slab bevel edge highlight
    float tirEdge = smoothstep(0.6, 2.0, edgePx) * (1.0 - smoothstep(2.0, 5.5, edgePx));
    // Secondary subtle inner back-surface reflection line 5mm inside the slab
    float innerSlabLine = smoothstep(4.5, 6.0, edgePx) * (1.0 - smoothstep(6.0, 8.2, edgePx)) * 0.42;
    float topLeftBias = smoothstep(0.0, 1.0, (1.0 - vUv.x) * 0.45 + vUv.y * 0.75);
    vec3 tirColor = mix(vec3(0.84, 0.94, 0.96), vec3(0.97, 0.995, 1.0), topLeftBias);

    // Subtle internal light scatter caught inside the glass rim from the top-left / bottom-right aura
    float tlProx = exp(-length((vUv - vec2(0.18, 0.66)) * vec2(1.75, 1.0)) * 2.4);
    float brProx = exp(-length((vUv - vec2(0.82, 0.28)) * vec2(1.75, 1.0)) * 2.4);
    vec3 auraRim = (uAuraTL * tlProx + uAuraBR * brProx) * tirEdge * 0.30;

    float sheenScale = mix(0.08, 1.25, uSheen);
    float reflStrength = (skylightVeil * 0.145 + lowerEdgeGlow + softEnv * (0.095 + fresnel * 0.85)) * sheenScale;

    vec3 reflColor = vec3(0.98, 0.99, 1.0) * reflStrength
      + arCoat * (angleBand * 0.045 + skylightVeil * 0.018) * sheenScale
      + tirColor * (tirEdge * (0.28 + topLeftBias * 0.22 + fresnel * 0.32) + innerSlabLine * (0.14 + fresnel * 0.24))
      + auraRim;

    // Combine reflective specular alpha with subtle dark gasket AO at outer 2px border
    float brightAlpha = clamp(
      reflStrength + tirEdge * (0.28 + fresnel * 0.34) + innerSlabLine * 0.16 + angleBand * 0.035 * sheenScale,
      0.0,
      0.82
    );
    float finalAlpha = clamp(max(brightAlpha, gasketAO * 0.65), 0.0, 0.88);

    vec3 outColor = mix(reflColor / max(brightAlpha, 0.001), vec3(0.02, 0.025, 0.03), gasketAO * 0.84);
    gl_FragColor = vec4(outColor, finalAlpha);
  }
`;

/**
 * Concave transparent glass speaker diaphragm shaders (MORROR ART A2 macro signature):
 * crystal-clear center aperture with dynamic curved meniscus specular refraction, subtle
 * acoustic bowl flex, and delicate concentric sound-wave shimmer driven by real stereo physics.
 */
const CONCAVE_DIAPHRAGM_VERTEX = /* glsl */ `
  uniform float uExcursion;
  uniform float uRipple;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec2 p = uv * 2.0 - 1.0;
    float r = length(p);
    float centerWeight = max(0.0, 1.0 - r * r);

    // Subtle physical elastic bowl flex + micro standing acoustic wave along concave glass surface
    float bowlFlex = centerWeight * uExcursion * 0.022;
    float waveRipple = centerWeight * sin(r * 15.0 - uTime * 21.0) * uRipple * 0.0065;
    vec3 displaced = position + vec3(0.0, 0.0, bowlFlex + waveRipple);

    // Perturb local normal radially so studio key-light meniscus reflection dynamically breathes!
    vec2 radialDir = r > 0.001 ? p / r : vec2(0.0);
    float dSlope = (-2.0 * r * uExcursion * 0.07) + cos(r * 15.0 - uTime * 21.0) * uRipple * 0.065 * centerWeight;
    vec3 bentNormal = normalize(normal + vec3(radialDir * dSlope, 0.0));

    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * bentNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const CONCAVE_DIAPHRAGM_FRAGMENT = /* glsl */ `
  uniform float uSheen;
  uniform float uBass;
  uniform float uExcursion;
  uniform float uTransient;
  uniform float uRipple;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(abs(dot(N, V)), 0.0, 1.0);
    vec3 R = reflect(-V, N);

    // Radial coordinate from diaphragm center (0 = center, 1 = outer rim seated in surround)
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Curved meniscus specular highlight shifts subtly with bidirectional piston excursion (+Z / -Z)
    vec3 keyDir = normalize(vec3(-0.35 + uExcursion * 0.14, 0.62 - uExcursion * 0.08, 0.70));
    vec3 fillDir = normalize(vec3(0.45 - uExcursion * 0.12, -0.55 + uExcursion * 0.08, 0.70));
    float specKey = pow(max(dot(R, keyDir), 0.0), 40.0);
    float specFill = pow(max(dot(R, fillDir), 0.0), 24.0) * 0.48;

    // Fresnel stays crystal-clear in center, rising crisply along the concave curved bowl wall
    float bowlFresnel = pow(1.0 - NdotV, 3.1);
    float shiftedR = clamp(r - uExcursion * 0.045, 0.0, 1.0);
    float meniscusRing = smoothstep(0.66, 0.93, shiftedR) * (1.0 - smoothstep(0.95, 1.0, shiftedR));
    float innerEdge = smoothstep(0.85, 0.985, r);

    // Delicate concentric acoustic wave caustic expanding outward on drum transients & vocals
    // Kept ultra-refined in the center so lyrics, HI-RES clock & snoring cat stay 100% razor-clear!
    float wavePhase1 = fract(r * 1.45 - uTime * 1.65);
    float waveRing1 = exp(-pow((wavePhase1 - 0.5) * 9.0, 2.0)) * smoothstep(0.14, 0.65, r) * (1.0 - smoothstep(0.86, 1.0, r));
    float wavePhase2 = fract(r * 2.2 - uTime * 2.45 + 0.35);
    float waveRing2 = exp(-pow((wavePhase2 - 0.5) * 11.0, 2.0)) * smoothstep(0.28, 0.78, r) * (1.0 - smoothstep(0.90, 1.0, r));
    float acousticCaustic = (waveRing1 * 0.115 + waveRing2 * 0.065) * uRipple;

    float sheenScale = mix(0.45, 1.2, uSheen);
    float dynamicPunch = 1.0 + uTransient * 0.42 + abs(uExcursion) * 0.24;
    float spec = (specKey * 0.90 + specFill * 0.48) * (0.35 + 0.65 * smoothstep(0.2, 0.95, r)) * sheenScale * (1.0 + uTransient * 0.28);
    float glassRim = (meniscusRing * 0.25 + innerEdge * 0.32 + bowlFresnel * 0.33) * dynamicPunch;

    vec3 col = vec3(0.95, 0.985, 1.0) * (spec + glassRim * 0.84 + acousticCaustic * 1.25)
      + vec3(0.72, 0.92, 0.98) * (bowlFresnel * 0.12 + acousticCaustic * 0.55)
      + vec3(0.98, 0.84, 0.66) * innerEdge * uTransient * 0.22;
    float alpha = clamp(spec * 0.85 + glassRim * 0.54 + acousticCaustic * 0.65 + 0.015, 0.0, 0.84);

    gl_FragColor = vec4(col / max(alpha, 0.001), alpha);
  }
`;

export interface PBRMaterialPack {
  bodyMetal: THREE.MeshPhysicalMaterial;
  cncChamfer: THREE.MeshPhysicalMaterial;
  innerWallMetal: THREE.MeshPhysicalMaterial;
  steppedBezelDark: THREE.MeshPhysicalMaterial;
  rubberGasket: THREE.MeshStandardMaterial;
  rearBacklightGlass: THREE.MeshPhysicalMaterial;
  frontOpticalGlass: THREE.ShaderMaterial;
  glassEdgeBevel: THREE.MeshPhysicalMaterial;
  speakerBarrel: THREE.MeshPhysicalMaterial;
  speakerSurround: THREE.MeshPhysicalMaterial;
  copperVoiceCoil: THREE.MeshPhysicalMaterial;
  concaveGlassDiaphragm: THREE.ShaderMaterial;
  knurledKnobRing: THREE.MeshPhysicalMaterial;
  knobCenterCap: THREE.MeshPhysicalMaterial;
  screwMetal: THREE.MeshStandardMaterial;
  ioTrimGreen: THREE.MeshStandardMaterial;
  ioPortDark: THREE.MeshStandardMaterial;
  isolationFoot: THREE.MeshStandardMaterial;
  sideEngraving: THREE.MeshBasicMaterial;
  reynoLabBadge: THREE.MeshBasicMaterial;
  groundShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createPBRMaterialPack(
  cmfMaps: CMFSurfaceMapPack,
  brushedMap: THREE.CanvasTexture,
  knurlBumpMap: THREE.CanvasTexture,
  engravingTex: THREE.CanvasTexture,
  reynoBadgeTex: THREE.CanvasTexture,
  groundShadowTex: THREE.CanvasTexture,
): PBRMaterialPack {
  const finish = PBR_FINISH_PRESETS.graphite;
  const blastMaps = cmfMaps.maps.blastFine;

  const bodyMetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.bodyColor),
    metalness: finish.bodyMetalness,
    roughness: finish.bodyRoughness,
    clearcoat: finish.bodyClearcoat,
    clearcoatRoughness: finish.bodyClearcoatRoughness,
    normalMap: blastMaps.normalMap,
    normalScale: new THREE.Vector2(finish.normalScale, finish.normalScale),
    roughnessMap: blastMaps.roughnessMap,
    envMapIntensity: finish.envMapIntensity ?? 1.45,
  });

  const cncChamfer = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.chamferColor),
    metalness: finish.chamferMetalness,
    roughness: finish.chamferRoughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.9,
  });

  const innerWallMetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.innerWallColor),
    metalness: 0.88,
    roughness: finish.innerWallRoughness,
    clearcoat: 0.22,
    clearcoatRoughness: 0.28,
    normalMap: blastMaps.normalMap,
    normalScale: new THREE.Vector2(0.03, 0.03),
    envMapIntensity: 0.95,
  });

  const steppedBezelDark = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c0e11'),
    metalness: 0.72,
    roughness: 0.38,
    clearcoat: 0.15,
    envMapIntensity: 1.15,
  });

  const rubberGasket = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#07080a'),
    metalness: 0.04,
    roughness: 0.86,
  });

  // Semi-translucent optical diffuser rear pane (echoes MORROR A2's through-transparent backlit chamber)
  const rearBacklightGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dce7eb'),
    metalness: 0.02,
    roughness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.1,
  });

  const frontOpticalGlass = new THREE.ShaderMaterial({
    vertexShader: OPTICAL_AR_GLASS_VERTEX,
    fragmentShader: OPTICAL_AR_GLASS_FRAGMENT,
    uniforms: {
      uSheen: { value: 0.59 },
      uRoomLight: { value: 0.8 },
      uAuraTL: { value: new THREE.Color('#38bdf8') },
      uAuraBR: { value: new THREE.Color('#fb923c') },
      uGlassSize: { value: new THREE.Vector2(786, 439) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Physical 5mm beveled optical glass slab edges catching studio TIR sheen
  const glassEdgeBevel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e3f2f5'),
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.35,
    iridescenceIOR: 1.38,
    transparent: true,
    opacity: 0.38,
    envMapIntensity: 2.1,
    depthWrite: false,
  });

  // Matte-black machined cylindrical speaker shroud & cantilevered support arms
  const speakerBarrel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#131519'),
    metalness: 0.78,
    roughness: 0.34,
    clearcoat: 0.16,
    clearcoatRoughness: 0.38,
    normalMap: blastMaps.normalMap,
    normalScale: new THREE.Vector2(0.03, 0.03),
    envMapIntensity: 1.35,
  });

  // High-compliance matte elastomer half-roll speaker suspension surround
  const speakerSurround = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#14161a'),
    metalness: 0.06,
    roughness: 0.54,
    clearcoat: 0.22,
    clearcoatRoughness: 0.45,
    envMapIntensity: 1.15,
  });

  // MORROR A2 exploded-diagram signature: warm copper-bronze cylindrical voice coil ring visible inside bore
  const copperVoiceCoil = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b67d4b'),
    emissive: new THREE.Color('#8f4c1a'),
    emissiveIntensity: 0.0,
    metalness: 0.94,
    roughness: 0.26,
    roughnessMap: brushedMap,
    clearcoat: 0.25,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.85,
  });

  const concaveGlassDiaphragm = new THREE.ShaderMaterial({
    vertexShader: CONCAVE_DIAPHRAGM_VERTEX,
    fragmentShader: CONCAVE_DIAPHRAGM_FRAGMENT,
    uniforms: {
      uSheen: { value: 0.59 },
      uBass: { value: 0 },
      uExcursion: { value: 0 },
      uTransient: { value: 0 },
      uRipple: { value: 0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Signature right-flank anodized bright-green radial-knurled rotary knob
  const knurledKnobRing = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.knobRingColor),
    emissive: new THREE.Color(finish.knobAccentEmissive),
    emissiveIntensity: 0.35,
    metalness: 0.86,
    roughness: 0.24,
    bumpMap: knurlBumpMap,
    bumpScale: 0.018,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.7,
  });

  const knobCenterCap = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#181a1e'),
    metalness: 0.84,
    roughness: 0.34,
    normalMap: blastMaps.normalMap,
    normalScale: new THREE.Vector2(0.04, 0.04),
    envMapIntensity: 1.3,
  });

  const screwMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#30343b'),
    metalness: 0.92,
    roughness: 0.28,
    envMapIntensity: 1.4,
  });

  const ioTrimGreen = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2cd663'),
    emissive: new THREE.Color('#0c401d'),
    emissiveIntensity: 0.3,
    metalness: 0.82,
    roughness: 0.28,
  });

  const ioPortDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a0d'),
    metalness: 0.5,
    roughness: 0.65,
  });

  const isolationFoot = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#121417'),
    metalness: 0.35,
    roughness: 0.72,
  });

  const sideEngraving = new THREE.MeshBasicMaterial({
    map: engravingTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  const reynoLabBadge = new THREE.MeshBasicMaterial({
    map: reynoBadgeTex,
    transparent: false,
  });

  const groundShadow = new THREE.MeshBasicMaterial({
    map: groundShadowTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  return {
    bodyMetal,
    cncChamfer,
    innerWallMetal,
    steppedBezelDark,
    rubberGasket,
    rearBacklightGlass,
    frontOpticalGlass,
    glassEdgeBevel,
    speakerBarrel,
    speakerSurround,
    copperVoiceCoil,
    concaveGlassDiaphragm,
    knurledKnobRing,
    knobCenterCap,
    screwMetal,
    ioTrimGreen,
    ioPortDark,
    isolationFoot,
    sideEngraving,
    reynoLabBadge,
    groundShadow,
    dispose() {
      [
        bodyMetal, cncChamfer, innerWallMetal, steppedBezelDark, rubberGasket,
        rearBacklightGlass, frontOpticalGlass, glassEdgeBevel, speakerBarrel,
        speakerSurround, copperVoiceCoil, concaveGlassDiaphragm, knurledKnobRing,
        knobCenterCap, screwMetal, ioTrimGreen, ioPortDark, isolationFoot,
        sideEngraving, reynoLabBadge, groundShadow,
      ].forEach(m => m.dispose());
    },
  };
}

export function applyFinishToMaterials(
  pack: PBRMaterialPack,
  cmfMaps: CMFSurfaceMapPack,
  finishId: FrameMaterial['id'],
  auraBgHex: string,
  auraTL: string,
  auraBR: string,
  glassSheen: number,
  roomBgHex: string,
) {
  const preset = PBR_FINISH_PRESETS[finishId] ?? PBR_FINISH_PRESETS.graphite;
  const surface = cmfMaps.maps[preset.mapType] ?? cmfMaps.maps.none;

  pack.bodyMetal.color.set(preset.bodyColor);
  pack.bodyMetal.metalness = preset.bodyMetalness;
  pack.bodyMetal.roughness = preset.bodyRoughness;
  pack.bodyMetal.clearcoat = preset.bodyClearcoat;
  pack.bodyMetal.clearcoatRoughness = preset.bodyClearcoatRoughness;
  pack.bodyMetal.anisotropy = preset.anisotropy ?? 0;
  pack.bodyMetal.iridescence = preset.iridescence ?? 0;
  pack.bodyMetal.iridescenceIOR = 1.38;
  pack.bodyMetal.sheen = preset.sheen ?? 0;
  pack.bodyMetal.sheenRoughness = preset.sheenRoughness ?? 0.5;
  pack.bodyMetal.sheenColor.set(preset.sheenColor ?? '#ffffff');
  pack.bodyMetal.transmission = preset.transmission ?? 0;
  pack.bodyMetal.thickness = preset.thickness ?? 0;
  pack.bodyMetal.ior = preset.ior ?? 1.5;
  pack.bodyMetal.attenuationColor.set(preset.attenuationColor ?? '#ffffff');
  pack.bodyMetal.attenuationDistance = preset.attenuationDistance ?? 2.0;
  pack.bodyMetal.transparent = (preset.transmission ?? 0) > 0;
  pack.bodyMetal.envMapIntensity = preset.envMapIntensity ?? 1.45;
  pack.bodyMetal.normalMap = surface.normalMap;
  pack.bodyMetal.roughnessMap = surface.roughnessMap;
  pack.bodyMetal.normalScale.set(preset.normalScale, preset.normalScale);
  pack.bodyMetal.needsUpdate = true;

  pack.cncChamfer.color.set(preset.chamferColor);
  pack.cncChamfer.metalness = preset.chamferMetalness;
  pack.cncChamfer.roughness = preset.chamferRoughness;
  pack.cncChamfer.clearcoat = preset.chamferClearcoat ?? 0.25;
  pack.cncChamfer.needsUpdate = true;

  pack.innerWallMetal.color.set(preset.innerWallColor);
  pack.innerWallMetal.roughness = preset.innerWallRoughness;
  pack.innerWallMetal.metalness = preset.innerWallMetalness ?? 0.72;
  pack.innerWallMetal.needsUpdate = true;

  pack.knurledKnobRing.color.set(preset.knobRingColor);
  pack.knurledKnobRing.emissive.set(preset.knobAccentEmissive);
  pack.ioTrimGreen.color.set(preset.knobRingColor);
  pack.ioTrimGreen.emissive.set(preset.knobAccentEmissive);

  // Blend rear backlit diffuser slightly with the room background for authentic through-glass depth
  const roomColor = new THREE.Color(roomBgHex);
  const roomLum = roomColor.r * 0.299 + roomColor.g * 0.587 + roomColor.b * 0.114;
  const diffuserTint = new THREE.Color(auraBgHex).lerp(roomColor, 0.16);
  pack.rearBacklightGlass.color.copy(diffuserTint);

  pack.frontOpticalGlass.uniforms.uSheen.value = glassSheen;
  pack.frontOpticalGlass.uniforms.uRoomLight.value = roomLum;
  pack.frontOpticalGlass.uniforms.uAuraTL.value.set(auraTL);
  pack.frontOpticalGlass.uniforms.uAuraBR.value.set(auraBR);

  pack.concaveGlassDiaphragm.uniforms.uSheen.value = glassSheen;
  pack.groundShadow.opacity = roomLum > 0.42 ? 0.68 : 0.92;
}
