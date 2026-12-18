/**
 * [INPUT]: depends on three, React, GeminiCabinet.html, GeminiCavityWaves, ParticleLyricStage, pbrStudioEnv, pbrMaterials, pbrCabinetGeometry, pbrWhiteCat, pbrChristmasScene, pbrSpeakerPhysics
 * [OUTPUT]: exports VitroboxPBRStage (Track B industrial-grade Three.js PBR player stage)
 * [POS]: perspective-locked dual-pass WebGL PBR hardware enclosure + stereo spring-damper acoustic woofers + unified 3D mochi white cat + 3D Nordic Christmas Snowglobe diorama + interactive DOM chamber across normal and fullscreen modes
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { Minimize2, RotateCcw } from 'lucide-react';
import type { VitroboxSpeakerProps } from '../VitroboxSpeaker/VitroboxSpeaker';
import { ParticleLyricStage } from '../VitroboxSpeaker/ParticleLyricStage';
import { cabinetViews, defaultParticleSettings } from '../../visuals/particleSettings';
import { frameMaterialStyle } from '../../constants/frameMaterials';
import { globalAudioEngine } from '../../utils/audioEngine';
import { GeminiCavityWaves } from '../GeminiPlayer/GeminiCavityWaves';
import cabinetHtml from '../GeminiPlayer/GeminiCabinet.html?raw';
import {
  createBrushedMetalMap,
  createCMFSurfaceMaps,
  createGroundShadowTexture,
  createKnurlBumpMap,
  createReynoLabBadgeTexture,
  createSideEngravingTexture,
  createStudioEnvironment,
} from './pbrStudioEnv';
import { applyFinishToMaterials, createPBRMaterialPack, PBR_FINISH_PRESETS } from './pbrMaterials';
import { buildPBRCabinetRig, CABINET_DIMS } from './pbrCabinetGeometry';
import { createPBRWhiteCat } from './pbrWhiteCat';
import { createPBRChristmasScene } from './pbrChristmasScene';
import { createStereoDriverPhysics } from './pbrSpeakerPhysics';
import '../GeminiPlayer/GeminiOriginal.css';
import '../GeminiPlayer/GeminiPlayer.css';
import './VitroboxPBRStage.css';

const markup = { __html: cabinetHtml };
const PERSPECTIVE_PX = 1900;
const WORLD_UNIT = 100; // 100 CSS px = 1.0 Three.js unit

interface IntroShowcaseKeyframe {
  t: number;
  yaw: number;
  pitch: number;
  zoomMul: number;
}

const INTRO_SHOWCASE_DELAY_MS = 620;
const INTRO_SHOWCASE_DURATION_MS = 4600;
const INTRO_SHOWCASE_KEYFRAMES: readonly IntroShowcaseKeyframe[] = [
  { t: 0.0, yaw: 0, pitch: 0, zoomMul: 1.0 },
  { t: 0.46, yaw: -30, pitch: 0, zoomMul: 0.9 },
  { t: 0.56, yaw: -30, pitch: 0, zoomMul: 0.9 },
  { t: 1.0, yaw: 0, pitch: 0, zoomMul: 1.0 },
];

function sampleIntroShowcase(progress: number): { yaw: number; pitch: number; zoomMul: number } {
  const u = Math.max(0, Math.min(1, progress));
  for (let i = 0; i < INTRO_SHOWCASE_KEYFRAMES.length - 1; i++) {
    const a = INTRO_SHOWCASE_KEYFRAMES[i];
    const b = INTRO_SHOWCASE_KEYFRAMES[i + 1];
    if (u <= b.t || i === INTRO_SHOWCASE_KEYFRAMES.length - 2) {
      const local = Math.max(0, Math.min(1, (u - a.t) / Math.max(0.0001, b.t - a.t)));
      // Quintic smootherstep: zero velocity & zero jerk at every turn
      const s = local * local * local * (local * (local * 6 - 15) + 10);
      return {
        yaw: a.yaw + (b.yaw - a.yaw) * s,
        pitch: a.pitch + (b.pitch - a.pitch) * s,
        zoomMul: a.zoomMul + (b.zoomMul - a.zoomMul) * s,
      };
    }
  }
  return { yaw: 0, pitch: 0, zoomMul: 1.0 };
}

const AURA_PALETTES = {
  pure_white: ['#dce7eb', '#c4d4da', 'rgba(56,189,248,.72)', 'rgba(251,146,60,.62)', '#38bdf8', '#fb923c'],
  warm_amber: ['#e5e2d9', '#cdc7bc', 'rgba(56,189,248,.72)', 'rgba(251,146,60,.68)', '#60a5fa', '#fb923c'],
  cyber_blue: ['#d3e7ef', '#a6c7db', 'rgba(56,189,248,.8)', 'rgba(99,102,241,.65)', '#38bdf8', '#6366f1'],
  twilight_orchid: ['#e4d9ef', '#c2b1d6', 'rgba(192,132,252,.8)', 'rgba(244,114,182,.6)', '#c084fc', '#f472b6'],
  emerald_aurora: ['#d4e8de', '#a6c7b8', 'rgba(45,212,191,.75)', 'rgba(244,114,182,.55)', '#2dd4bf', '#f472b6'],
  midnight: ['#c7cdd5', '#8f9aa8', 'rgba(99,102,241,.6)', 'rgba(56,189,248,.55)', '#6366f1', '#38bdf8'],
  rose: ['#f0dfe5', '#d6b5bd', 'rgba(244,114,182,.7)', 'rgba(251,146,60,.65)', '#f472b6', '#fb923c'],
} as const;

function addStudioLights(scene: THREE.Scene) {
  const keyLight = new THREE.DirectionalLight('#fffbf3', 2.45);
  keyLight.position.set(-5.8, 9.2, 10.5);
  scene.add(keyLight);

  const rightFill = new THREE.DirectionalLight('#edf2f7', 1.35);
  rightFill.position.set(10.5, 3.2, 6.4);
  scene.add(rightFill);

  const leftRim = new THREE.DirectionalLight('#cce0f5', 0.85);
  leftRim.position.set(-10.5, -3.5, 4.5);
  scene.add(leftRim);

  const hemi = new THREE.HemisphereLight('#f6f7fa', '#262320', 0.58);
  scene.add(hemi);
}

export function VitroboxPBRStage(props: VitroboxSpeakerProps & { entryPulse?: number }) {
  const {
    particleSettings: settings = defaultParticleSettings,
    onVisualSettingsChange,
    isPlaying,
    currentTime,
    trackTitle,
    trackArtist,
    trackAlbum,
    coverArt,
    tracks = [],
    lyrics,
    audioAnalysis,
    theme,
    frameMaterial,
    mode,
    isFullscreen = false,
    bassMultiplier,
    onTogglePlay,
    onToggleFullscreen,
    onSelectTrack,
    backgroundColor = '#e7dfd4',
  } = props;

  const viewportRef = useRef<HTMLDivElement>(null);
  const backCanvasRef = useRef<HTMLCanvasElement>(null);
  const frontCanvasHostRef = useRef<HTMLDivElement>(null);
  const domClipRef = useRef<HTMLDivElement>(null);
  const cabinetRef = useRef<HTMLDivElement>(null);

  const [mediaMount, setMediaMount] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 1200, height: 650 });
  const [rotation, setRotation] = useState({ pitch: 0, yaw: 0 });
  const [dragging, setDragging] = useState(false);
  const [manualPulse, setManualPulse] = useState(0);

  const pulseFrame = useRef(0);
  const pointer = useRef<{ id: number; x: number; y: number; startX: number; startY: number; captured: boolean } | null>(null);
  const knobSpinRef = useRef(0);
  const introShowcaseRef = useRef<{ active: boolean; startMs: number; durationMs: number; snowImpulseStage: number }>({
    active: false,
    startMs: 0,
    durationMs: INTRO_SHOWCASE_DURATION_MS,
    snowImpulseStage: 0,
  });
  const livePoseRef = useRef({ yaw: 0, pitch: 0 });
  const view = cabinetViews.find(camera => camera.id === settings.cameraView) ?? cabinetViews[0];
  const screen = props.mode === 'minimalist' ? 'ambient' : settings.displayMode;

  const bass = Math.min(1, Math.max(audioAnalysis.bass, manualPulse) * bassMultiplier);
  const treble = Math.min(1, audioAnalysis.treble);
  const palette = AURA_PALETTES[theme] ?? AURA_PALETTES.warm_amber;
  const finishId = frameMaterial?.id ?? 'graphite';

  // Mutable live state ref read inside the 60fps Three.js loop without restarting WebGL
  const liveRef = useRef({
    settings,
    onVisualSettingsChange,
    isFullscreen,
    rotation,
    dragging,
    size,
    view,
    bass,
    treble,
    bassMultiplier,
    audioAnalysis,
    isPlaying,
    finishId,
    backgroundColor,
    palette,
    mode,
    screen,
    onTogglePlay,
  });
  useLayoutEffect(() => {
    liveRef.current = {
      settings,
      onVisualSettingsChange,
      isFullscreen,
      rotation,
      dragging,
      size,
      view,
      bass,
      treble,
      bassMultiplier,
      audioAnalysis,
      isPlaying,
      finishId,
      backgroundColor,
      palette,
      mode,
      screen,
      onTogglePlay,
    };
  });

  // Reference to Three.js raycast & FX helpers created in WebGL effect
  const raycastClickRef = useRef<
    ((clientX: number, clientY: number) => 'play' | 'pulse' | 'cat' | 'cat-floor' | 'christmas-tree' | 'christmas-gift' | null) | null
  >(null);
  const pointerMove3DRef = useRef<((clientX: number, clientY: number, active: boolean) => void) | null>(null);
  const shakeSnowRef = useRef<((impulse: number) => void) | null>(null);
  const speakerKickRef = useRef<((strength?: number) => void) | null>(null);
  const updateEnvRef = useRef<((roomHex: string) => void) | null>(null);
  const updateFinishRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const root = cabinetRef.current;
    setMediaMount(root?.querySelector('[data-media-mount]') ?? null);
  }, []);

  useEffect(() => {
    introShowcaseRef.current.active = false;
    setRotation({ pitch: view.pitch, yaw: view.yaw });
    pointer.current = null;
    setDragging(false);
  }, [view, isFullscreen]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: Math.max(320, entry.contentRect.width),
        height: Math.max(240, entry.contentRect.height),
      });
    });
    observer.observe(element);
    const wheel = (event: WheelEvent) => {
      const current = liveRef.current;
      if (current.isFullscreen || (event.target as Element).closest('button, input, [data-track-index]')) return;
      event.preventDefault();
      introShowcaseRef.current.active = false;
      current.onVisualSettingsChange?.({
        cameraZoom: Math.max(0.65, Math.min(1.35, current.settings.cameraZoom - event.deltaY * 0.0008)),
      });
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
    };
  }, []);

  useEffect(() => () => cancelAnimationFrame(pulseFrame.current), []);

  // Sync track metadata, cover art, lyrics, display modes, and clock inside the DOM chamber
  useLayoutEffect(() => {
    const root = cabinetRef.current;
    if (!root) return;
    const setText = (id: string, value: string) => {
      const node = root.querySelector('#' + id);
      if (node) {
        node.textContent = value;
        node.setAttribute('title', value);
      }
    };
    for (const id of ['albumCoverImg', 'polaroidImg']) {
      const image = root.querySelector<HTMLImageElement>('#' + id);
      if (image) image.src = coverArt || './gemini-art/microphone.jpg';
    }
    for (const id of ['galleryTrackTitle', 'polaroidTitle']) setText(id, trackTitle);
    setText('galleryTrackArtist', trackArtist);
    setText('galleryTrackAlbum', trackAlbum ?? '');
    setText('albumSleeveBigText', trackTitle);
    setText('albumSleeveSubText', trackArtist);
    const caption = root.querySelector('#polaroidTitle')?.nextElementSibling;
    if (caption) caption.textContent = `曲库 ${tracks.length} 首 · VITROBOX`;
    root.querySelectorAll<HTMLElement>('[data-track-index]').forEach(node => {
      const track = tracks[Number(node.dataset.trackIndex) % tracks.length];
      node.setAttribute('aria-label', track ? `播放 ${track.title}` : '选择曲目');
    });
  }, [coverArt, trackTitle, trackArtist, trackAlbum, tracks]);

  let lyricIndex = lyrics.length - 1;
  while (lyricIndex >= 0 && lyrics[lyricIndex].time > currentTime) lyricIndex--;
  const activeLyric = settings.showLyrics ? lyrics[lyricIndex] : undefined;

  useLayoutEffect(() => {
    const root = cabinetRef.current;
    if (!root) return;
    const text = activeLyric?.text ?? '';
    const translation = activeLyric?.translation ?? '';
    const words = text.match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+/gu) ?? [];
    const lines = Array.from({ length: 5 }, (_, index) =>
      words
        .slice(Math.floor((index * words.length) / 5), Math.floor(((index + 1) * words.length) / 5))
        .join(/[\u3400-\u9fff]/u.test(text) ? '' : ' '),
    );
    const values: Record<string, string> = {
      albumModeLyricEN: text,
      galleryLiveLyric: text,
      brandLiveLyric: screen === 'christmas' ? text : (translation || text),
    };
    lines.forEach((line, index) => {
      values['kineticLine' + (index + 1)] = line;
    });
    for (const [id, value] of Object.entries(values)) {
      const node = root.querySelector<HTMLElement>('#' + id);
      if (node) node.textContent = value;
    }
    const kinetic = root.querySelector<HTMLElement>('#kineticLyricContainer');
    kinetic?.animate(
      [{ opacity: 0.25, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
      { duration: 400, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const id of ['albumModeLyricEN', 'galleryLiveLyric', 'brandLiveLyric']) {
        const node = root.querySelector<HTMLElement>('#' + id);
        node?.getAnimations().forEach(animation => animation.cancel());
        if (text) {
          node?.animate(
            [{ opacity: 0.25, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
            { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' },
          );
        }
      }
    }
  }, [activeLyric, screen]);

  useLayoutEffect(() => {
    cabinetRef.current?.querySelectorAll<HTMLElement>('.mode-view').forEach(node => {
      const id = node.id.replace('mode-view-', '');
      const visible = id === (screen === 'ambient' || screen === 'christmas' ? 'brand' : screen);
      node.classList.toggle('hidden', !visible);
      node.classList.toggle('flex', visible && ['album', 'kinetic', 'brand'].includes(id));
    });
  }, [screen]);

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      const hourText = String(now.getHours()).padStart(2, '0');
      const minuteText = String(now.getMinutes()).padStart(2, '0');
      const hours = cabinetRef.current?.querySelector('#clockHours');
      const minutes = cabinetRef.current?.querySelector('#clockMinutes');
      const apertureClock = cabinetRef.current?.querySelector('#apertureClock');
      if (hours) hours.textContent = hourText;
      if (minutes) minutes.textContent = minuteText;
      if (apertureClock) {
        const time = `${hourText}:${minuteText}`;
        apertureClock.textContent = time;
        apertureClock.setAttribute('datetime', time);
      }
    }
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // =========================================================================
  // Core Three.js Dual-Pass PBR Engine + Sub-pixel Perspective Lock Loop
  // =========================================================================
  useEffect(() => {
    const host = frontCanvasHostRef.current;
    const backCanvasEl = backCanvasRef.current;
    if (!host || !backCanvasEl) return;
    const backCtx2d = backCanvasEl.getContext('2d');
    if (!backCtx2d) return;
    const backCanvas: HTMLCanvasElement = backCanvasEl;
    const backCtx: CanvasRenderingContext2D = backCtx2d;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    renderer.domElement.className = 'pbr-canvas pbr-canvas--front';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const backScene = new THREE.Scene();
    const frontScene = new THREE.Scene();
    addStudioLights(backScene);
    addStudioLights(frontScene);

    const camera = new THREE.PerspectiveCamera(20, 16 / 9, 0.2, 80);
    camera.position.set(0, 0, PERSPECTIVE_PX / WORLD_UNIT);
    camera.lookAt(0, 0, 0);

    // Build procedural studio HDRI + surface micro-maps + material pack + CAD cabinet rig
    let envTex = createStudioEnvironment(renderer, liveRef.current.backgroundColor);
    backScene.environment = envTex;
    frontScene.environment = envTex;

    const cmfMaps = createCMFSurfaceMaps();
    const brushedMap = createBrushedMetalMap(256);
    const knurlMap = createKnurlBumpMap(512, 64);
    const initPreset = PBR_FINISH_PRESETS[liveRef.current.finishId] ?? PBR_FINISH_PRESETS.graphite;
    let engravingTex = createSideEngravingTexture(initPreset.engravingColor);
    let reynoBadgeTex = createReynoLabBadgeTexture(initPreset.badgeInk, initPreset.badgeBg, initPreset.badgeBorder);
    const groundShadowTex = createGroundShadowTexture(512);

    const mats = createPBRMaterialPack(cmfMaps, brushedMap, knurlMap, engravingTex, reynoBadgeTex, groundShadowTex);
    const rig = buildPBRCabinetRig(mats);
    const whiteCat = createPBRWhiteCat();
    const christmasScene = createPBRChristmasScene();
    const speakerPhysics = createStereoDriverPhysics();
    rig.frontRoot.add(christmasScene.root);
    rig.frontRoot.add(whiteCat.root);
    backScene.add(rig.backRoot);
    frontScene.add(rig.frontRoot);

    let baseShadowOpacity = 0.68;

    const syncFinish = () => {
      const cur = liveRef.current;
      const isChristmas = cur.screen === 'christmas';
      const tlLightHex = isChristmas ? '#7cc8ff' : cur.palette[4];
      const brLightHex = isChristmas ? '#ffae58' : cur.palette[5];
      const activePreset = PBR_FINISH_PRESETS[cur.finishId] ?? PBR_FINISH_PRESETS.graphite;
      applyFinishToMaterials(
        mats,
        cmfMaps,
        cur.finishId,
        isChristmas ? '#142636' : cur.palette[0],
        tlLightHex,
        brLightHex,
        cur.settings.glassSheen,
        cur.backgroundColor,
      );
      baseShadowOpacity = mats.groundShadow.opacity;
      rig.setTranslucentCore(Boolean(activePreset.shellGlowRim), tlLightHex, brLightHex);
      for (const woofer of rig.woofers) {
        woofer.diaphragmMat.uniforms.uSheen.value = cur.settings.glassSheen;
      }
      rig.cavityLightTL.color.set(tlLightHex);
      rig.cavityLightBR.color.set(brLightHex);

      const nextTex = createSideEngravingTexture(activePreset.engravingColor);
      mats.sideEngraving.map = nextTex;
      mats.sideEngraving.needsUpdate = true;
      engravingTex.dispose();
      engravingTex = nextTex;

      const nextBadge = createReynoLabBadgeTexture(activePreset.badgeInk, activePreset.badgeBg, activePreset.badgeBorder);
      mats.reynoLabBadge.map = nextBadge;
      mats.reynoLabBadge.needsUpdate = true;
      reynoBadgeTex.dispose();
      reynoBadgeTex = nextBadge;
    };
    syncFinish();

    updateFinishRef.current = syncFinish;
    speakerKickRef.current = (strength = 1.0) => {
      speakerPhysics.injectManualPulse(strength);
    };
    shakeSnowRef.current = (impulse: number) => {
      if (liveRef.current.screen === 'christmas') {
        christmasScene.shakeSnow(impulse);
      }
    };
    updateEnvRef.current = (roomHex: string) => {
      const nextEnv = createStudioEnvironment(renderer, roomHex);
      backScene.environment = nextEnv;
      frontScene.environment = nextEnv;
      envTex.dispose();
      envTex = nextEnv;
      syncFinish();
    };

    // Raycaster for clicking the 3D right-flank rotary knob, coaxial speakers, Christmas tree/gifts, or 3D white kitten
    const raycaster = new THREE.Raycaster();
    const ndcPointer = new THREE.Vector2();
    const localHitPt = new THREE.Vector3();

    const updateNdc = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndcPointer, camera);
      return true;
    };

    pointerMove3DRef.current = (clientX: number, clientY: number, active: boolean) => {
      const curScreen = liveRef.current.screen;
      const catVisible = curScreen === 'ambient' || curScreen === 'christmas';
      if (!active || !catVisible) {
        whiteCat.setPointerTarget(0, 0, false, false);
        return;
      }
      if (!updateNdc(clientX, clientY)) return;
      const catHits = raycaster.intersectObjects(whiteCat.catHitObjects, false);
      const hoveringCat = catHits.length > 0;
      const floorHits = raycaster.intersectObject(whiteCat.floorHitMesh, false);
      if (floorHits.length > 0) {
        localHitPt.copy(floorHits[0].point);
        rig.frontRoot.worldToLocal(localHitPt);
        whiteCat.setPointerTarget(localHitPt.x, localHitPt.y, true, hoveringCat);
      } else {
        whiteCat.setPointerTarget(ndcPointer.x * 3.2, ndcPointer.y * 2.0, true, hoveringCat);
      }
    };

    raycastClickRef.current = (clientX: number, clientY: number) => {
      if (!updateNdc(clientX, clientY)) return null;
      const curScreen = liveRef.current.screen;
      const catVisible = curScreen === 'ambient' || curScreen === 'christmas';
      const isChristmas = curScreen === 'christmas';

      // Prioritize clicking the 3D white kitten in both ambient & christmas modes
      if (catVisible) {
        const catHits = raycaster.intersectObjects(whiteCat.catHitObjects, false);
        if (catHits.length > 0) {
          whiteCat.triggerCatInteract();
          if (isChristmas) christmasScene.shakeSnow(0.32);
          return 'cat';
        }
      }

      // In christmas mode, clicking gift boxes pops their lids + cheers the Santa-hat cat; clicking the tree sends a golden fairy-light wave!
      if (isChristmas) {
        const giftHits = raycaster.intersectObjects(christmasScene.giftHitMeshes, false);
        if (giftHits.length > 0) {
          christmasScene.triggerGiftPop();
          whiteCat.triggerCatInteract();
          return 'christmas-gift';
        }
        const treeHits = raycaster.intersectObject(christmasScene.treeHitMesh, false);
        if (treeHits.length > 0) {
          christmasScene.triggerTreeWave();
          return 'christmas-tree';
        }
      }

      if (liveRef.current.settings.showSpeakers) {
        const speakerHits = raycaster.intersectObjects(
          rig.woofers.map(w => w.hitMesh),
          false,
        );
        if (speakerHits.length > 0) return 'pulse';
      }

      const knobHits = raycaster.intersectObject(rig.knobInteractive, true);
      if (knobHits.length > 0) return 'play';

      if (catVisible) {
        const floorHits = raycaster.intersectObject(whiteCat.floorHitMesh, false);
        if (floorHits.length > 0) {
          localHitPt.copy(floorHits[0].point);
          rig.frontRoot.worldToLocal(localHitPt);
          whiteCat.spawnBubbleAt(localHitPt.x, 0.35, true);
          return 'cat-floor';
        }
      }

      return null;
    };

    // Reusable vectors for exact 4-corner front-aperture clip-path projection & 8-corner zero-clip envelope
    const { innerHalfW, innerHalfH, frontGlassZ } = CABINET_DIMS;
    const apertureCorners = [
      new THREE.Vector3(-innerHalfW, innerHalfH, frontGlassZ),
      new THREE.Vector3(innerHalfW, innerHalfH, frontGlassZ),
      new THREE.Vector3(innerHalfW, -innerHalfH, frontGlassZ),
      new THREE.Vector3(-innerHalfW, -innerHalfH, frontGlassZ),
    ];
    const outerBoundCorners = [
      new THREE.Vector3(-4.35, 2.54, 0.66),
      new THREE.Vector3(4.35, 2.54, 0.66),
      new THREE.Vector3(4.35, -2.60, 0.66),
      new THREE.Vector3(-4.35, -2.60, 0.66),
      new THREE.Vector3(-4.35, 2.54, -0.66),
      new THREE.Vector3(4.35, 2.54, -0.66),
      new THREE.Vector3(4.35, -2.60, -0.66),
      new THREE.Vector3(-4.35, -2.60, -0.66),
    ];
    const rotEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    const rotCorner = new THREE.Vector3();
    const projCorner = new THREE.Vector3();

    let currYaw = liveRef.current.rotation.yaw;
    let currPitch = liveRef.current.rotation.pitch;
    let currZoom = liveRef.current.settings.cameraZoom;
    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    let animId = 0;
    let prevTime = performance.now();

    function computeSafeContainmentScale(
      W: number,
      H: number,
      pitchRad: number,
      yawRad: number,
      txPx: number,
      tyPx: number,
      marginX: number,
      marginY: number,
    ): number {
      const camZ = PERSPECTIVE_PX / WORLD_UNIT;
      const halfWUnits = W / (2 * WORLD_UNIT);
      const halfHUnits = H / (2 * WORLD_UNIT);
      const kx = (marginX * halfWUnits) / camZ;
      const ky = (marginY * halfHUnits) / camZ;
      const availX = Math.max(0.5, kx * camZ - Math.abs(txPx) / WORLD_UNIT);
      const availY = Math.max(0.5, ky * camZ - Math.abs(tyPx) / WORLD_UNIT);

      rotEuler.set(pitchRad, yawRad, 0, 'XYZ');
      let safeScale = 1.6;
      for (const corner of outerBoundCorners) {
        rotCorner.copy(corner).applyEuler(rotEuler);
        const denomX = Math.abs(rotCorner.x) + kx * rotCorner.z;
        const denomY = Math.abs(rotCorner.y) + ky * rotCorner.z;
        if (denomX > 0.001) safeScale = Math.min(safeScale, availX / denomX);
        if (denomY > 0.001) safeScale = Math.min(safeScale, availY / denomY);
      }
      return Math.max(0.28, safeScale);
    }

    function renderLoop(now: number) {
      animId = requestAnimationFrame(renderLoop);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const cur = liveRef.current;
      const W = cur.size.width;
      const H = cur.size.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Resize renderer & back blit canvas cleanly when viewport dimensions change
      if (W !== lastW || H !== lastH || dpr !== lastDpr) {
        lastW = W;
        lastH = H;
        lastDpr = dpr;
        renderer.setPixelRatio(dpr);
        renderer.setSize(W, H, false);
        backCanvas.width = Math.round(W * dpr);
        backCanvas.height = Math.round(H * dpr);

        camera.aspect = W / H;
        camera.fov = (2 * Math.atan(H / (2 * PERSPECTIVE_PX)) * 180) / Math.PI;
        camera.updateProjectionMatrix();
      }

      // Evaluate one-shot post-entry 3D studio showcase choreography (yields immediately on user drag/zoom)
      let introActive = false;
      let targetYaw = cur.isFullscreen ? 0 : cur.rotation.yaw;
      let targetPitch = cur.isFullscreen ? 0 : cur.rotation.pitch;
      let targetZoom = cur.isFullscreen ? 1 : cur.settings.cameraZoom;

      const showcase = introShowcaseRef.current;
      if (showcase.active && !cur.isFullscreen && !cur.dragging) {
        const elapsed = now - showcase.startMs;
        if (elapsed >= showcase.durationMs) {
          showcase.active = false;
        } else if (elapsed >= 0) {
          introActive = true;
          const progress = elapsed / showcase.durationMs;
          const pose = sampleIntroShowcase(progress);
          targetYaw = pose.yaw;
          targetPitch = pose.pitch;
          targetZoom = cur.settings.cameraZoom * pose.zoomMul;

          // Delicate physical snowglobe drift at the gentle right-flank apex
          const stage = progress < 0.48 ? 1 : 2;
          if (stage > showcase.snowImpulseStage) {
            showcase.snowImpulseStage = stage;
            shakeSnowRef.current?.(0.08);
          }
        }
      }

      // Smooth damped interpolation (buoyant flywheel damping during intro showcase, velvety settle at rest)
      const lerpFactor = cur.dragging
        ? 0.55
        : introActive
          ? 1 - Math.exp(-dt * 5.8)
          : 1 - Math.exp(-dt * 7.5);
      currYaw += (targetYaw - currYaw) * lerpFactor;
      currPitch += (targetPitch - currPitch) * lerpFactor;
      currZoom += (targetZoom - currZoom) * lerpFactor;
      livePoseRef.current.yaw = currYaw;
      livePoseRef.current.pitch = currPitch;

      const yawRad = THREE.MathUtils.degToRad(currYaw);
      const pitchRad = -THREE.MathUtils.degToRad(currPitch); // Three.js +Y up vs CSS +Y down

      // Heroic front-facing framing (~97.5% clean vertical fit including rubber feet, zero bezel clipping)
      const frontSafeScale = computeSafeContainmentScale(W, H, 0, 0, 0, -2, 0.955, 0.975);
      const baseScale = Math.min(frontSafeScale, 1.62);
      const tx = cur.isFullscreen ? 0 : cur.view.x * baseScale;
      const ty = cur.isFullscreen ? 0 : cur.view.y * baseScale - 2;

      let scale = baseScale * cur.view.zoom * currZoom;
      if (!cur.isFullscreen && (introActive || cur.settings.cameraZoom <= 1.02)) {
        // Exact 8-corner perspective containment guarantees zero clipping throughout +-30 deg 3D turns
        const rotSafeScale = computeSafeContainmentScale(W, H, pitchRad, yawRad, tx, ty, 0.96, 0.965);
        scale = Math.min(scale, rotSafeScale);
      }
      if (cur.isFullscreen) {
        // Account for perspective magnification at z = frontGlassZ so the full glass aperture,
        // coaxial speakers, and bottom-ledge 3D white cat fit edge-to-edge without edge clipping.
        const halfWUnits = W / (2 * WORLD_UNIT);
        const halfHUnits = H / (2 * WORLD_UNIT);
        const camZ = PERSPECTIVE_PX / WORLD_UNIT;
        const fsScaleW = (halfWUnits * camZ) / (innerHalfW * camZ + halfWUnits * frontGlassZ);
        const fsScaleH = (halfHUnits * camZ) / (innerHalfH * camZ + halfHUnits * frontGlassZ);
        scale = Math.min(fsScaleW, fsScaleH);
      }

      // Apply exact mirrored CSS 3D transform to BOTH Three.js roots
      for (const root of [rig.backRoot, rig.frontRoot]) {
        root.rotation.order = 'XYZ';
        root.rotation.set(pitchRad, yawRad, 0);
        root.scale.setScalar(scale);
        root.position.set(tx / WORLD_UNIT, -ty / WORLD_UNIT, 0);
        root.updateMatrixWorld(true);
      }

      // Frame-lock the DOM interior scene-pivot to the exact same transform (zero CSS transition lag!)
      const scenePivot = cabinetRef.current?.querySelector<HTMLElement>('.scene-pivot');
      if (scenePivot) {
        scenePivot.style.transform = cur.isFullscreen
          ? `scale(${scale.toFixed(5)})`
          : `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${currPitch.toFixed(3)}deg) rotateY(${currYaw.toFixed(3)}deg) scale(${scale.toFixed(5)})`;
      }

      // Project the exact 4 inner corners of the 3D front glass opening to clip the DOM chamber
      const clipHost = domClipRef.current;
      if (clipHost) {
        const pts = apertureCorners.map(corner => {
          projCorner.copy(corner).applyMatrix4(rig.frontRoot.matrixWorld).project(camera);
          const sx = (projCorner.x * 0.5 + 0.5) * W;
          const sy = (-projCorner.y * 0.5 + 0.5) * H;
          return `${sx.toFixed(1)}px ${sy.toFixed(1)}px`;
        });
        clipHost.style.clipPath = `polygon(${pts.join(', ')})`;
      }

      // Live speaker visibility, bass Z-excursion & dynamic cavity bounce lighting
      const showSpeakers = cur.settings.showSpeakers;
      rig.speakersGroup.visible = showSpeakers;
      rig.frontGlassWithCutouts.visible = showSpeakers;
      rig.frontGlassSolid.visible = !showSpeakers;
      const shadowFade = THREE.MathUtils.clamp((16 - currPitch) / 10, 0, 1);
      mats.groundShadow.opacity = baseShadowOpacity * shadowFade;
      rig.groundShadowMesh.visible = !cur.isFullscreen && shadowFade > 0.01;

      // Stereo 2nd-order spring-mass-damper acoustic piston kinematics (true bidirectional push-pull + recoil + shimmer)
      const nowSec = now / 1000;
      const stereoFrame = speakerPhysics.step(dt, nowSec, cur.audioAnalysis, cur.bassMultiplier, cur.isPlaying);
      const driverKinematics = [stereoFrame.left, stereoFrame.right] as const;

      for (let idx = 0; idx < rig.woofers.length; idx++) {
        const woofer = rig.woofers[idx];
        const drv = driverKinematics[idx] ?? stereoFrame.left;
        woofer.surround.position.z = woofer.baseSurroundZ + drv.displacement * 0.90;
        woofer.surround.scale.set(drv.surroundScaleXY, drv.surroundScaleXY, drv.surroundScaleZ);
        woofer.surround.rotation.set(drv.wobbleX, drv.wobbleY, 0);

        woofer.innerClamp.position.z = woofer.baseInnerClampZ + drv.displacement * 0.96;
        woofer.diaphragm.position.z = woofer.baseDiaphragmZ + drv.displacement;
        woofer.diaphragm.rotation.set(drv.wobbleX * 0.65, drv.wobbleY * 0.65, 0);

        const u = woofer.diaphragmMat.uniforms;
        u.uBass.value = cur.bass;
        u.uExcursion.value = drv.normalizedExcursion;
        u.uTransient.value = drv.transientGlow;
        u.uRipple.value = drv.rippleStrength;
        u.uTime.value = nowSec;
      }

      // Independent L/R music-reactive cavity bounce on inner anodized walls + warm copper voice-coil acoustic gleam
      rig.cavityLightTL.intensity = 2.65 * (1 + stereoFrame.left.transientGlow * 0.62 + Math.max(0, stereoFrame.left.normalizedExcursion) * 0.25);
      rig.cavityLightBR.intensity = 2.35 * (1 + stereoFrame.right.transientGlow * 0.62 + Math.max(0, stereoFrame.right.normalizedExcursion) * 0.25);
      mats.copperVoiceCoil.emissiveIntensity = stereoFrame.combinedTransient * 0.22;

      // Subtle smooth tactile rotation on the emerald knurled side rotary knob
      if (cur.isPlaying) {
        knobSpinRef.current += dt * 0.25;
      }
      rig.knobRing.rotation.z = knobSpinRef.current;

      // Update true 3D Nordic Christmas Snowglobe & unified volumetric-fur white mochi cat (identical in windowed & fullscreen!)
      const isChristmasScreen = cur.screen === 'christmas';
      const showCat = cur.screen === 'ambient' || isChristmasScreen;
      christmasScene.update(dt, nowSec, {
        visible: isChristmasScreen,
        isPlaying: cur.isPlaying,
        bass: cur.bass,
        treble: cur.treble,
      });
      whiteCat.update(dt, nowSec, {
        isPlaying: cur.isPlaying,
        bass: cur.bass,
        bpm: isChristmasScreen ? 108 : 112,
        visible: showCat,
        showSpeakers,
        christmasHat: isChristmasScreen,
      });

      // Pass 1: Render rear hardware unibody, inner anodized walls, side knob & grounded shadow -> backCanvas
      renderer.clear(true, true, true);
      renderer.render(backScene, camera);
      backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
      backCtx.drawImage(renderer.domElement, 0, 0);

      // Pass 2: Render front CNC bezel, 3-tier stepped rabbet, 5mm AR optical glass & transparent speakers
      renderer.clear(true, true, true);
      renderer.render(frontScene, camera);
    }

    animId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(animId);
      raycastClickRef.current = null;
      pointerMove3DRef.current = null;
      shakeSnowRef.current = null;
      speakerKickRef.current = null;
      updateEnvRef.current = null;
      updateFinishRef.current = null;
      christmasScene.dispose();
      whiteCat.dispose();
      rig.dispose();
      mats.dispose();
      cmfMaps.dispose();
      brushedMap.dispose();
      knurlMap.dispose();
      engravingTex.dispose();
      reynoBadgeTex.dispose();
      groundShadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      host.innerHTML = '';
    };
  }, []);

  // React to room background changes by regenerating studio bounce HDRI
  useEffect(() => {
    updateEnvRef.current?.(backgroundColor);
  }, [backgroundColor]);

  // React to metal finish, AURA theme, screen mode, and GLASS slider changes immediately
  useEffect(() => {
    updateFinishRef.current?.();
  }, [finishId, theme, screen, settings.glassSheen, backgroundColor]);

  function animatePulse(duration = 550) {
    cancelAnimationFrame(pulseFrame.current);
    const start = performance.now();
    function step(now: number) {
      const value = Math.max(0, 1 - (now - start) / duration);
      setManualPulse(value * value);
      if (value > 0) pulseFrame.current = requestAnimationFrame(step);
    }
    pulseFrame.current = requestAnimationFrame(step);
  }

  function pulse() {
    globalAudioEngine.playBassPulse();
    animatePulse();
    speakerKickRef.current?.(1.15);
    shakeSnowRef.current?.(0.95);
  }

  useEffect(() => {
    if (props.entryPulse) {
      animatePulse(1400);
      speakerKickRef.current?.(1.0);
      shakeSnowRef.current?.(0.85);
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!liveRef.current.isFullscreen && !reducedMotion) {
        introShowcaseRef.current = {
          active: true,
          startMs: performance.now() + INTRO_SHOWCASE_DELAY_MS,
          durationMs: INTRO_SHOWCASE_DURATION_MS,
          snowImpulseStage: 0,
        };
      }
    }
  }, [props.entryPulse]);

  function handleCabinetClick(event: MouseEvent<HTMLDivElement>) {
    const target = (event.target as Element).closest<HTMLElement>('[data-action], [data-track-index]');
    if (!target) return;
    if (target.dataset.action === 'play') onTogglePlay();
    else if (target.dataset.action === 'pulse') pulse();
    else {
      const track = tracks[Number(target.dataset.trackIndex) % tracks.length];
      if (track) onSelectTrack?.(track);
    }
  }

  function resetView() {
    introShowcaseRef.current.active = false;
    pointer.current = null;
    setDragging(false);
    setRotation({ pitch: 0, yaw: 0 });
    onVisualSettingsChange?.({ cameraView: 'front', cameraZoom: 1 });
    viewportRef.current?.focus({ preventScroll: true });
  }

  function handleCabinetKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      const target = (event.target as Element).closest<HTMLElement>('[data-action], [data-track-index]');
      if (target) {
        event.preventDefault();
        target.click();
      }
    }
    if (isFullscreen || event.target !== event.currentTarget) return;
    if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      introShowcaseRef.current.active = false;
      setRotation(previous => ({
        yaw: Math.max(-62, Math.min(62, previous.yaw + (event.key === 'ArrowRight' ? 4 : event.key === 'ArrowLeft' ? -4 : 0))),
        pitch: Math.max(-32, Math.min(28, previous.pitch + (event.key === 'ArrowDown' ? 4 : event.key === 'ArrowUp' ? -4 : 0))),
      }));
    } else if (event.key === 'Home') {
      event.preventDefault();
      resetView();
    }
  }

  const introEnd = lyrics[0]?.time ?? Infinity;
  const introFade = Number.isFinite(introEnd)
    ? Math.max(0, Math.min(1, (currentTime - Math.max(0, introEnd - 2.5)) / Math.min(introEnd || 1, 2.5)))
    : 0;

  return (
    <section
      className={`gemini-player pbr-player ${isFullscreen ? 'is-fullscreen' : ''}`}
      data-screen={screen}
      data-playing={isPlaying}
      data-speakers={settings.showSpeakers}
      data-frame-material={finishId}
      style={{
        ...(frameMaterial && frameMaterialStyle(frameMaterial)),
        '--cavity-bg-1': palette[0],
        '--cavity-bg-2': palette[1],
        '--halo-tl': palette[2],
        '--halo-br': palette[3],
        '--bass-scale': 1 + bass * 0.035,
        '--bass-excursion': `${bass * 15}px`,
        '--glass-Sheen': settings.glassSheen,
        '--minimal-lyric-scale': settings.lyricSize,
        '--mode-lyric-scale': settings.lyricSize,
        '--gemini-room-color': backgroundColor,
      } as CSSProperties}
    >
      {!isFullscreen && (Math.abs(rotation.pitch) > 0.4 || Math.abs(rotation.yaw) > 0.4) && (
        <button
          type="button"
          className="gemini-reset-view"
          title="恢复正面视角"
          aria-label="恢复正面视角"
          onClick={resetView}
        >
          <RotateCcw size={20} aria-hidden="true" />
        </button>
      )}

      <div
        ref={viewportRef}
        className="gemini-scene-viewport pbr-scene-viewport"
        tabIndex={0}
        role="group"
        aria-label="Three.js PBR 三维音箱，拖拽旋转，滚轮缩放，点击喇叭脉冲，点击右侧绿色旋钮播放或暂停"
        onKeyDown={handleCabinetKey}
        onPointerDown={event => {
          if (event.button !== 0 || (event.target as Element).closest('button,input,label,[data-track-index]')) {
            return;
          }
          pointer.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            startX: event.clientX,
            startY: event.clientY,
            captured: false,
          };
        }}
        onPointerMove={event => {
          pointerMove3DRef.current?.(event.clientX, event.clientY, true);
          if (isFullscreen) return;
          const last = pointer.current;
          if (!last || last.id !== event.pointerId) return;
          if (!last.captured && Math.hypot(event.clientX - last.startX, event.clientY - last.startY) >= 4) {
            event.currentTarget.setPointerCapture(event.pointerId);
            last.captured = true;
            if (introShowcaseRef.current.active) {
              introShowcaseRef.current.active = false;
              setRotation({ yaw: livePoseRef.current.yaw, pitch: livePoseRef.current.pitch });
            }
            setDragging(true);
          }
          if (!last.captured) return;
          const dx = event.clientX - last.x;
          const dy = event.clientY - last.y;
          last.x = event.clientX;
          last.y = event.clientY;
          const dragSpeed = Math.hypot(dx, dy);
          if (dragSpeed > 2.2) {
            shakeSnowRef.current?.(Math.min(1.15, dragSpeed * 0.042));
          }
          setRotation(previous => ({
            yaw: Math.max(-62, Math.min(62, previous.yaw + dx * 0.35)),
            pitch: Math.max(-32, Math.min(28, previous.pitch - dy * 0.28)),
          }));
        }}
        onPointerUp={event => {
          const last = pointer.current;
          pointer.current = null;
          setDragging(false);
          if (last && Math.hypot(event.clientX - last.startX, event.clientY - last.startY) < 5) {
            const hitAction = raycastClickRef.current?.(event.clientX, event.clientY);
            if (hitAction === 'play') {
              knobSpinRef.current += 0.65;
              onTogglePlay();
            } else if (hitAction === 'pulse') {
              pulse();
            }
          }
        }}
        onPointerLeave={() => {
          pointerMove3DRef.current?.(0, 0, false);
        }}
        onPointerCancel={() => {
          pointer.current = null;
          setDragging(false);
        }}
        onLostPointerCapture={() => {
          pointer.current = null;
          setDragging(false);
        }}
      >
        {/* LAYER 1: WebGL Back Pass (rear CNC unibody, inner lit cavity walls, side knob/screws/I/O, feet & contact shadow) */}
        <canvas ref={backCanvasRef} className="pbr-canvas pbr-canvas--back" aria-hidden="true" />

        {/* LAYER 2: Perspective-locked & Aperture-clipped Interactive DOM Chamber */}
        <div ref={domClipRef} className="pbr-dom-clip-stage">
          <div
            ref={cabinetRef}
            className="gemini-cabinet-markup"
            onClick={handleCabinetClick}
            dangerouslySetInnerHTML={markup}
          />
        </div>

        {/* LAYER 3: WebGL Front Pass (front CNC bezel, 3-tier inner step, 5mm AR optical glass & transparent glass speakers) */}
        <div ref={frontCanvasHostRef} className="pbr-front-canvas-host" aria-hidden="true" />
      </div>

      {mediaMount &&
        createPortal(
          <>
            <GeminiCavityWaves
              bass={bass}
              speed={settings.speed}
              intensity={settings.intensity}
              contrast={settings.contrast}
              showLines={screen !== 'particles'}
            />
            {screen === 'particles' && (
              <>
                <ParticleLyricStage
                  settings={settings}
                  isPlaying={isPlaying}
                  externalPlayback={props.externalPlayback ?? false}
                  minimalist={false}
                  transparentBackground
                  currentTime={currentTime}
                  lyrics={lyrics}
                  audioAnalysis={audioAnalysis}
                  typographyStyle={props.typographyStyle}
                />
                {currentTime < introEnd && (
                  <div
                    className={`a2-idle a2-idle--particle ${coverArt ? 'a2-idle--with-cover' : ''}`}
                    style={{ opacity: 1 - introFade }}
                  >
                    {coverArt && <img src={coverArt} alt={trackTitle} />}
                    <strong>{trackTitle}</strong>
                    <small>{trackArtist}</small>
                  </div>
                )}
              </>
            )}
          </>,
          mediaMount,
        )}

      {isFullscreen && (
        <button
          className="gemini-exit-fullscreen glass-panel"
          type="button"
          onClick={onToggleFullscreen}
          aria-label="退出全屏"
        >
          <Minimize2 size={20} />
        </button>
      )}
    </section>
  );
}
