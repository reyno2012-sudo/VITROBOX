/**
 * [INPUT]: 接收播放状态、活动范围和层级参数。
 * [OUTPUT]: 导出 ChamberCat 腔体猫咪动效。
 * [POS]: 由 GeminiPlayer 在极简模式挂载。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

/**
 * ============================================================================
 * VITROBOX — <ChamberCat /> 独立纯白猫咪腔体动效组件 (Zero-Dependency)
 * ============================================================================
 * 给 Codex 的最小侵入式接入说明：
 * 1. 将本文件保存为 src/components/ChamberCat.jsx（或 .tsx）。
 * 2. 不要修改播放器现有的布局、样式、音频逻辑、按钮或顶部栏。
 * 3. 仅在渲染透明玻璃腔体内部图层的组件中引入，并在 MINIMALIST 模式下条件挂载：
 *      {mode === 'minimalist' && (
 *        <ChamberCat
 *          isPlaying={isPlaying}
 *          bpm={currentTrack?.bpm || 112}
 *          speedMultiplier={1}
 *        />
 *      )}
 * 4. 层级要求（Z-Index）：
 *    - 放置于背板背景层之上、左右中空环形喇叭层及前挡风玻璃反光层之下（默认 zIndex: 22）。
 *    - 活动范围已硬锁定在底部开放玻璃台面走廊内（x ∈ [9%, 61%]），不会越界撞到右下角喇叭。
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';

// 默认水平活动安全走廊（对应底部开放玻璃台面，避开右下角环形喇叭）
const DEFAULT_MIN_X = 9;
const DEFAULT_MAX_X = 61;

/**
 * 纯矢量小白猫渲染子组件（支持 11 种姿态 + 底部玻璃倒影）
 */
const VectorWhiteCat = ({
  pose = 'sit', // 'walk' | 'trot' | 'sit' | 'groove' | 'pawWave' | 'groom' | 'stretch' | 'hop' | 'crouch' | 'bat' | 'sleep'
  stridePhase = 0,
  tailPhase = 0,
  breathPhase = 0,
  beatBounce = 0,
  actionPhase = 0,
  blink = false,
  eyeLook = { x: 0, y: 0 },
  isReflection = false,
  uid = 'vitrobox-whitecat',
}) => {
  const strokeColor = 'rgba(100, 116, 139, 0.48)';
  const whiskerColor = 'rgba(100, 116, 139, 0.62)';
  const noseColor = '#E8859A';
  const padColor = '#F2A0AE';

  // 限制瞳孔跟随光标的最大偏移量
  const px = Math.max(-2.5, Math.min(2.5, eyeLook.x));
  const py = Math.max(-2.1, Math.min(2.1, eyeLook.y));

  // 尾巴摆动幅度随情绪/状态变化
  const tailWag =
    Math.sin(tailPhase) *
    (pose === 'groove' || pose === 'pawWave'
      ? 11
      : pose === 'crouch'
      ? 16
      : pose === 'bat' || pose === 'hop'
      ? 14
      : 7);

  // 头部上下律动与微微歪头
  const headBobY =
    pose === 'groove'
      ? beatBounce * 3.4
      : pose === 'walk' || pose === 'trot'
      ? Math.abs(Math.sin(stridePhase)) * -2.2
      : Math.sin(breathPhase) * 0.7;

  const headTilt =
    pose === 'pawWave'
      ? -10 + Math.sin(actionPhase * 3.5) * 4
      : pose === 'groove'
      ? Math.sin(tailPhase * 1.3) * 5
      : pose === 'groom'
      ? 8 + Math.sin(actionPhase * 5) * 4
      : pose === 'bat'
      ? -7
      : 0;

  // 渐变与倒影遮罩定义（使用唯一 uid 避免与宿主 SVG 冲突）
  const renderDefs = () => (
    <defs>
      <radialGradient id={`furBody-${uid}`} cx="44%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="68%" stopColor="#F8FAFC" />
        <stop offset="92%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </radialGradient>

      <radialGradient id={`furHead-${uid}`} cx="46%" cy="36%" r="64%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="72%" stopColor="#F8FAFC" />
        <stop offset="95%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </radialGradient>

      <linearGradient id={`furTail-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="65%" stopColor="#F1F5F9" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </linearGradient>

      <linearGradient id={`earPink-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#F4A9B8" />
        <stop offset="65%" stopColor="#F9CFD8" />
        <stop offset="100%" stopColor="#FCE7EB" />
      </linearGradient>

      <linearGradient id={`iris-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0EA5E9" />
        <stop offset="48%" stopColor="#38BDF8" />
        <stop offset="78%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#F6C445" />
      </linearGradient>

      <linearGradient id={`reflFade-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="white" stopOpacity="0.28" />
        <stop offset="55%" stopColor="white" stopOpacity="0.08" />
        <stop offset="100%" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <mask id={`reflMask-${uid}`}>
        <rect x="0" y="0" width="150" height="120" fill={`url(#reflFade-${uid})`} />
      </mask>
    </defs>
  );

  // 水汪汪蓝金渐变大眼睛（支持闭眼睡觉、眯眼洗脸、自然眨眼、追随鼠标）
  const renderEyes = (cxL, cxR, cy, scale = 1) => {
    if (pose === 'sleep') {
      return (
        <g stroke="#64748B" strokeWidth="1.9" strokeLinecap="round" fill="none">
          <path d={`M ${cxL - 4.8} ${cy + 1} Q ${cxL} ${cy + 5.2} ${cxL + 4.8} ${cy + 1}`} />
          <path d={`M ${cxR - 4.8} ${cy + 1} Q ${cxR} ${cy + 5.2} ${cxR + 4.8} ${cy + 1}`} />
        </g>
      );
    }

    if (pose === 'groom') {
      return (
        <g stroke="#475569" strokeWidth="2.0" strokeLinecap="round" fill="none">
          <path d={`M ${cxL - 5} ${cy + 2} Q ${cxL} ${cy - 4.2} ${cxL + 5} ${cy + 2}`} />
          <path d={`M ${cxR - 5} ${cy + 2} Q ${cxR} ${cy - 4.2} ${cxR + 5} ${cy + 2}`} />
        </g>
      );
    }

    if (blink) {
      return (
        <g stroke="#334155" strokeWidth="2.0" strokeLinecap="round" fill="none">
          <path d={`M ${cxL - 5.2} ${cy} Q ${cxL} ${cy + 2.2} ${cxL + 5.2} ${cy}`} />
          <path d={`M ${cxR - 5.2} ${cy} Q ${cxR} ${cy + 2.2} ${cxR + 5.2} ${cy}`} />
        </g>
      );
    }

    const rx = 6.2 * scale;
    const ry = 7.4 * scale;

    const drawSingleEye = (cx, isRight) => (
      <g>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#iris-${uid})`} stroke="#1E293B" strokeWidth="1.15" />
        <path
          d={`M ${cx - rx * 0.65} ${cy + ry * 0.42} Q ${cx} ${cy + ry * 0.96} ${cx + rx * 0.65} ${cy + ry * 0.42}`}
          fill="none"
          stroke="#F6C445"
          strokeWidth={1.6 * scale}
          strokeLinecap="round"
          opacity="0.92"
        />
        <ellipse cx={cx + px} cy={cy + py} rx={rx * 0.62} ry={ry * 0.68} fill="#090D16" />
        <circle cx={cx + px - 1.9 * scale} cy={cy + py - 2.5 * scale} r={2.05 * scale} fill="#FFFFFF" />
        <circle cx={cx + px + 1.8 * scale} cy={cy + py + 2.1 * scale} r={0.95 * scale} fill="#FFFFFF" opacity="0.9" />
        <path
          d={
            isRight
              ? `M ${cx - rx * 0.85} ${cy - ry * 0.55} Q ${cx} ${cy - ry * 1.18} ${cx + rx * 1.12} ${cy - ry * 0.48}`
              : `M ${cx + rx * 0.85} ${cy - ry * 0.55} Q ${cx} ${cy - ry * 1.18} ${cx - rx * 1.12} ${cy - ry * 0.48}`
          }
          fill="none"
          stroke="#1E293B"
          strokeWidth={1.65 * scale}
          strokeLinecap="round"
        />
      </g>
    );

    return (
      <g>
        {drawSingleEye(cxL, false)}
        {drawSingleEye(cxR, true)}
      </g>
    );
  };

  // 粉嫩鼻头、:3 微笑嘴与纤细胡须
  const renderMuzzleAndWhiskers = (cx, cy, spread = 19) => (
    <g>
      <path
        d={`M ${cx - 2.8},${cy - 0.6} Q ${cx},${cy - 1.5} ${cx + 2.8},${cy - 0.6} L ${cx},${cy + 2.4} Z`}
        fill={noseColor}
      />
      <path
        d={`M ${cx - 5.2},${cy + 3.6} Q ${cx - 2.6},${cy + 6.4} ${cx},${cy + 3.4} Q ${cx + 2.6},${cy + 6.4} ${cx + 5.2},${cy + 3.6}`}
        fill="none"
        stroke="#475569"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g stroke={whiskerColor} strokeWidth="0.9" strokeLinecap="round">
        <line x1={cx - spread + 5} y1={cy - 0.5} x2={cx - spread - 12} y2={cy - 4.2} />
        <line x1={cx - spread + 4} y1={cy + 2.2} x2={cx - spread - 13} y2={cy + 1.8} />
        <line x1={cx - spread + 5} y1={cy + 4.8} x2={cx - spread - 11} y2={cy + 7.2} />

        <line x1={cx + spread - 5} y1={cy - 0.5} x2={cx + spread + 12} y2={cy - 4.2} />
        <line x1={cx + spread - 4} y1={cy + 2.2} x2={cx + spread + 13} y2={cy + 1.8} />
        <line x1={cx + spread - 5} y1={cy + 4.8} x2={cx + spread + 11} y2={cy + 7.2} />
      </g>
    </g>
  );

  // 玫瑰粉内耳与白色耳毛细节
  const renderFluffyEars = (earTwitch = 0) => (
    <g>
      <g transform={`rotate(${-earTwitch}, -16, -12)`}>
        <path
          d="M -23,-6 Q -27,-22 -22,-33 Q -11,-27 -3,-16 Z"
          fill={`url(#furHead-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path d="M -20,-10 Q -22,-20 -19,-28 Q -12,-23 -7,-15 Z" fill={`url(#earPink-${uid})`} />
        <path d="M -17,-12 L -13,-15 M -15,-9 L -11,-12" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" />
      </g>

      <g transform={`rotate(${earTwitch}, 16, -12)`}>
        <path
          d="M 23,-6 Q 27,-22 22,-33 Q 11,-27 3,-16 Z"
          fill={`url(#furHead-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path d="M 20,-10 Q 22,-20 19,-28 Q 12,-23 7,-15 Z" fill={`url(#earPink-${uid})`} />
        <path d="M 17,-12 L 13,-15 M 15,-9 L 11,-12" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" />
      </g>
    </g>
  );

  // 带粉色肉垫（猫爪豆）的抬起小爪子
  const renderPinkPaw = (x, y, rot = 0) => (
    <g transform={`translate(${x}, ${y}) rotate(${rot})`}>
      <ellipse cx="0" cy="0" rx="8.8" ry="7.6" fill={`url(#furBody-${uid})`} stroke={strokeColor} strokeWidth="1.35" />
      <ellipse cx="0" cy="1.8" rx="3.8" ry="2.8" fill={padColor} />
      <circle cx="-4.0" cy="-2.2" r="1.45" fill={padColor} />
      <circle cx="0" cy="-3.6" r="1.55" fill={padColor} />
      <circle cx="4.0" cy="-2.2" r="1.45" fill={padColor} />
    </g>
  );

  // 姿态 1：蜷缩打盹（带呼吸起伏）
  const renderSleepPose = () => {
    const breathY = 1 + Math.sin(breathPhase) * 0.036;
    const breathX = 1 - Math.sin(breathPhase) * 0.02;

    return (
      <g transform={`translate(75, 104) scale(${breathX}, ${breathY}) translate(-75, -104)`}>
        <path
          d="M 28,98 C 23,72 45,57 75,57 C 105,57 123,74 118,98 C 115,108 96,110 74,110 C 48,110 31,107 28,98 Z"
          fill={`url(#furBody-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.5"
        />
        <path
          d="M 32,98 C 21,88 22,73 35,68 C 44,65 51,73 46,84 C 42,92 52,102 72,103"
          fill="none"
          stroke={`url(#furTail-${uid})`}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 32,98 C 21,88 22,73 35,68 C 44,65 51,73 46,84 C 42,92 52,102 72,103"
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <g transform="translate(90, 82)">
          {renderFluffyEars(0)}
          <path
            d="M -22,0 C -22,-13 -12,-19 0,-19 C 12,-19 22,-13 22,0 C 24,5 21,9 18,12 C 12,18 -12,18 -18,12 C -21,9 -24,5 -22,0 Z"
            fill={`url(#furHead-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.45"
          />
          {renderEyes(-7.5, 7.5, 1, 0.9)}
          {renderMuzzleAndWhiskers(0, 5.5, 15)}
        </g>
      </g>
    );
  };

  // 姿态 2：四足侧身漫步 / 小跑
  const renderWalkPose = () => {
    const amp = pose === 'trot' ? 21 : 15;
    const legA = Math.sin(stridePhase) * amp;
    const legB = Math.sin(stridePhase + Math.PI) * amp;
    const bodyBob = Math.abs(Math.sin(stridePhase)) * (pose === 'trot' ? -3.0 : -2.0);

    return (
      <g transform={`translate(0, ${bodyBob})`}>
        <path
          d={`M 38,70 C 18,64 12,38 22,22 C ${28 + tailWag * 0.4},12 ${37 + tailWag * 0.5},16 ${35 + tailWag * 0.4},26`}
          fill="none"
          stroke={`url(#furTail-${uid})`}
          strokeWidth="13.5"
          strokeLinecap="round"
        />
        <path
          d={`M 38,70 C 18,64 12,38 22,22 C ${28 + tailWag * 0.4},12 ${37 + tailWag * 0.5},16 ${35 + tailWag * 0.4},26`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        <g transform={`rotate(${legB}, 46, 78)`}>
          <path d="M 40,76 L 39,105 C 39,109 49,109 50,105 L 51,76 Z" fill="#E2E8F0" stroke={strokeColor} strokeWidth="1.3" />
        </g>
        <g transform={`rotate(${legA}, 88, 78)`}>
          <path d="M 83,76 L 82,105 C 82,109 92,109 93,105 L 94,76 Z" fill="#E2E8F0" stroke={strokeColor} strokeWidth="1.3" />
        </g>

        <path
          d="M 34,76 C 32,54 49,45 78,47 C 96,48 105,58 102,76 C 100,86 86,89 67,88 C 48,87 36,85 34,76 Z"
          fill={`url(#furBody-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.5"
        />

        <g transform={`rotate(${legA}, 48, 77)`}>
          <path
            d="M 41,74 C 39,86 39,98 40,105 C 41,110 53,110 54,105 C 54,97 55,84 56,75"
            fill={`url(#furBody-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
        </g>
        <g transform={`rotate(${legB}, 90, 77)`}>
          <path
            d="M 84,74 C 83,86 84,98 85,105 C 86,110 97,110 98,105 C 98,96 98,84 97,75"
            fill={`url(#furBody-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
        </g>

        <g transform={`translate(100, 44) rotate(${headTilt}) translate(0, ${headBobY})`}>
          {renderFluffyEars(0)}
          <path
            d="M -22,0 C -22,-14 -12,-20 1,-20 C 14,-20 23,-13 23,0 C 26,4 23,8 20,11 C 14,19 -12,19 -19,12 C -23,8 -25,4 -22,0 Z"
            fill={`url(#furHead-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.5"
          />
          {renderEyes(0.5, 14, 0, 0.96)}
          {renderMuzzleAndWhiskers(8.5, 6.2, 14)}
        </g>
      </g>
    );
  };

  // 姿态 3：伸懒腰（翘屁股前伸前爪）
  const renderStretchPose = () => (
    <g>
      <path
        d={`M 36,62 C 26,42 28,22 38,14 C ${43 + tailWag * 0.3},11 ${48 + tailWag * 0.3},16 ${44 + tailWag * 0.3},24`}
        fill="none"
        stroke={`url(#furTail-${uid})`}
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d={`M 36,62 C 26,42 28,22 38,14 C ${43 + tailWag * 0.3},11 ${48 + tailWag * 0.3},16 ${44 + tailWag * 0.3},24`}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M 32,74 C 30,52 48,46 62,62 C 74,75 88,84 104,88 L 104,104 C 86,105 70,96 56,88 L 52,106 C 44,109 36,108 35,104 Z"
        fill={`url(#furBody-${uid})`}
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M 94,95 L 124,101 C 129,102 129,109 123,109 L 92,106 Z"
        fill={`url(#furBody-${uid})`}
        stroke={strokeColor}
        strokeWidth="1.45"
      />
      <g transform="translate(96, 76) rotate(8)">
        {renderFluffyEars(3)}
        <path
          d="M -21,0 C -21,-13 -11,-19 0,-19 C 12,-19 21,-13 21,0 C 23,5 20,9 17,12 C 11,18 -11,18 -17,12 C -20,9 -23,5 -21,0 Z"
          fill={`url(#furHead-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.45"
        />
        {renderEyes(-7, 7.5, 0.5, 0.92)}
        {renderMuzzleAndWhiskers(0.5, 6, 15)}
      </g>
    </g>
  );

  // 姿态 4：扑球前压低身子扭屁股蓄力
  const renderCrouchPose = () => {
    const wiggleY = Math.sin(actionPhase * 22) * 2.8;
    const wiggleX = Math.cos(actionPhase * 22) * 2.2;
    return (
      <g>
        <path
          d={`M ${34 + wiggleX},${74 + wiggleY} C 16,64 14,44 26,34 C ${34 + tailWag * 0.6},28 ${42 + tailWag * 0.6},34 ${38 + tailWag * 0.5},42`}
          fill="none"
          stroke={`url(#furTail-${uid})`}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        <path
          d={`M ${34 + wiggleX},${74 + wiggleY} C 16,64 14,44 26,34 C ${34 + tailWag * 0.6},28 ${42 + tailWag * 0.6},34 ${38 + tailWag * 0.5},42`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={`M ${32 + wiggleX},${82 + wiggleY} C 34,62 54,60 76,68 C 94,74 106,82 104,98 C 102,107 40,108 32,98 Z`}
          fill={`url(#furBody-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.5"
        />
        <ellipse cx="98" cy="103" rx="10" ry="5.5" fill={`url(#furBody-${uid})`} stroke={strokeColor} strokeWidth="1.4" />
        <g transform="translate(102, 70) rotate(-6)">
          {renderFluffyEars(6)}
          <path
            d="M -21,0 C -21,-13 -11,-19 0,-19 C 12,-19 21,-13 21,0 C 23,5 20,9 17,12 C 11,18 -11,18 -17,12 C -20,9 -23,5 -21,0 Z"
            fill={`url(#furHead-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.45"
          />
          {renderEyes(0, 13, 0, 1.02)}
          {renderMuzzleAndWhiskers(7, 6.2, 14)}
        </g>
      </g>
    );
  };

  // 姿态 5：正面乖巧坐姿 / 随节奏律动 / 招手露粉爪 / 洗脸 / 拍球
  const renderSeatedPose = () => {
    const earTwitch = pose === 'groove' ? beatBounce * 6 : pose === 'hop' ? 8 : 0;
    const waveOffset = pose === 'pawWave' ? Math.sin(actionPhase * 6.5) * 7 : 0;
    const groomX = pose === 'groom' ? Math.cos(actionPhase * 6.5) * 5.5 : 0;
    const groomY = pose === 'groom' ? Math.sin(actionPhase * 6.5) * 4.5 : 0;
    const batSwing = pose === 'bat' ? Math.sin(actionPhase * 14) * 12 : 0;

    return (
      <g>
        <path
          d={`M 98,98 C 118,97 127,82 124,62 C ${122 + tailWag * 0.45},48 ${131 + tailWag * 0.55},44 ${134 + tailWag * 0.5},54`}
          fill="none"
          stroke={`url(#furTail-${uid})`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d={`M 98,98 C 118,97 127,82 124,62 C ${122 + tailWag * 0.45},48 ${131 + tailWag * 0.55},44 ${134 + tailWag * 0.5},54`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        <path
          d="M 48,58 C 43,74 36,90 40,101 C 44,110 102,110 106,101 C 110,90 103,74 98,58 C 94,49 52,49 48,58 Z"
          fill={`url(#furBody-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.5"
        />

        <path
          d="M 65,64 Q 73,72 81,64 M 68,70 Q 73,76 78,70"
          fill="none"
          stroke="rgba(148, 163, 184, 0.38)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        <path
          d="M 55,76 C 54,88 53,99 55,105 C 56,110 68,110 69,105 C 70,98 69,87 68,77"
          fill={`url(#furBody-${uid})`}
          stroke={strokeColor}
          strokeWidth="1.45"
        />

        {pose === 'pawWave' ? (
          <g>
            <path
              d={`M 84,74 Q 100,72 ${108 + waveOffset * 0.4},${58 + waveOffset * 0.35}`}
              fill="none"
              stroke={`url(#furBody-${uid})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={`M 84,74 Q 100,72 ${108 + waveOffset * 0.4},${58 + waveOffset * 0.35}`}
              fill="none"
              stroke={strokeColor}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {renderPinkPaw(109 + waveOffset * 0.45, 57 + waveOffset * 0.35, -18 + waveOffset * 1.4)}
          </g>
        ) : pose === 'groom' ? (
          <g>
            <path
              d={`M 82,76 Q 94,66 ${89 + groomX},${54 + groomY}`}
              fill="none"
              stroke={`url(#furBody-${uid})`}
              strokeWidth="11.5"
              strokeLinecap="round"
            />
            {renderPinkPaw(89 + groomX, 53 + groomY, -28)}
          </g>
        ) : pose === 'bat' ? (
          <g>
            <path
              d={`M 84,74 Q 102,74 ${114 + batSwing * 0.4},${66 - Math.abs(batSwing) * 0.5}`}
              fill="none"
              stroke={`url(#furBody-${uid})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {renderPinkPaw(115 + batSwing * 0.45, 65 - Math.abs(batSwing) * 0.5, 16)}
          </g>
        ) : (
          <path
            d="M 78,77 C 77,87 76,98 77,105 C 78,110 90,110 91,105 C 93,99 92,88 91,76"
            fill={`url(#furBody-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.45"
          />
        )}

        <g transform={`translate(73, 41) rotate(${headTilt}) translate(0, ${headBobY})`}>
          {renderFluffyEars(earTwitch)}

          <path
            d="M -25,-1 C -25,-15 -14,-21 0,-21 C 14,-21 25,-15 25,-1 C 29,3 26,8 22,11 C 16,19 -16,19 -22,11 C -26,8 -29,3 -25,-1 Z"
            fill={`url(#furHead-${uid})`}
            stroke={strokeColor}
            strokeWidth="1.5"
          />

          <ellipse cx="-14.5" cy="7.5" rx="3.8" ry="2.1" fill="#F4A9B8" opacity="0.32" />
          <ellipse cx="14.5" cy="7.5" rx="3.8" ry="2.1" fill="#F4A9B8" opacity="0.32" />

          {renderEyes(-9.0, 9.0, -0.5, 1.05)}
          {renderMuzzleAndWhiskers(0, 6.2, 19)}
        </g>
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 150 120"
      style={{
        width: '100%',
        height: '100%',
        overflow: 'visible',
        pointerEvents: isReflection ? 'none' : undefined,
      }}
    >
      {renderDefs()}
      <g mask={isReflection ? `url(#reflMask-${uid})` : undefined}>
        {pose === 'sleep'
          ? renderSleepPose()
          : pose === 'walk' || pose === 'trot'
          ? renderWalkPose()
          : pose === 'stretch'
          ? renderStretchPose()
          : pose === 'crouch'
          ? renderCrouchPose()
          : renderSeatedPose()}
      </g>
    </svg>
  );
};

/**
 * 独立可插拔的 <ChamberCat /> 主组件
 *
 * @param {Object} props
 * @param {boolean} [props.isPlaying=true] - 音乐播放状态（播放时活跃律动，暂停后自动蜷缩打盹）
 * @param {number} [props.bpm=112] - 曲目 BPM，用于节奏律动同步
 * @param {number} [props.speedMultiplier=1] - 动画速度倍率（默认 1）
 * @param {number} [props.minX=9] - 左边界百分比（默认 9%）
 * @param {number} [props.maxX=61] - 右边界百分比（默认 61%，止于右下喇叭边缘前）
 * @param {number} [props.zIndex=22] - 层级（需高于背板、低于中空环形喇叭与玻璃反光层）
 */
export function ChamberCat({
  isPlaying = true,
  bpm = 112,
  speedMultiplier = 1,
  minX = DEFAULT_MIN_X,
  maxX = DEFAULT_MAX_X,
  zIndex = 22,
}) {
  const containerRef = useRef(null);
  const mouseRef = useRef({ x: 0.35, y: 0.5, active: false });

  const clampCorridorX = useCallback(
    (val) => Math.max(minX, Math.min(maxX, val)),
    [minX, maxX]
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
    blinkTimer: 3.2,
    isBlinking: false,
    idleCalmTime: 0,
    noteCooldown: 0,
    sleepZCooldown: 0,
    hopY: 0,
    hopVel: 0,
    crouchDone: false,
  });

  const orbsRef = useRef([]);
  const particlesRef = useRef([]);
  const isPlayingRef = useRef(isPlaying);
  const bpmRef = useRef(bpm);
  const speedRef = useRef(speedMultiplier);

  const [renderFrame, setRenderFrame] = useState({
    cat: catRef.current,
    orbs: [],
    particles: [],
    beatBounce: 0,
  });

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    bpmRef.current = bpm || 112;
  }, [bpm]);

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
        vy: type === 'sparkle' ? -20 - Math.random() * 32 : -18 - Math.random() * 10,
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
            : '✦',
      });
    },
    [clampCorridorX]
  );

  const spawnOrbAt = useCallback(
    (xPercent) => {
      const clampedX = clampCorridorX(xPercent);
      const hues = ['#38BDF8', '#F4A9B8', '#F6C445', '#A78BFA'];
      const newOrb = {
        id: `orb-${Date.now()}-${Math.random()}`,
        x: clampedX,
        y: -52,
        vy: 0,
        hits: 0,
        hue: hues[Math.floor(Math.random() * hues.length)],
        pulse: 0,
      };
      orbsRef.current = [newOrb];
      catRef.current.crouchDone = false;
    },
    [clampCorridorX]
  );

  // 60fps 自主行为与互动物理主循环
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const step = (now) => {
      try {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const playing = isPlayingRef.current;
        const spd = Math.max(0.45, Math.min(2.0, speedRef.current));
        const beatFreq = (bpmRef.current / 60) * Math.PI * 2;
        const beatBounce = playing ? Math.pow(Math.max(0, Math.sin((now / 1000) * beatFreq)), 3) : 0;

        // 1. 更新掉落的声光球物理反弹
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

        // 2. 更新飘浮粒子（音符 / zZz / 击球星光）
        particlesRef.current = particlesRef.current
          .map((p) => ({
            ...p,
            x: clampCorridorX(p.x + p.vx * dt * 0.12),
            y: p.y + p.vy * dt,
            vy: p.type === 'sparkle' ? p.vy + 68 * dt : p.vy,
            life: p.life - dt / p.maxLife,
          }))
          .filter((p) => p.life > 0);

        // 3. 更新纯白猫咪状态机
        const c = { ...catRef.current };
        c.tailPhase += dt * (c.state === 'groove' || c.state === 'crouch' ? 4.8 : 2.3) * spd;
        c.breathPhase += dt * (c.state === 'sleep' ? 1.8 : 2.5);
        c.actionPhase += dt * spd;
        c.stateTimer -= dt;
        c.noteCooldown = Math.max(0, c.noteCooldown - dt);
        c.sleepZCooldown = Math.max(0, c.sleepZCooldown - dt);

        // 开心起跳的重力物理
        if (c.hopY > 0 || c.hopVel > 0) {
          c.hopY += c.hopVel * dt;
          c.hopVel -= 360 * dt;
          if (c.hopY <= 0) {
            c.hopY = 0;
            c.hopVel = 0;
            if (c.state === 'hop') {
              c.state = playing ? 'groove' : 'sit';
              c.stateTimer = 2.6;
            }
          }
        }

        // 自然眨眼
        c.blinkTimer -= dt;
        if (c.blinkTimer <= 0) {
          c.isBlinking = !c.isBlinking;
          c.blinkTimer = c.isBlinking ? 0.14 : 3.0 + Math.random() * 2.2;
        }

        // 追光球互动流程：压低蓄力(crouch) -> 小跑(trot) -> 拍球(bat) -> 爆星光
        const activeOrb = orbsRef.current[0];
        if (activeOrb && c.state !== 'sleep' && c.state !== 'stretch') {
          const distToOrb = activeOrb.x - c.x;
          const stopDist = 5.5;

          if (!c.crouchDone && c.state !== 'crouch' && c.state !== 'trot' && c.state !== 'bat') {
            c.dir = distToOrb >= 0 ? 1 : -1;
            c.state = 'crouch';
            c.stateTimer = 0.65;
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
            c.stridePhase += dt * 13 * spd;
          } else {
            c.state = 'bat';
            c.dir = distToOrb >= 0 ? 1 : -1;
            if (c.stateTimer <= 0) {
              c.hopVel = 95;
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
            c.stateTimer = 1.5;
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
              } else if (nextRoll < 0.5) {
                c.state = 'groom';
                c.stateTimer = 2.6;
                c.actionPhase = 0;
              } else {
                c.state = playing ? 'groove' : 'sit';
                c.stateTimer = 3.0 + Math.random() * 3.0;
              }
            } else {
              c.dir = dx >= 0 ? 1 : -1;
              c.x = clampCorridorX(c.x + Math.sign(dx) * 10.5 * spd * dt);
              c.stridePhase += dt * 7.6 * spd;
            }
          } else if (c.state !== 'hop') {
            c.state = playing ? 'groove' : 'sit';

            if (playing && c.noteCooldown <= 0 && beatBounce > 0.65 && Math.random() < 0.25) {
              emitParticle(c.x + (Math.random() - 0.5) * 4, -56, 'note', '#38BDF8');
              c.noteCooldown = 2.5 + Math.random() * 2.2;
            }

            if (!playing) {
              c.idleCalmTime += dt;
              if (c.idleCalmTime > 6.5) {
                c.state = 'sleep';
                c.stateTimer = 9;
              }
            } else {
              c.idleCalmTime = 0;
            }

            if (c.stateTimer <= 0 && c.state !== 'sleep') {
              const roll = Math.random();
              if (!playing && roll < 0.4) {
                c.state = 'sleep';
                c.stateTimer = 10;
              } else if (roll < 0.52) {
                c.state = 'walk';
                const span = maxX - minX;
                const spots = [0.06, 0.25, 0.48, 0.72, 0.94].map((r) => minX + span * r);
                const pick = spots[Math.floor(Math.random() * spots.length)];
                c.targetX = clampCorridorX(pick + (Math.random() - 0.5) * 6);
                c.stateTimer = 8;
              } else if (roll < 0.72) {
                c.state = 'pawWave';
                c.stateTimer = 2.1;
                c.actionPhase = 0;
              } else if (roll < 0.86) {
                c.state = 'groom';
                c.stateTimer = 2.7;
                c.actionPhase = 0;
              } else {
                c.state = 'stretch';
                c.stateTimer = 1.6;
              }
            }
          }
        }

        // 终极硬性边界锁定，确保永不超出方框活动走廊
        c.x = clampCorridorX(c.x);
        catRef.current = c;

        setRenderFrame({
          cat: c,
          orbs: [...orbsRef.current],
          particles: [...particlesRef.current],
          beatBounce,
        });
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
      c.stateTimer = 1.5;
      c.idleCalmTime = 0;
      emitParticle(c.x, -44, 'sparkle', '#F6C445');
    } else if (Math.random() > 0.45) {
      c.state = 'pawWave';
      c.stateTimer = 2.0;
      c.actionPhase = 0;
      emitParticle(c.x, -58, 'note', '#38BDF8');
    } else {
      c.state = 'hop';
      c.hopVel = 135;
      emitParticle(c.x, -58, 'sparkle', '#F4A9B8');
    }
  };

  const cat = renderFrame.cat;
  const catNormX = cat.x / 100;
  const rawDx = mouseRef.current.active ? (mouseRef.current.x - catNormX) * 6.5 : 0;
  const rawDy = mouseRef.current.active ? (mouseRef.current.y - 0.55) * 4.5 : 0;
  const flipX =
    (cat.state === 'walk' || cat.state === 'trot' || cat.state === 'crouch' || cat.state === 'stretch') &&
    cat.dir < 0;
  const eyeLook = { x: flipX ? -rawDx : rawDx, y: rawDy };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseRef.current.active = false;
      }}
      onClick={handleLedgeClick}
      title="点击底部玻璃台面掉落光球逗猫 · 点击小白猫互动"
      style={{
        position: 'absolute',
        left: '4.2%',
        right: '4.2%',
        bottom: '7.2%',
        height: '42%',
        zIndex,
        cursor: 'pointer',
        userSelect: 'none',
        overflow: 'visible',
      }}
    >
      {/* 掉落的发光逗猫球（仅出现在安全走廊内） */}
      {renderFrame.orbs.map((orb) => (
        <div
          key={orb.id}
          style={{
            position: 'absolute',
            bottom: '5%',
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

      {/* 飘浮音符 / 睡觉 zZz / 击球星光粒子 */}
      {renderFrame.particles.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            bottom: '10%',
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

      {/* 单只纯白毛绒小猫主体 + 底部玻璃倒影 + 地面投影 */}
      <div
        onClick={handleCatClick}
        style={{
          position: 'absolute',
          bottom: '2%',
          left: `${cat.x}%`,
          width: 'clamp(76px, 13.5%, 116px)',
          aspectRatio: '150 / 120',
          cursor: 'pointer',
          transform: `translate(-50%, ${-cat.hopY}px)`,
          willChange: 'left, transform',
        }}
      >
        {/* 底部玻璃内壁垂直镜像倒影 */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '88%',
            height: '68%',
            pointerEvents: 'none',
            overflow: 'hidden',
            transform: `scaleX(${flipX ? -1 : 1}) scaleY(-0.52)`,
            transformOrigin: 'top center',
            filter: 'blur(0.8px)',
            opacity: 0.42,
          }}
        >
          <VectorWhiteCat
            pose={cat.state}
            stridePhase={cat.stridePhase}
            tailPhase={cat.tailPhase}
            breathPhase={cat.breathPhase}
            beatBounce={renderFrame.beatBounce}
            actionPhase={cat.actionPhase}
            blink={cat.isBlinking}
            eyeLook={eyeLook}
            isReflection={true}
            uid="vitrobox-white-refl"
          />
        </div>

        {/* 柔和接地投影 */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: '2%',
            width: cat.state === 'sleep' || cat.state === 'stretch' ? '74%' : '56%',
            height: '9px',
            borderRadius: '9999px',
            pointerEvents: 'none',
            background: 'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.36) 0%, rgba(15, 23, 42, 0) 74%)',
            transform: `translateX(-50%) scale(${Math.max(0.62, 1 - cat.hopY * 0.022)})`,
          }}
        />

        {/* 小白猫本体 */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transform: `scaleX(${flipX ? -1 : 1})`,
            filter: 'drop-shadow(0 3px 6px rgba(15, 23, 42, 0.16))',
          }}
        >
          <VectorWhiteCat
            pose={cat.state}
            stridePhase={cat.stridePhase}
            tailPhase={cat.tailPhase}
            breathPhase={cat.breathPhase}
            beatBounce={renderFrame.beatBounce}
            actionPhase={cat.actionPhase}
            blink={cat.isBlinking}
            eyeLook={eyeLook}
            isReflection={false}
            uid="vitrobox-white-main"
          />
        </div>
      </div>
    </div>
  );
}

export default ChamberCat;
