/**
 * [INPUT]: depends on react (useEffect, useLayoutEffect, useRef, useState), react-dom (createPortal), lucide-react (Volume2, VolumeX), ./HalofluxLoader.css, and static video/poster in /assets/loader/
 * [OUTPUT]: exports HalofluxLoader component and HalofluxLoaderController window contract
 * [POS]: fullscreen 24s looping acoustic-portal video intro overlay mounted before the VITROBOX 3D speaker player
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX } from 'lucide-react';
import './HalofluxLoader.css';

export interface HalofluxLoaderController {
  onEnterCallback: (() => void) | null;
  enterExperience: () => void;
  resetLoader: () => void;
}

declare global {
  interface Window { VitroboxHaloLoader?: HalofluxLoaderController; }
}

const LOADER_VIDEO_SRC = '/assets/loader/vitrobox-rock-loader.mp4';
const LOADER_POSTER_SRC = '/assets/loader/vitrobox-rock-loader-poster.webp';

export function HalofluxLoader({ onEnter, onVisibilityChange }: {
  onEnter: () => void;
  onVisibilityChange: (visible: boolean) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const enterBtnRef = useRef<HTMLButtonElement>(null);
  const callbacksRef = useRef({ onEnter, onVisibilityChange });
  const [isMuted, setIsMuted] = useState(true);

  useLayoutEffect(() => {
    callbacksRef.current = { onEnter, onVisibilityChange };
  });

  useLayoutEffect(() => {
    const root = rootRef.current;
    const video = videoRef.current;
    if (!root || !video) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    let visible = true;
    let collapsing = false;
    let exitTimer = 0;

    function lockPage() {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }

    function unlockPage() {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    }

    function silenceAndPauseVideo() {
      if (!video) return;
      video.pause();
      video.muted = true;
      setIsMuted(true);
    }

    function startMutedAutoplay() {
      if (!video) return;
      video.defaultMuted = true;
      video.muted = true;
      setIsMuted(true);
      video.play().catch(() => {});
    }

    function finishExit() {
      if (!visible || !collapsing || !root) return;
      visible = false;
      window.clearTimeout(exitTimer);
      silenceAndPauseVideo();
      root.style.display = 'none';
      root.setAttribute('aria-hidden', 'true');
      unlockPage();
      callbacksRef.current.onVisibilityChange(false);
    }

    const controller: HalofluxLoaderController = {
      // Invoke synchronously from the click: awaiting the animation loses audio permission.
      onEnterCallback: () => callbacksRef.current.onEnter(),
      enterExperience() {
        if (!visible || collapsing || !root) return;
        collapsing = true;
        silenceAndPauseVideo();
        try {
          controller.onEnterCallback?.();
        } finally {
          root.classList.add('loader-collapsing');
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          exitTimer = window.setTimeout(finishExit, reducedMotion ? 180 : 760);
        }
      },
      resetLoader() {
        if (!root) return;
        window.clearTimeout(exitTimer);
        visible = true;
        collapsing = false;
        root.style.removeProperty('display');
        root.removeAttribute('aria-hidden');
        root.classList.remove('loader-collapsing');
        lockPage();
        callbacksRef.current.onVisibilityChange(true);
        if (video) {
          video.currentTime = 0;
          startMutedAutoplay();
        }
        enterBtnRef.current?.focus({ preventScroll: true });
      },
    };

    function handleTransitionEnd(event: TransitionEvent) {
      if (event.target === root && event.propertyName === 'transform') {
        finishExit();
      }
    }

    window.VitroboxHaloLoader = controller;
    root.addEventListener('transitionend', handleTransitionEnd);
    lockPage();
    startMutedAutoplay();
    enterBtnRef.current?.focus({ preventScroll: true });

    return () => {
      window.clearTimeout(exitTimer);
      silenceAndPauseVideo();
      unlockPage();
      root.removeEventListener('transitionend', handleTransitionEnd);
      if (window.VitroboxHaloLoader === controller) {
        delete window.VitroboxHaloLoader;
      }
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    if (!isMuted && video.paused) {
      video.play().catch(() => {});
    }
  }, [isMuted]);

  const handleSoundToggle = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    const nextMuted = !isMuted;
    if (video) {
      video.muted = nextMuted;
      if (!nextMuted) {
        video.play().catch(() => {});
      }
    }
    setIsMuted(nextMuted);
  };

  const handleOverlayClick = () => {
    window.VitroboxHaloLoader?.enterExperience();
  };

  const handleOverlayKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      const target = event.target as HTMLElement | null;
      if (target?.dataset.soundToggle === 'true') return;
      event.preventDefault();
      event.stopPropagation();
      window.VitroboxHaloLoader?.enterExperience();
    }
  };

  return createPortal(
    <div
      ref={rootRef}
      id="halofluxLoader"
      className="haloflux-loader-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="VITROBOX 声学视界片头，点击进入播放器"
      onClick={handleOverlayClick}
      onKeyDown={handleOverlayKeyDown}
    >
      <video
        ref={videoRef}
        className="haloflux-loader-video"
        src={LOADER_VIDEO_SRC}
        poster={LOADER_POSTER_SRC}
        autoPlay
        loop
        muted={isMuted}
        playsInline
        preload="auto"
      />

      <div className="haloflux-loader-scrim-top" aria-hidden="true" />
      <div className="haloflux-loader-scrim-bottom" aria-hidden="true" />

      <div className="haloflux-hud-top">
        <div className="haloflux-brand-badge">
          <span className="haloflux-live-dot" aria-hidden="true" />
          <span className="haloflux-brand-text">VITROBOX · ACOUSTIC PORTAL</span>
        </div>

        <div className="haloflux-top-actions">
          <button
            type="button"
            data-sound-toggle="true"
            className={`haloflux-sound-btn ${isMuted ? '' : 'is-unmuted'}`}
            onClick={handleSoundToggle}
            aria-label={isMuted ? '开启片头摇滚原声' : '静音片头原声'}
            aria-pressed={!isMuted}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{isMuted ? '开启原声' : '片头原声'}</span>
          </button>

          <button
            ref={enterBtnRef}
            type="button"
            aria-label="点击进入 VITROBOX 播放器"
            className="ignite-cta-pill"
          >
            <span className="haloflux-cta-dot" aria-hidden="true" />
            <span>ENTER PLAYER · 进入播放器</span>
          </button>
        </div>
      </div>

      <div className="haloflux-hud-bottom" aria-hidden="true">
        <span className="haloflux-bottom-hint">CLICK ANYWHERE TO ENTER · 点击画面任意处进入播放器</span>
      </div>
    </div>,
    document.body
  );
}
