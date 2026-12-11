/**
 * [INPUT]: 接收播放状态、BPM、低频能量 bass、活动范围与层级参数；调用 ChamberCat/catRenderer 进行高 DPI 写实白猫绘制。
 * [OUTPUT]: 导出 ChamberCat 腔体纯白猫咪互动动效组件。
 * [POS]: 由 VitroboxPBRStage 与 GeminiPlayer 在极简（MINIMALIST）模式挂载于玻璃腔体台面走廊内。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { renderRealisticWhiteCat } from './ChamberCat/catRenderer';

// 默认水平活动安全走廊（对应底部开放玻璃台面，避开右下角环形喇叭）
const DEFAULT_MIN_X = 9;
const DEFAULT_MAX_X = 61;

/**
 * 独立可插拔的 <ChamberCat /> 主组件（高拟真纯白小猫）
 * - 11 种自然猫科姿态（漫步、小跑、端坐、律动、招手、舔爪洗脸、伸懒腰、跳跃、伏地蓄力、拍球、蜷缩打盹）
 * - 独立左右耳雷达微动、平滑眨眼与慢眨眼示爱、情绪瞳孔缩放、悬停抚摸呼噜互动、声光球追逐
 */
export function ChamberCat({
  isPlaying = true,
  bpm = 112,
  bass = 0,
  speedMultiplier = 1,
  minX = DEFAULT_MIN_X,
  maxX = DEFAULT_MAX_X,
  zIndex = 22,
}) {
  const containerRef = useRef(null);
  const catHostRef = useRef(null);
  const catCanvasRef = useRef(null);
  const mouseRef = useRef({ x: 0.35, y: 0.5, active: false });
  const hoveringCatRef = useRef(false);

  const clampCorridorX = useCallback(
    (val) => Math.max(minX, Math.min(maxX, val)),
    [minX, maxX],
  );

  const catRef = useRef({
    x: clampCorridorX(34),
    targetX: clampCorridorX(34),
    dir: 1,
    state: isPlaying ? 'groove' : 'sit',
    stateTimer: 3.0,
    stridePhase: 0,
    tailPhase: 0,
    breathPhase: 0,
    actionPhase: 0,
    // 平滑连续眨眼状态
    blinkTimer: 2.8,
    blinkProgress: 0, // 0 = 睁眼, >0 = 眨眼中
    blinkSpeed: 7.5,
    // 独立双耳微动
    earTimerL: 2.2,
    earTimerR: 3.6,
    earTwitchL: 0,
    earTwitchR: 0,
    earTargetL: 0,
    earTargetR: 0,
    // 平滑情绪瞳孔与头部跟随
    pupilDilation: 0.48,
    eyeLookX: 0,
    eyeLookY: 0,
    headTurnX: 0,
    // 跳跃弹性缩放
    hopY: 0,
    hopVel: 0,
    hopStretch: 1,
    idleCalmTime: 0,
    noteCooldown: 0,
    sleepZCooldown: 0,
    purrCooldown: 0,
    crouchDone: false,
  });

  const orbsRef = useRef([]);
  const particlesRef = useRef([]);
  const isPlayingRef = useRef(isPlaying);
  const bpmRef = useRef(bpm);
  const bassRef = useRef(bass);
  const speedRef = useRef(speedMultiplier);

  // 仅在光球/粒子变化时触发轻量化 React 重绘，猫咪本体 60fps 直绘 Canvas 零卡顿
  const [fxFrame, setFxFrame] = useState({ orbs: [], particles: [] });

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    bpmRef.current = bpm || 112;
  }, [bpm]);

  useEffect(() => {
    bassRef.current = bass || 0;
  }, [bass]);

  useEffect(() => {
    speedRef.current = speedMultiplier || 1;
  }, [speedMultiplier]);

  const emitParticle = useCallback(
    (x, y, type, color = '#38BDF8') => {
      particlesRef.current.push({
        id: `p-${Date.now()}-${Math.random()}`,
        x: clampCorridorX(x),
        y,
        vx: type === 'sparkle' ? (Math.random() - 0.5) * 42 : (Math.random() - 0.5) * 8,
        vy: type === 'sparkle' ? -20 - Math.random() * 32 : -17 - Math.random() * 10,
        life: 1,
        maxLife: type === 'sparkle' ? 0.8 : 1.7,
        type,
        color,
        text:
          type === 'note'
            ? Math.random() > 0.5
              ? '♪'
              : '♫'
            : type === 'zzz'
            ? Math.random() > 0.5
              ? 'z'
              : 'Z'
            : type === 'purr'
            ? '♡'
            : '✦',
      });
    },
    [clampCorridorX],
  );

  const spawnOrbAt = useCallback(
    (xPercent) => {
      const clampedX = clampCorridorX(xPercent);
      const hues = ['#38BDF8', '#F4A9B8', '#F6C445', '#A78BFA'];
      orbsRef.current = [
        {
          id: `orb-${Date.now()}-${Math.random()}`,
          x: clampedX,
          y: -52,
          vy: 0,
          hits: 0,
          hue: hues[Math.floor(Math.random() * hues.length)],
          pulse: 0,
        },
      ];
      catRef.current.crouchDone = false;
    },
    [clampCorridorX],
  );

  // 60fps 写实自主行为物理循环 + 高 DPI Canvas 直接渲染
  useEffect(() => {
    let animId;
    let lastTime = performance.now();
    let fxSyncCounter = 0;

    const step = (now) => {
      try {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const playing = isPlayingRef.current;
        const spd = Math.max(0.45, Math.min(2.0, speedRef.current));
        const liveBass = Math.max(0, Math.min(1, bassRef.current));
        const beatFreq = (bpmRef.current / 60) * Math.PI * 2;
        const synthBeat = playing ? Math.pow(Math.max(0, Math.sin((now / 1000) * beatFreq)), 3) : 0;
        const beatBounce = playing ? Math.max(synthBeat * 0.72, liveBass) : 0;

        // 1. 更新掉落的声光球物理反弹
        const hadFx = orbsRef.current.length > 0 || particlesRef.current.length > 0;
        orbsRef.current = orbsRef.current
          .map((orb) => {
            let { y, vy, pulse } = orb;
            pulse += dt * 4.5;
            if (y < 0 || Math.abs(vy) > 4) {
              vy += 420 * dt;
              y += vy * dt;
              if (y >= 0) {
                y = 0;
                vy = -vy * 0.44;
                if (Math.abs(vy) < 18) vy = 0;
              }
            }
            return { ...orb, y, vy, pulse };
          })
          .filter((o) => o.hits < 2);

        // 2. 更新飘浮粒子（音符 / zZz / 呼噜爱心 / 击球星光）
        particlesRef.current = particlesRef.current
          .map((p) => ({
            ...p,
            x: clampCorridorX(p.x + p.vx * dt * 0.12),
            y: p.y + p.vy * dt,
            vy: p.type === 'sparkle' ? p.vy + 68 * dt : p.vy,
            life: p.life - dt / p.maxLife,
          }))
          .filter((p) => p.life > 0);

        // 3. 更新高拟真纯白小猫状态机
        const c = catRef.current;
        c.tailPhase += dt * (c.state === 'groove' || c.state === 'crouch' ? 4.6 : 2.2) * spd;
        c.breathPhase += dt * (c.state === 'sleep' ? 1.65 : 2.35);
        c.actionPhase += dt * spd;
        c.stateTimer -= dt;
        c.noteCooldown = Math.max(0, c.noteCooldown - dt);
        c.sleepZCooldown = Math.max(0, c.sleepZCooldown - dt);
        c.purrCooldown = Math.max(0, c.purrCooldown - dt);

        // 跳跃物理 + 起跳/落地自然挤压拉伸
        if (c.hopY > 0 || c.hopVel > 0) {
          c.hopY += c.hopVel * dt;
          c.hopVel -= 370 * dt;
          const stretchTarget = c.hopVel > 20 ? 1.07 : c.hopVel < -20 ? 1.04 : 1.0;
          c.hopStretch += (stretchTarget - c.hopStretch) * Math.min(1, dt * 16);
          if (c.hopY <= 0) {
            c.hopY = 0;
            c.hopVel = 0;
            c.hopStretch = 0.91; // 落地瞬间微弱蓄力压扁
            if (c.state === 'hop') {
              c.state = playing ? 'groove' : 'sit';
              c.stateTimer = 2.6;
            }
          }
        } else {
          c.hopStretch += (1 - c.hopStretch) * Math.min(1, dt * 12);
        }

        // 平滑自然眨眼（含缓慢安心“猫式慢眨眼”）
        if (c.blinkProgress > 0) {
          c.blinkProgress += dt * c.blinkSpeed;
          if (c.blinkProgress >= Math.PI) {
            c.blinkProgress = 0;
            c.blinkTimer = 2.6 + Math.random() * 3.4;
          }
        } else {
          c.blinkTimer -= dt;
          if (c.blinkTimer <= 0) {
            c.blinkProgress = 0.01;
            // 25% 概率触发温柔缓慢的猫咪信任慢眨眼
            c.blinkSpeed = hoveringCatRef.current || Math.random() < 0.25 ? 4.2 : 9.2;
          }
        }

        // 独立双耳微动（模拟猫耳独立捕捉环境声响与节拍）
        c.earTimerL -= dt;
        if (c.earTimerL <= 0) {
          c.earTargetL = Math.random() < 0.6 ? (Math.random() - 0.5) * 14 : 0;
          c.earTimerL = 1.4 + Math.random() * 3.2;
        }
        c.earTimerR -= dt;
        if (c.earTimerR <= 0) {
          c.earTargetR = Math.random() < 0.6 ? (Math.random() - 0.5) * 14 : 0;
          c.earTimerR = 1.6 + Math.random() * 3.5;
        }
        const beatEarBoost = c.state === 'groove' ? beatBounce * 5.5 : c.state === 'crouch' ? -7 : 0;
        c.earTwitchL += (c.earTargetL + beatEarBoost - c.earTwitchL) * Math.min(1, dt * 11);
        c.earTwitchR += (c.earTargetR + beatEarBoost - c.earTwitchR) * Math.min(1, dt * 11);

        // 悬停轻抚小猫时触发呼噜惬意反馈
        const isPurring = hoveringCatRef.current && c.state !== 'walk' && c.state !== 'trot' && c.state !== 'crouch';
        if (isPurring && c.purrCooldown <= 0) {
          emitParticle(c.x + (Math.random() - 0.5) * 5, -56, 'purr', '#F4A9B8');
          c.purrCooldown = 1.8;
        }

        // 追光球互动流程：伏地蓄力(crouch) -> 小跑(trot) -> 拍球(bat) -> 爆星光
        const activeOrb = orbsRef.current[0];
        if (activeOrb && c.state !== 'sleep' && c.state !== 'stretch') {
          const distToOrb = activeOrb.x - c.x;
          const stopDist = 5.5;

          if (!c.crouchDone && c.state !== 'crouch' && c.state !== 'trot' && c.state !== 'bat') {
            c.dir = distToOrb >= 0 ? 1 : -1;
            c.state = 'crouch';
            c.stateTimer = 0.68;
            c.actionPhase = 0;
          } else if (c.state === 'crouch') {
            c.dir = distToOrb >= 0 ? 1 : -1;
            if (c.stateTimer <= 0) {
              c.crouchDone = true;
              c.state = Math.abs(distToOrb) > stopDist ? 'trot' : 'bat';
              c.stateTimer = 0.48;
            }
          } else if (Math.abs(distToOrb) > stopDist) {
            c.state = 'trot';
            c.dir = distToOrb >= 0 ? 1 : -1;
            c.x = clampCorridorX(c.x + Math.sign(distToOrb) * 23 * spd * dt);
            c.stridePhase += dt * 12.5 * spd;
          } else {
            c.state = 'bat';
            c.dir = distToOrb >= 0 ? 1 : -1;
            if (c.stateTimer <= 0) {
              c.hopVel = 98;
              c.stateTimer = 0.48;
              activeOrb.hits += 1;
              const pastel = ['#38BDF8', '#F4A9B8', '#F6C445', '#FFFFFF'];
              const count = activeOrb.hits >= 2 ? 12 : 5;
              for (let i = 0; i < count; i++) {
                emitParticle(activeOrb.x, -14, 'sparkle', pastel[i % pastel.length]);
              }
              if (activeOrb.hits < 2) {
                activeOrb.x = clampCorridorX(activeOrb.x + c.dir * (7 + Math.random() * 6));
                activeOrb.vy = -125;
              }
            }
          }
          c.idleCalmTime = 0;
        } else {
          if (c.state === 'crouch' || c.state === 'trot' || c.state === 'bat') {
            c.state = 'pawWave';
            c.stateTimer = 1.6;
            c.actionPhase = 0;
          }

          if (c.state === 'sleep' && playing && c.stateTimer <= 0) {
            c.state = 'stretch';
            c.stateTimer = 1.65;
            c.actionPhase = 0;
            c.idleCalmTime = 0;
          }

          if (c.state === 'stretch' || c.state === 'pawWave' || c.state === 'groom') {
            if (c.stateTimer <= 0) {
              c.state = playing ? 'groove' : 'sit';
              c.stateTimer = 2.8 + Math.random() * 2.5;
            }
          } else if (c.state === 'sleep') {
            if (c.sleepZCooldown <= 0) {
              emitParticle(c.x + 2, -28, 'zzz', '#94A3B8');
              c.sleepZCooldown = 1.75;
            }
          } else if (c.state === 'walk') {
            const dx = c.targetX - c.x;
            if (Math.abs(dx) < 1.0) {
              c.x = clampCorridorX(c.targetX);
              const nextRoll = Math.random();
              if (nextRoll < 0.28) {
                c.state = 'pawWave';
                c.stateTimer = 2.0;
                c.actionPhase = 0;
              } else if (nextRoll < 0.52) {
                c.state = 'groom';
                c.stateTimer = 2.8;
                c.actionPhase = 0;
              } else {
                c.state = playing ? 'groove' : 'sit';
                c.stateTimer = 3.0 + Math.random() * 3.0;
              }
            } else {
              c.dir = dx >= 0 ? 1 : -1;
              c.x = clampCorridorX(c.x + Math.sign(dx) * 9.8 * spd * dt);
              c.stridePhase += dt * 7.2 * spd;
            }
          } else if (c.state !== 'hop') {
            c.state = playing ? 'groove' : 'sit';

            if (playing && c.noteCooldown <= 0 && beatBounce > 0.6 && Math.random() < 0.24) {
              emitParticle(c.x + (Math.random() - 0.5) * 4, -56, 'note', '#38BDF8');
              c.noteCooldown = 2.6 + Math.random() * 2.2;
            }

            if (!playing && !isPurring) {
              c.idleCalmTime += dt;
              if (c.idleCalmTime > 7.0) {
                c.state = 'sleep';
                c.stateTimer = 9;
              }
            } else {
              c.idleCalmTime = 0;
            }

            if (c.stateTimer <= 0 && c.state !== 'sleep') {
              const roll = Math.random();
              if (!playing && roll < 0.36) {
                c.state = 'sleep';
                c.stateTimer = 10;
              } else if (roll < 0.52) {
                c.state = 'walk';
                const span = maxX - minX;
                const spots = [0.08, 0.28, 0.5, 0.72, 0.92].map((r) => minX + span * r);
                const pick = spots[Math.floor(Math.random() * spots.length)];
                c.targetX = clampCorridorX(pick + (Math.random() - 0.5) * 6);
                c.stateTimer = 8;
              } else if (roll < 0.72) {
                c.state = 'pawWave';
                c.stateTimer = 2.1;
                c.actionPhase = 0;
              } else if (roll < 0.87) {
                c.state = 'groom';
                c.stateTimer = 2.8;
                c.actionPhase = 0;
              } else {
                c.state = 'stretch';
                c.stateTimer = 1.75;
                c.actionPhase = 0;
              }
            }
          }
        }

        // 终极硬性边界锁定，确保永不超出底部玻璃活动走廊
        c.x = clampCorridorX(c.x);

        // 平滑眼神追踪、头部微转与情绪瞳孔缩放
        const flipX =
          (c.state === 'walk' || c.state === 'trot' || c.state === 'crouch' || c.state === 'stretch') && c.dir < 0;
        const catNormX = c.x / 100;
        const rawLookX = activeOrb
          ? Math.max(-1, Math.min(1, (activeOrb.x - c.x) / 14))
          : mouseRef.current.active
          ? Math.max(-1, Math.min(1, (mouseRef.current.x - catNormX) * 3.4))
          : 0;
        const rawLookY = activeOrb
          ? Math.max(-1, Math.min(1, (activeOrb.y + 18) / 48))
          : mouseRef.current.active
          ? Math.max(-1, Math.min(1, (mouseRef.current.y - 0.55) * 2.4))
          : 0;
        const targetEyeX = flipX ? -rawLookX : rawLookX;
        c.eyeLookX += (targetEyeX - c.eyeLookX) * Math.min(1, dt * 10);
        c.eyeLookY += (rawLookY - c.eyeLookY) * Math.min(1, dt * 10);
        c.headTurnX += (targetEyeX * 0.65 - c.headTurnX) * Math.min(1, dt * 6);

        // 捕猎/追球/跳跃时瞳孔明显放大，平静时保持优雅杏仁竖瞳
        const targetPupil =
          c.state === 'crouch' || c.state === 'bat' || c.state === 'hop'
            ? 0.9
            : c.state === 'trot' || c.state === 'pawWave'
            ? 0.72
            : isPurring
            ? 0.64
            : 0.42 + beatBounce * 0.16;
        c.pupilDilation += (targetPupil - c.pupilDilation) * Math.min(1, dt * 7);

        // 连续眼睑开合（睡觉闭眼、呼噜/惬意微眯、眨眼平滑闭合）
        const baseLid = c.state === 'sleep' ? 0 : isPurring ? 0.54 : c.state === 'crouch' ? 1.0 : 0.94;
        const blinkFactor = c.blinkProgress > 0 ? 1 - Math.sin(c.blinkProgress) : 1;
        const eyelidOpen = Math.max(0, baseLid * blinkFactor);

        // 直接更新容器水平位置与高 DPI Canvas 画面（无 React 逐帧 reconcile 开销）
        const host = catHostRef.current;
        if (host) {
          host.style.left = `${c.x.toFixed(3)}%`;
        }
        const canvas = catCanvasRef.current;
        if (canvas) {
          const cssW = canvas.clientWidth || 128;
          const cssH = canvas.clientHeight || 110;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = Math.round(cssW * dpr);
          const targetH = Math.round(cssH * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderRealisticWhiteCat(ctx, cssW, cssH, dpr, {
              pose: c.state,
              stridePhase: c.stridePhase,
              tailPhase: c.tailPhase,
              breathPhase: c.breathPhase,
              beatBounce,
              actionPhase: c.actionPhase,
              eyelidOpen,
              pupilDilation: c.pupilDilation,
              earTwitchL: c.earTwitchL,
              earTwitchR: c.earTwitchR,
              eyeLookX: c.eyeLookX,
              eyeLookY: c.eyeLookY,
              headTurnX: c.headTurnX,
              hopY: c.hopY,
              hopStretch: c.hopStretch,
              purring: isPurring,
              flipX,
            });
          }
        }

        // 仅在存在光球或粒子时按需同步轻量化 FX 图层
        const hasFx = orbsRef.current.length > 0 || particlesRef.current.length > 0;
        if (hasFx || hadFx) {
          fxSyncCounter++;
          if (fxSyncCounter % 2 === 0 || !hasFx) {
            setFxFrame({
              orbs: [...orbsRef.current],
              particles: [...particlesRef.current],
            });
          }
        }
      } catch (err) {
        console.error('[ChamberCat] animation error:', err);
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [clampCorridorX, emitParticle, minX, maxX]);

  const handleMouseMove = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    mouseRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      active: true,
    };
  };

  // 点击底部安全走廊区域直接掉落逗猫声光球
  const handleLedgeClick = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickXPercent = ((e.clientX - rect.left) / rect.width) * 100;
    if (clickXPercent >= minX - 3 && clickXPercent <= maxX + 4) {
      spawnOrbAt(clickXPercent);
    }
  };

  // 点击小白猫本体：叫醒伸懒腰，或招手/开心跳跃
  const handleCatClick = (e) => {
    e.stopPropagation();
    const c = catRef.current;
    if (c.state === 'sleep') {
      c.state = 'stretch';
      c.stateTimer = 1.75;
      c.actionPhase = 0;
      c.idleCalmTime = 0;
      emitParticle(c.x, -44, 'sparkle', '#F6C445');
    } else if (Math.random() > 0.45) {
      c.state = 'pawWave';
      c.stateTimer = 2.1;
      c.actionPhase = 0;
      emitParticle(c.x, -60, 'note', '#38BDF8');
    } else {
      c.state = 'hop';
      c.hopVel = 142;
      emitParticle(c.x, -60, 'sparkle', '#F4A9B8');
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseRef.current.active = false;
        hoveringCatRef.current = false;
      }}
      onClick={handleLedgeClick}
      title="点击底部玻璃台面掉落光球逗猫 · 悬停轻抚或点击小白猫互动"
      style={{
        position: 'absolute',
        left: '4.2%',
        right: '4.2%',
        bottom: '6.6%',
        height: '44%',
        zIndex,
        cursor: 'pointer',
        userSelect: 'none',
        overflow: 'visible',
      }}
    >
      {/* 掉落的发光逗猫球（仅出现在安全走廊内） */}
      {fxFrame.orbs.map((orb) => (
        <div
          key={orb.id}
          style={{
            position: 'absolute',
            bottom: '9%',
            left: `${orb.x}%`,
            transform: `translate(-50%, ${orb.y}px)`,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '9999px',
              background: `radial-gradient(circle at 35% 35%, #FFFFFF 0%, ${orb.hue} 65%, transparent 100%)`,
              boxShadow: `0 0 14px ${orb.hue}, 0 0 4px #FFFFFF`,
              transform: `scale(${1 + Math.sin(orb.pulse) * 0.12})`,
            }}
          />
          <div
            style={{
              width: '20px',
              height: '6px',
              borderRadius: '9999px',
              margin: '2px auto 0',
              filter: 'blur(2px)',
              opacity: 0.4,
              backgroundColor: orb.hue,
            }}
          />
        </div>
      ))}

      {/* 飘浮音符 / 睡觉 zZz / 呼噜爱心 / 击球星光粒子 */}
      {fxFrame.particles.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            bottom: '12%',
            left: `${p.x}%`,
            transform: `translate(-50%, ${p.y}px) scale(${0.7 + p.life * 0.5})`,
            opacity: Math.max(0, p.life),
            color: p.color,
            fontWeight: 700,
            fontSize: p.type === 'sparkle' ? '11px' : p.type === 'zzz' ? '13px' : '15px',
            textShadow: `0 0 8px ${p.color}`,
            fontFamily: "'Space Grotesk', system-ui, sans-serif",
            pointerEvents: 'none',
          }}
        >
          {p.text}
        </div>
      ))}

      {/* 高 DPI 写实纯白小猫画布容器（内置接触阴影 + 底部玻璃倒影） */}
      <div
        ref={catHostRef}
        onClick={handleCatClick}
        onMouseEnter={() => {
          hoveringCatRef.current = true;
        }}
        onMouseLeave={() => {
          hoveringCatRef.current = false;
        }}
        style={{
          position: 'absolute',
          bottom: '-6%',
          left: '34%',
          width: 'clamp(64px, 11.2%, 94px)',
          aspectRatio: '220 / 190',
          cursor: 'pointer',
          transform: 'translateX(-50%)',
          willChange: 'left',
        }}
      >
        <canvas
          ref={catCanvasRef}
          aria-label="极简模式纯白互动小猫"
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
          }}
        />
      </div>
    </div>
  );
}

export default ChamberCat;
