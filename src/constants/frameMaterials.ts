/**
 * [INPUT]: depends on CSSProperties from react
 * [OUTPUT]: exports CMF_FRAME_METALS, FrameMaterial, FRAME_MATERIALS, frameMaterialStyle
 * [POS]: authoritative 10-finish industrial CMF frame registry powering BottomControlDock FRAME cycling, CSS fallback chassis, and Three.js PBR material mapping
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { CSSProperties } from 'react';

// 9 new industrial CMF finishes + Graphite baseline (10 total styles)
export const CMF_FRAME_METALS = {
  anodized_silver: {
    key: 'anodized_silver', name: '阳极氧化铝 · 星银冷铝',
    previewGradient: 'linear-gradient(135deg, #eef3f8, #c6ced8, #8f99a6)',
    base: '#cfd6de',
    gradientH: 'linear-gradient(90deg, #b6bec8 0%, #e4eaf0 35%, #ccd3dc 65%, #aeb6c0 100%)',
    gradientV: 'linear-gradient(180deg, #b6bec8 0%, #e4eaf0 45%, #a8b0ba 100%)',
    bezelSurface: 'linear-gradient(135deg, #dce2e9 0%, #eef2f6 35%, #c1c8d1 70%, #adb5bf 100%)',
    bezelBorder: '#cfd6de', cncChamfer: 'rgba(255, 255, 255, 0.88)',
    innerShadow: 'rgba(25, 32, 42, 0.35)', solidLayer: '#bbc3cd', knobCore: '#38bdf8',
  },
  brushed_steel: {
    key: 'brushed_steel', name: '拉丝各向异性 · 精工拉丝钢',
    previewGradient: 'repeating-linear-gradient(12deg, #d7dde4 0 2px, #98a0aa 2px 4px, #c0c7d0 4px 6px)',
    base: '#b8c0ca',
    gradientH: 'linear-gradient(90deg, #98a0ab 0%, #d8dfe7 35%, #b4bcc6 65%, #9098a3 100%)',
    gradientV: 'linear-gradient(180deg, #98a0ab 0%, #d8dfe7 45%, #8b939e 100%)',
    bezelSurface: 'linear-gradient(135deg, #c5ccd5 0%, #e0e5ec 35%, #a7afb9 70%, #929aa5 100%)',
    bezelBorder: '#b8c0ca', cncChamfer: 'rgba(248, 252, 255, 0.9)',
    innerShadow: 'rgba(18, 22, 28, 0.48)', solidLayer: '#a4acb6', knobCore: '#d6dde6',
  },
  beadblast_cnc: {
    key: 'beadblast_cnc', name: '喷砂微哑 + CNC 亮边 · 钨砂黑',
    previewGradient: 'linear-gradient(135deg, #ffffff 0%, #c8cfd8 8%, #34383f 14%, #23262b 85%, #e4e9f0 96%)',
    base: '#30333a',
    gradientH: 'linear-gradient(90deg, #24272c 0%, #3d4149 35%, #30333a 65%, #202328 100%)',
    gradientV: 'linear-gradient(180deg, #24272c 0%, #3d4149 45%, #1d2025 100%)',
    bezelSurface: 'linear-gradient(135deg, #363a42 0%, #444952 35%, #2a2d33 70%, #212429 100%)',
    bezelBorder: '#30333a', cncChamfer: 'rgba(255, 255, 255, 0.92)',
    innerShadow: 'rgba(0, 0, 0, 0.78)', solidLayer: '#282b30', knobCore: '#f97316',
  },
  pvd_champagne: {
    key: 'pvd_champagne', name: 'PVD 真空镀膜 · 香槟鎏金',
    previewGradient: 'linear-gradient(135deg, #fff2c6, #dfc078, #8f6b2c)',
    base: '#d2b068',
    gradientH: 'linear-gradient(90deg, #9d7b38 0%, #f5df9f 35%, #d6b46a 65%, #8f6d2c 100%)',
    gradientV: 'linear-gradient(180deg, #9d7b38 0%, #f5df9f 45%, #856326 100%)',
    bezelSurface: 'linear-gradient(135deg, #e2c47e 0%, #fff0c2 35%, #b99347 70%, #8f6b2c 100%)',
    bezelBorder: '#d2b068', cncChamfer: 'rgba(255, 246, 214, 0.92)',
    innerShadow: 'rgba(42, 28, 8, 0.58)', solidLayer: '#bc984f', knobCore: '#efd18a',
  },
  ceramic_glaze: {
    key: 'ceramic_glaze', name: '陶瓷釉面 · 天青暖瓷',
    previewGradient: 'linear-gradient(135deg, #faf7f0, #e5ddd0, #bfb5a4)',
    base: '#e6dfd3',
    gradientH: 'linear-gradient(90deg, #d5cdc0 0%, #f8f4ec 35%, #e5ddd0 65%, #ccc4b6 100%)',
    gradientV: 'linear-gradient(180deg, #d5cdc0 0%, #f8f4ec 45%, #c7bfb1 100%)',
    bezelSurface: 'linear-gradient(135deg, #f2ede4 0%, #ffffff 35%, #ded6c8 70%, #ccc3b5 100%)',
    bezelBorder: '#e6dfd3', cncChamfer: 'rgba(218, 194, 150, 0.85)',
    innerShadow: 'rgba(48, 42, 34, 0.28)', solidLayer: '#d8d0c3', knobCore: '#c8a872',
  },
  fluted_glass: {
    key: 'fluted_glass', name: '长虹玻璃 · 竖纹棱镜框',
    previewGradient: 'repeating-linear-gradient(90deg, #eff6fa 0 3px, #9eb8c7 3px 6px, #f7d6b5 6px 9px)',
    base: '#cedee7',
    gradientH: 'repeating-linear-gradient(90deg, #e8f3f8 0 4px, #b2cad7 4px 8px)',
    gradientV: 'repeating-linear-gradient(90deg, #e8f3f8 0 4px, #b2cad7 4px 8px)',
    bezelSurface: 'repeating-linear-gradient(90deg, #edf6fa 0 4px, #b8cfdc 4px 8px)',
    bezelBorder: '#cedee7', cncChamfer: 'rgba(240, 250, 255, 0.92)',
    innerShadow: 'rgba(22, 42, 58, 0.35)', solidLayer: '#bad0dc', knobCore: '#60a5fa',
  },
  frosted_poly: {
    key: 'frosted_poly', name: '磨砂半透 · 雾面导光冰玻',
    previewGradient: 'radial-gradient(circle at 35% 40%, #ffd5b0, #dbe5eb 46%, #a8bac6)',
    base: '#dfe7ec',
    gradientH: 'linear-gradient(90deg, #ccd7df 0%, #f1f6f9 35%, #dde6ec 65%, #c4d0d8 100%)',
    gradientV: 'linear-gradient(180deg, #ccd7df 0%, #f1f6f9 45%, #c0ccd4 100%)',
    bezelSurface: 'linear-gradient(135deg, #eaf0f4 0%, #f8fbfd 35%, #d2dce3 70%, #c0ccd4 100%)',
    bezelBorder: '#dfe7ec', cncChamfer: 'rgba(255, 255, 255, 0.85)',
    innerShadow: 'rgba(30, 44, 56, 0.25)', solidLayer: '#cfd9e0', knobCore: '#fb923c',
  },
  liquid_metal: {
    key: 'liquid_metal', name: '液态金属 · 流银水银铬',
    previewGradient: 'linear-gradient(135deg, #ffffff 0%, #8b95a3 28%, #1d222b 52%, #f4f8ff 76%)',
    base: '#dde4ec',
    gradientH: 'linear-gradient(90deg, #6b7482 0%, #ffffff 28%, #2c333e 54%, #eef4fc 78%, #77818f 100%)',
    gradientV: 'linear-gradient(180deg, #6b7482 0%, #ffffff 35%, #2c333e 68%, #e4ecf5 100%)',
    bezelSurface: 'linear-gradient(135deg, #ffffff 0%, #8994a2 30%, #262c36 55%, #f5f9ff 82%)',
    bezelBorder: '#dde4ec', cncChamfer: 'rgba(255, 255, 255, 0.98)',
    innerShadow: 'rgba(10, 14, 20, 0.65)', solidLayer: '#aeb7c4', knobCore: '#e2e8f0',
  },
  soft_touch_vermilion: {
    key: 'soft_touch_vermilion', name: '亲肤微磨砂 · 赤陶橘软触',
    previewGradient: 'linear-gradient(135deg, #db4824, #b82b12, #7a1908)',
    base: '#b82b12',
    gradientH: 'linear-gradient(90deg, #9b220d 0%, #cf3b1e 35%, #b82b12 65%, #8c1e0b 100%)',
    gradientV: 'linear-gradient(180deg, #9b220d 0%, #cf3b1e 45%, #841c0a 100%)',
    bezelSurface: 'linear-gradient(135deg, #c73519 0%, #d94628 35%, #a8250e 70%, #8c1e0b 100%)',
    bezelBorder: '#b82b12', cncChamfer: 'rgba(255, 168, 138, 0.45)',
    innerShadow: 'rgba(38, 8, 2, 0.6)', solidLayer: '#a2240e', knobCore: '#f7f3eb',
  },
} as const;

type ChassisMetal = typeof CMF_FRAME_METALS[keyof typeof CMF_FRAME_METALS];
export interface FrameMaterial {
  id: 'graphite' | ChassisMetal['key'];
  name: string;
  englishName: string;
  base: string;
  light: string;
  shade: string;
  edge: string;
  grain: string;
  brush: string;
  angle: string;
  metal?: ChassisMetal;
}

const METAL_LABELS: Record<ChassisMetal['key'], string> = {
  anodized_silver: 'Anodized Aluminum',
  brushed_steel: 'Anisotropic Brushed Steel',
  beadblast_cnc: 'Bead-Blasted Tungsten CNC',
  pvd_champagne: 'PVD Champagne Gold',
  ceramic_glaze: 'Kiln Ceramic Glaze',
  fluted_glass: 'Fluted Reeded Glass',
  frosted_poly: 'Frosted Translucent Glass',
  liquid_metal: 'Liquid Mercury Metal',
  soft_touch_vermilion: 'Soft-Touch Vermilion',
};

export const FRAME_MATERIALS: readonly FrameMaterial[] = [
  { id: 'graphite', name: '石墨黑', englishName: 'Graphite', base: '#202225', light: '#44494e', shade: '#111315', edge: '#616970', grain: '.07', brush: '.025', angle: '90deg' },
  ...Object.values(CMF_FRAME_METALS).map(metal => ({
    id: metal.key,
    name: metal.name,
    englishName: METAL_LABELS[metal.key],
    base: metal.base,
    light: metal.knobCore,
    shade: metal.solidLayer,
    edge: metal.cncChamfer,
    grain: '.045',
    brush: '.008',
    angle: '90deg',
    metal,
  })),
];

export function frameMaterialStyle(material: FrameMaterial): CSSProperties {
  return {
    '--frame-base': material.base,
    '--frame-light': material.light,
    '--frame-shade': material.shade,
    '--frame-edge': material.edge,
    '--frame-grain': material.grain,
    '--frame-brush': material.brush,
    '--frame-angle': material.angle,
    ...(material.metal && {
      '--metal-base': material.metal.base,
      '--metal-gradient-h': material.metal.gradientH,
      '--metal-gradient-v': material.metal.gradientV,
      '--metal-bezel-surface': material.metal.bezelSurface,
      '--metal-bezel-border': material.metal.bezelBorder,
      '--metal-cnc-chamfer': material.metal.cncChamfer,
      '--metal-inner-shadow': material.metal.innerShadow,
      '--metal-solid-layer': material.metal.solidLayer,
      '--metal-knob-core': material.metal.knobCore,
    }),
  } as CSSProperties;
}
