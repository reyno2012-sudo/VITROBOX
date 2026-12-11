/**
 * [INPUT]: depends on HTML5 2D Canvas API
 * [OUTPUT]: exports CatPose, CatRenderState, renderRealisticWhiteCat
 * [POS]: procedural high-DPI painterly pure-white feline renderer with articulated limbs, 8-segment fluid plume tail, volumetric soft fur lighting, and realistic glass-marble almond eyes
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

export type CatPose =
  | 'walk'
  | 'trot'
  | 'sit'
  | 'groove'
  | 'pawWave'
  | 'groom'
  | 'stretch'
  | 'hop'
  | 'crouch'
  | 'bat'
  | 'sleep';

export interface CatRenderState {
  pose: CatPose;
  stridePhase: number;
  tailPhase: number;
  breathPhase: number;
  beatBounce: number;
  actionPhase: number;
  eyelidOpen: number; // 0 = closed, 0.35 = contented squint, 1 = wide open
  pupilDilation: number; // 0.35 = calm slit-oval, 0.92 = excited wide pupil
  earTwitchL: number; // degrees
  earTwitchR: number; // degrees
  eyeLookX: number; // -1..1
  eyeLookY: number; // -1..1
  headTurnX: number; // -1..1 subtle head follow
  hopY: number;
  hopStretch: number; // squash & stretch factor
  purring: boolean;
  flipX: boolean;
}

// Logical drawing coordinate space (high-resolution 220 x 190 canvas scaled by DPR)
const LOGICAL_W = 220;
const LOGICAL_H = 190;
const FLOOR_Y = 148;

/** Soft radial pure-white fur gradient with studio overhead highlight and pearl shadow. */
function makeWhiteFurGrad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  farSide = false,
) {
  const g = ctx.createRadialGradient(x - r * 0.22, y - r * 0.34, r * 0.08, x, y + r * 0.14, r * 1.18);
  if (farSide) {
    g.addColorStop(0.0, '#F1F5FA');
    g.addColorStop(0.55, '#DDE5F0');
    g.addColorStop(0.88, '#C8D3E2');
    g.addColorStop(1.0, '#B5C3D6');
  } else {
    g.addColorStop(0.0, '#FFFFFF');
    g.addColorStop(0.56, '#FAFBFD');
    g.addColorStop(0.84, '#E8EEF5');
    g.addColorStop(1.0, '#D1DCE9');
  }
  return g;
}

/** Paints fine downy pure-white fur tufts along an elliptical/organic contour for plush softness. */
function paintFurTufts(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<{ x: number; y: number; ang: number; len: number; shade?: 'light' | 'mid' }>,
) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const pt of points) {
    const dx = Math.cos(pt.ang) * pt.len;
    const dy = Math.sin(pt.ang) * pt.len;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + dx, pt.y + dy);
    ctx.strokeStyle = pt.shade === 'mid' ? 'rgba(218, 228, 240, 0.78)' : 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a multi-segment traveling-wave fluffy white plume tail (8 articulated segments).
 * Tip naturally lags behind the base, with downy fur feathering along the curve.
 */
function paintFluidPlumeTail(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  baseAngle: number,
  segLen: number,
  waveAmp: number,
  phase: number,
  curlBias: number,
  baseWidth = 13.5,
) {
  const segs = 8;
  const pts: Array<{ x: number; y: number; nx: number; ny: number; w: number }> = [];
  let cx = baseX;
  let cy = baseY;
  let ang = baseAngle;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const widthCurve = baseWidth * (0.78 + 0.42 * Math.sin(t * Math.PI * 0.85)) * (1 - t * 0.42);
    pts.push({ x: cx, y: cy, nx: -Math.sin(ang), ny: Math.cos(ang), w: widthCurve });
    if (i < segs) {
      const wave = Math.sin(phase - i * 0.52) * waveAmp * (0.35 + t * 0.85);
      ang += curlBias * (0.14 + t * 0.22) + wave;
      cx += Math.cos(ang) * segLen;
      cy += Math.sin(ang) * segLen;
    }
  }

  // Construct smooth left & right feathered plume contour
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x + pts[0].nx * pts[0].w * 0.5, pts[0].y + pts[0].ny * pts[0].w * 0.5);
  for (let i = 1; i <= segs; i++) {
    const p = pts[i];
    ctx.lineTo(p.x + p.nx * p.w * 0.5, p.y + p.ny * p.w * 0.5);
  }
  const tip = pts[segs];
  const prev = pts[segs - 1];
  const tipAng = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  ctx.arc(tip.x, tip.y, tip.w * 0.48, tipAng + Math.PI / 2, tipAng - Math.PI / 2, true);
  for (let i = segs - 1; i >= 0; i--) {
    const p = pts[i];
    ctx.lineTo(p.x - p.nx * p.w * 0.5, p.y - p.ny * p.w * 0.5);
  }
  ctx.closePath();

  const tailGrad = ctx.createLinearGradient(baseX, baseY, tip.x, tip.y);
  tailGrad.addColorStop(0.0, '#DCE5F0');
  tailGrad.addColorStop(0.35, '#F6F9FC');
  tailGrad.addColorStop(0.82, '#FFFFFF');
  tailGrad.addColorStop(1.0, '#F1F5FA');
  ctx.fillStyle = tailGrad;
  ctx.shadowColor = 'rgba(30, 44, 62, 0.16)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fill();

  // Delicate pearl rim only on underside
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(155, 172, 192, 0.34)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Silky backlit white highlight ribbon along upper plume ridge
  ctx.beginPath();
  for (let i = 1; i <= segs; i++) {
    const p = pts[i];
    const hx = p.x - p.nx * p.w * 0.18;
    const hy = p.y - p.ny * p.w * 0.18;
    if (i === 1) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Fluffy plume feather wisps along mid-to-tip
  for (let i = 2; i < segs; i++) {
    const p = pts[i];
    const pNext = pts[i + 1];
    const dir = Math.atan2(pNext.y - p.y, pNext.x - p.x);
    ctx.beginPath();
    ctx.moveTo(p.x + p.nx * p.w * 0.42, p.y + p.ny * p.w * 0.42);
    ctx.lineTo(
      p.x + p.nx * p.w * 0.66 + Math.cos(dir) * 3.5,
      p.y + p.ny * p.w * 0.66 + Math.sin(dir) * 3.5,
    );
    ctx.moveTo(p.x - p.nx * p.w * 0.42, p.y - p.ny * p.w * 0.42);
    ctx.lineTo(
      p.x - p.nx * p.w * 0.65 + Math.cos(dir) * 3.5,
      p.y - p.ny * p.w * 0.65 + Math.sin(dir) * 3.5,
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

/** Paints an articulated 2-segment feline leg (upper thigh/arm -> knee/hock -> lower shin -> optional sculpted paw). */
function paintArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  pawX: number,
  pawY: number,
  upperW: number,
  lowerW: number,
  farSide: boolean,
  drawFoot = true,
) {
  ctx.save();
  // Upper leg segment
  const drawLimbSeg = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) => {
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0 * 0.5, y0 + ny * w0 * 0.5);
    ctx.lineTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
    ctx.arc(x1, y1, w1 * 0.5, ang + Math.PI / 2, ang - Math.PI / 2, true);
    ctx.lineTo(x0 - nx * w0 * 0.5, y0 - ny * w0 * 0.5);
    ctx.arc(x0, y0, w0 * 0.5, ang - Math.PI / 2, ang + Math.PI / 2, true);
    ctx.closePath();
    ctx.fillStyle = makeWhiteFurGrad(ctx, (x0 + x1) * 0.5, (y0 + y1) * 0.5, Math.max(w0, 14), farSide);
    ctx.fill();
    ctx.strokeStyle = farSide ? 'rgba(130, 148, 170, 0.28)' : 'rgba(155, 172, 192, 0.30)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  };

  drawLimbSeg(hipX, hipY, kneeX, kneeY, upperW, lowerW * 1.05);
  drawLimbSeg(kneeX, kneeY, pawX, pawY - (drawFoot ? 2 : 0), lowerW, lowerW * 0.88);

  if (drawFoot) {
    // Soft sculpted furred cat paw with delicate toe separation
    ctx.beginPath();
    ctx.ellipse(pawX + 2.8, pawY - 1.5, lowerW * 0.74, lowerW * 0.44, 0, 0, Math.PI * 2);
    ctx.fillStyle = makeWhiteFurGrad(ctx, pawX + 2, pawY - 2, lowerW, farSide);
    ctx.fill();
    ctx.strokeStyle = 'rgba(145, 162, 184, 0.36)';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Delicate feline toe cleft lines
    ctx.beginPath();
    ctx.moveTo(pawX + 4.4, pawY - 3.0);
    ctx.lineTo(pawX + 5.6, pawY + 1.2);
    ctx.moveTo(pawX + 1.2, pawY - 2.6);
    ctx.lineTo(pawX + 1.8, pawY + 1.5);
    ctx.strokeStyle = 'rgba(138, 154, 174, 0.42)';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.restore();
}

/** Paints a raised soft furred paw revealing realistic rose-pink toe beans (metacarpal + 4 toe pads). */
function paintRaisedPinkPaw(ctx: CanvasRenderingContext2D, x: number, y: number, rotRad: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotRad);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.ellipse(0, 0, 10.5, 9.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = makeWhiteFurGrad(ctx, 0, 0, 11, false);
  ctx.shadowColor = 'rgba(30, 44, 62, 0.16)';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(155, 172, 192, 0.36)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Sculpted clover-shaped main metacarpal pad
  const padGrad = ctx.createRadialGradient(-0.8, 1.0, 0.6, 0, 2.2, 5.2);
  padGrad.addColorStop(0, '#F7B7C5');
  padGrad.addColorStop(0.65, '#E995A8');
  padGrad.addColorStop(1, '#D67B91');
  ctx.fillStyle = padGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2.3, 4.1, 3.0, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four tiny soft rose-pink toe beans
  const beans = [
    [-4.8, -1.6, 1.55],
    [-1.7, -3.9, 1.7],
    [1.8, -3.9, 1.7],
    [4.8, -1.6, 1.55],
  ] as const;
  for (const [bx, by, br] of beans) {
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * 1.18, bx * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Paints realistic pointed pure-white feline ears with warm rose-pink translucent inner skin
 * and delicate feathery pale-white inner ear furnishings (ear hairs).
 */
function paintFelineEars(
  ctx: CanvasRenderingContext2D,
  twitchL: number,
  twitchR: number,
  sideBias = 0, // 0 = front view, 1 = 3/4 profile view
) {
  const drawEar = (side: -1 | 1, twitchDeg: number) => {
    const isFar = sideBias > 0.4 && side === -1;
    ctx.save();
    ctx.translate(side * (16 - sideBias * 3), -15);
    ctx.rotate((side * twitchDeg * Math.PI) / 180);

    // Outer white fur ear pinna with natural curved base & tapered lynx-like tip
    ctx.beginPath();
    ctx.moveTo(side * -9, 7);
    ctx.bezierCurveTo(side * -5, -8, side * 4, -22, side * 12, -25);
    ctx.bezierCurveTo(side * 16, -15, side * 15, 2, side * 11, 13);
    ctx.closePath();

    ctx.fillStyle = makeWhiteFurGrad(ctx, side * 4, -6, 22, isFar);
    ctx.shadowColor = 'rgba(28, 42, 60, 0.14)';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(150, 168, 190, 0.34)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Translucent warm rose-peach subsurface inner ear hollow
    ctx.beginPath();
    ctx.moveTo(side * -4.2, 5.5);
    ctx.bezierCurveTo(side * -1, -6, side * 5, -16, side * 9.8, -19);
    ctx.bezierCurveTo(side * 12.2, -10.5, side * 11.4, 1, side * 8.2, 9.2);
    ctx.closePath();

    const pinkGrad = ctx.createLinearGradient(0, -18, 0, 10);
    pinkGrad.addColorStop(0.0, '#F1A6B6');
    pinkGrad.addColorStop(0.5, '#F6C2CE');
    pinkGrad.addColorStop(1.0, '#FCE4EA');
    ctx.fillStyle = pinkGrad;
    ctx.globalAlpha = isFar ? 0.68 : 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Fine feathery cream-white inner ear tufts (classic Turkish Angora / Ragdoll detail!)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(side * -2.8, 3.5);
    ctx.quadraticCurveTo(side * 2.2, 0.2, side * 5.2, -3.5);
    ctx.moveTo(side * -1.8, 6.2);
    ctx.quadraticCurveTo(side * 3.0, 3.6, side * 6.4, 0.8);
    ctx.moveTo(side * -0.5, -1.2);
    ctx.quadraticCurveTo(side * 3.2, -4.8, side * 5.8, -8.2);
    ctx.stroke();

    // Tiny delicate white fur tip tuft at apex of ear
    ctx.beginPath();
    ctx.moveTo(side * 11.8, -24.5);
    ctx.lineTo(side * 13.4, -27.2);
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
  };

  drawEar(-1, twitchL);
  drawEar(1, twitchR);
}

/**
 * Paints lifelike sapphire-aqua glass-marble almond feline eyes with:
 * - Natural slanted almond eye opening & soft lash rim
 * - Layered translucent iris with radial fiber striations & subtle golden inner halo
 * - Dynamic vertical-almond feline pupil responding to excitement/stalking
 * - Crisp studio window catchlight + lower iris aqueous caustic glow
 * - Smooth continuous eyelid aperture (open -> contented squint -> closed)
 */
function paintRealisticFelineEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  rx: number,
  cy: number,
  scale: number,
  state: CatRenderState,
) {
  const { pose, eyelidOpen, pupilDilation, eyeLookX, eyeLookY } = state;

  const drawSingleEye = (cx: number, side: -1 | 1) => {
    const w = 8.4 * scale;
    const h = 6.9 * scale;
    const slant = side * -0.14; // Authentic upward feline outer corner slant

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(slant);

    // Closed sleeping or contented squinting curve
    if (pose === 'sleep' || eyelidOpen < 0.08) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, 0.4);
      ctx.quadraticCurveTo(0, 4.4 * scale, w * 0.88, -0.4);
      ctx.strokeStyle = '#5B6A7E';
      ctx.lineWidth = 1.75 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
      // Subtle tiny lash wing at outer corner
      ctx.beginPath();
      ctx.moveTo(side * w * 0.72, 0.2);
      ctx.lineTo(side * w * 0.98, -1.2);
      ctx.lineWidth = 1.15 * scale;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (pose === 'groom') {
      // Happy upward-curved contented squint while grooming
      ctx.beginPath();
      ctx.moveTo(-w * 0.82, 1.4);
      ctx.quadraticCurveTo(0, -4.0 * scale, w * 0.82, 1.2);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.85 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Almond eye clip shape dynamically narrowed by eyelidOpen (smooth natural blinks!)
    const openH = h * Math.max(0.12, eyelidOpen);
    const traceAlmond = () => {
      ctx.beginPath();
      ctx.moveTo(-w, 0.3);
      ctx.bezierCurveTo(-w * 0.52, -openH * 1.18, w * 0.52, -openH * 1.18, w, -0.35);
      ctx.bezierCurveTo(w * 0.52, openH * 1.05, -w * 0.52, openH * 1.05, -w, 0.3);
      ctx.closePath();
    };

    ctx.save();
    traceAlmond();
    ctx.clip();

    // 1. Luminous cyan-blue feline iris matching the character model sheet (CYAN BLUE + PRUSSIAN BLUE)
    const lookX = eyeLookX * 2.1 * scale;
    const lookY = eyeLookY * 1.5 * scale;
    const irisR = Math.max(w, h) * 0.96;
    const irisGrad = ctx.createRadialGradient(lookX, lookY + irisR * 0.28, irisR * 0.14, lookX, lookY, irisR);
    irisGrad.addColorStop(0.0, '#B8F0FF');
    irisGrad.addColorStop(0.38, '#5CC9E8');
    irisGrad.addColorStop(0.76, '#2B8EB8');
    irisGrad.addColorStop(1.0, '#1E4360');
    ctx.fillStyle = irisGrad;
    ctx.fillRect(-w * 1.2, -h * 1.2, w * 2.4, h * 2.4);

    // 2. Subtle warm golden-champagne inner iris ring around the pupil
    ctx.beginPath();
    ctx.arc(lookX, lookY, irisR * 0.44, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(246, 211, 126, 0.45)';
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();

    // 3. Delicate radial iris fiber striations
    ctx.strokeStyle = 'rgba(225, 248, 255, 0.24)';
    ctx.lineWidth = 0.65 * scale;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(lookX + Math.cos(a) * irisR * 0.28, lookY + Math.sin(a) * irisR * 0.28);
      ctx.lineTo(lookX + Math.cos(a) * irisR * 0.85, lookY + Math.sin(a) * irisR * 0.85);
      ctx.stroke();
    }

    // 4. Lower aqueous caustic light bounce inside clear feline cornea
    const caustic = ctx.createRadialGradient(lookX + 1.1 * scale, lookY + h * 0.52, 0.4, lookX, lookY + h * 0.48, w * 0.72);
    caustic.addColorStop(0, 'rgba(210, 248, 255, 0.78)');
    caustic.addColorStop(0.65, 'rgba(135, 224, 255, 0.25)');
    caustic.addColorStop(1, 'rgba(135, 224, 255, 0)');
    ctx.fillStyle = caustic;
    ctx.fillRect(-w, -h, w * 2, h * 2);

    // 5. Realistic vertical-almond feline pupil (dilates wider when stalking/excited!)
    const pupilRx = w * (0.22 + pupilDilation * 0.33);
    const pupilRy = h * (0.64 + pupilDilation * 0.18);
    ctx.beginPath();
    ctx.ellipse(lookX, lookY, pupilRx, pupilRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0A101B';
    ctx.fill();

    // 6. Soft upper eyelid cast shadow across top 30% of eye (adds instant 3D depth!)
    const lidShadow = ctx.createLinearGradient(0, -openH, 0, -openH * 0.15);
    lidShadow.addColorStop(0, 'rgba(12, 22, 38, 0.56)');
    lidShadow.addColorStop(1, 'rgba(12, 22, 38, 0)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(-w * 1.1, -openH * 1.2, w * 2.2, openH * 1.1);

    // 7. Crisp wet corneal studio softbox catchlight + secondary pinpoint glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.ellipse(lookX - 2.4 * scale, lookY - 2.2 * scale, 2.05 * scale, 1.55 * scale, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(lookX + 2.3 * scale, lookY + 1.8 * scale, 0.82 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end eye clip

    // 8. Fine dark feline eyeliner contour (thicker along upper outer arch, whisper-thin beneath)
    ctx.beginPath();
    ctx.moveTo(-w * 1.02, 0.4);
    ctx.bezierCurveTo(-w * 0.52, -openH * 1.22, w * 0.54, -openH * 1.24, w * 1.08, -0.65);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.65 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-w * 0.85, 0.5);
    ctx.bezierCurveTo(-w * 0.42, openH * 1.08, w * 0.45, openH * 1.05, w * 0.96, -0.2);
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.52)';
    ctx.lineWidth = 0.85 * scale;
    ctx.stroke();

    // Subtle soft pink inner tear duct speck
    ctx.beginPath();
    ctx.arc(-side * w * 0.88, 0.35, 1.0 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(229, 146, 164, 0.65)';
    ctx.fill();

    ctx.restore();
  };

  drawSingleEye(lx, -1);
  drawSingleEye(rx, 1);
}

/**
 * Paints realistic feline muzzle pads, tiny sculpted wet rose-pink nose, subtle mouth,
 * optional tiny pink tongue flick during grooming, and fine curved tapering whiskers + brow vibrissae.
 */
function paintFelineMuzzleAndWhiskers(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pose: CatPose,
  actionPhase: number,
  whiskerSpread = 22,
) {
  ctx.save();

  // Soft 3D puffy white whisker pads (muzzle cushions)
  const padGradL = ctx.createRadialGradient(cx - 4.2 * scale, cy + 2.8 * scale, 0.5, cx - 4.0 * scale, cy + 3.4 * scale, 6.8 * scale);
  padGradL.addColorStop(0, '#FFFFFF');
  padGradL.addColorStop(0.75, '#F3F7FB');
  padGradL.addColorStop(1, 'rgba(205, 217, 232, 0.45)');
  ctx.fillStyle = padGradL;
  ctx.beginPath();
  ctx.ellipse(cx - 4.0 * scale, cy + 3.6 * scale, 5.6 * scale, 4.1 * scale, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + 4.0 * scale, cy + 3.6 * scale, 5.6 * scale, 4.1 * scale, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Tiny soft pink tongue rhythmically peeking out during grooming
  if (pose === 'groom' && Math.sin(actionPhase * 6.5) > 0.2) {
    const tongueOut = Math.sin(actionPhase * 6.5) * 4.2 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5.2 * scale + tongueOut * 0.35, 2.5 * scale, 2.2 * scale + tongueOut * 0.35, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F28DA4';
    ctx.fill();
  }

  // Sculpted feline rose-pink leather nose with nostril cleft & tiny wet specular highlight
  const nw = 3.6 * scale;
  const nh = 2.6 * scale;
  const noseGrad = ctx.createLinearGradient(cx, cy - nh, cx, cy + nh);
  noseGrad.addColorStop(0, '#F1A0B2');
  noseGrad.addColorStop(0.65, '#DE7B92');
  noseGrad.addColorStop(1, '#C5647B');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(cx - nw, cy - nh * 0.35);
  ctx.quadraticCurveTo(cx, cy - nh * 0.9, cx + nw, cy - nh * 0.35);
  ctx.quadraticCurveTo(cx + nw * 0.72, cy + nh * 0.75, cx, cy + nh);
  ctx.quadraticCurveTo(cx - nw * 0.72, cy + nh * 0.75, cx - nw, cy - nh * 0.35);
  ctx.closePath();
  ctx.fill();

  // Wet nose specular highlight dot
  ctx.fillStyle = 'rgba(255, 240, 245, 0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - nw * 0.22, cy - nh * 0.25, nw * 0.26, nh * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Philtrum & delicate feline mouth line (subtle, natural, NOT exaggerated cartoon :3)
  ctx.strokeStyle = 'rgba(82, 97, 118, 0.74)';
  ctx.lineWidth = 1.15 * scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + nh);
  ctx.lineTo(cx, cy + nh + 2.4 * scale);
  ctx.moveTo(cx - 5.2 * scale, cy + nh + 3.6 * scale);
  ctx.quadraticCurveTo(cx - 2.4 * scale, cy + nh + 5.2 * scale, cx, cy + nh + 2.3 * scale);
  ctx.quadraticCurveTo(cx + 2.4 * scale, cy + nh + 5.2 * scale, cx + 5.2 * scale, cy + nh + 3.6 * scale);
  ctx.stroke();

  // Delicate curved multi-length whiskers (gracefully tapering!)
  const drawWhiskers = (side: -1 | 1) => {
    const base = cx + side * (5.2 * scale);
    const curves = [
      { dy0: 1.5, cx1: 0.55, cy1: -2.4, ex: 1.0, ey: -4.2, a: 0.56 },
      { dy0: 3.1, cx1: 0.58, cy1: 0.6, ex: 1.08, ey: 1.4, a: 0.62 },
      { dy0: 4.5, cx1: 0.52, cy1: 3.8, ex: 0.96, ey: 6.8, a: 0.50 },
      { dy0: 5.5, cx1: 0.45, cy1: 5.8, ex: 0.78, ey: 9.8, a: 0.36 },
    ];
    for (const w of curves) {
      const len = whiskerSpread * scale;
      ctx.beginPath();
      ctx.moveTo(base, cy + w.dy0 * scale);
      ctx.quadraticCurveTo(
        base + side * len * w.cx1,
        cy + w.cy1 * scale,
        base + side * len * w.ex,
        cy + w.ey * scale,
      );
      ctx.strokeStyle = `rgba(116, 134, 156, ${w.a})`;
      ctx.lineWidth = 0.72 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    // Delicate fine brow vibrissae (eyebrow whiskers!)
    ctx.beginPath();
    ctx.moveTo(cx + side * 7.5 * scale, cy - 12.2 * scale);
    ctx.quadraticCurveTo(cx + side * 14 * scale, cy - 17.5 * scale, cx + side * 19 * scale, cy - 19.2 * scale);
    ctx.moveTo(cx + side * 9.0 * scale, cy - 11.4 * scale);
    ctx.quadraticCurveTo(cx + side * 15 * scale, cy - 15.2 * scale, cx + side * 19.5 * scale, cy - 15.8 * scale);
    ctx.strokeStyle = 'rgba(130, 148, 170, 0.36)';
    ctx.lineWidth = 0.6 * scale;
    ctx.stroke();
  };

  drawWhiskers(-1);
  drawWhiskers(1);
  ctx.restore();
}

/** Paints the realistic sculpted fluffy pure-white cat head (front or 3/4 view). */
function paintFelineHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tiltDeg: number,
  scale: number,
  sideBias: number,
  state: CatRenderState,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  // 1. Pointed translucent-pink pure-white feline ears
  paintFelineEars(ctx, state.earTwitchL, state.earTwitchR, sideBias);

  // 2. Sculpted organic feline cranium with plush cheek ruffs & softly tapered chin
  ctx.beginPath();
  ctx.moveTo(0, -22.5); // Crown
  ctx.bezierCurveTo(15, -22.5, 24.5, -14.5, 25.5, -2); // Right temple
  ctx.bezierCurveTo(29.5, 3.5, 28.0, 10.5, 22.5, 14.5); // Plush right cheek ruff
  ctx.bezierCurveTo(15.5, 20.5, 7.5, 22.2, 0, 22.2); // Tapered chin
  ctx.bezierCurveTo(-7.5, 22.2, -15.5, 20.5, -22.5, 14.5); // Plush left cheek ruff
  ctx.bezierCurveTo(-28.0, 10.5, -29.5, 3.5, -25.5, -2); // Left temple
  ctx.bezierCurveTo(-24.5, -14.5, -15, -22.5, 0, -22.5);
  ctx.closePath();

  ctx.fillStyle = makeWhiteFurGrad(ctx, 0, 0, 28, false);
  ctx.shadowColor = 'rgba(26, 40, 58, 0.18)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2.5;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Whisper-soft pearl underside shading under chin (no heavy dark cartoon stroke!)
  ctx.strokeStyle = 'rgba(155, 172, 192, 0.30)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Soft sunlit snow-white crown & bridge-of-nose highlight
  const bridgeGrad = ctx.createRadialGradient(-2, -10, 2, 0, -4, 18);
  bridgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  bridgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = bridgeGrad;
  ctx.beginPath();
  ctx.ellipse(0, -7, 15, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plush fluffy white cheek-ruff hair tufts (breaks vector smoothness into genuine fur!)
  paintFurTufts(ctx, [
    { x: -24.5, y: 2.5, ang: 2.85, len: 4.5, shade: 'light' },
    { x: -25.8, y: 6.2, ang: 2.75, len: 5.2, shade: 'light' },
    { x: -23.5, y: 10.2, ang: 2.55, len: 4.8, shade: 'mid' },
    { x: 24.5, y: 2.5, ang: 0.28, len: 4.5, shade: 'light' },
    { x: 25.8, y: 6.2, ang: 0.38, len: 5.2, shade: 'light' },
    { x: 23.5, y: 10.2, ang: 0.58, len: 4.8, shade: 'mid' },
    { x: -4.0, y: -21.5, ang: -1.72, len: 3.2, shade: 'light' },
    { x: 0.5, y: -21.8, ang: -1.52, len: 3.6, shade: 'light' },
    { x: 4.5, y: -21.2, ang: -1.36, len: 3.1, shade: 'light' },
  ]);

  // 3. Facial features shifted subtly by sideBias + cursor headTurnX
  const faceShift = sideBias * 7.2 + state.headTurnX * 2.2;
  const eyeLx = -10.2 + faceShift * (1 - sideBias * 0.22);
  const eyeRx = 10.2 + faceShift * (1 - sideBias * 0.05);
  paintRealisticFelineEyes(ctx, eyeLx, eyeRx, -1.2, sideBias > 0.3 ? 0.94 : 1.0, state);
  paintFelineMuzzleAndWhiskers(
    ctx,
    faceShift * 1.12,
    6.4,
    sideBias > 0.3 ? 0.92 : 1.0,
    state.pose,
    state.actionPhase,
    sideBias > 0.3 ? 19 : 23,
  );

  ctx.restore();
}

/** Paints the fluffy white chest ruff/mane overlapping the upper chest for extra plushness. */
function paintChestFluff(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.quadraticCurveTo(-12, 8, -4, 14);
  ctx.quadraticCurveTo(0, 17, 4, 14);
  ctx.quadraticCurveTo(12, 8, 16, -6);
  ctx.closePath();

  const bib = ctx.createRadialGradient(-2, -2, 2, 0, 5, 19);
  bib.addColorStop(0, '#FFFFFF');
  bib.addColorStop(0.75, '#F6F9FC');
  bib.addColorStop(1, 'rgba(218, 228, 240, 0.25)');
  ctx.fillStyle = bib;
  ctx.fill();

  // Delicate layered soft fur-tuft arcs down the chest mane
  ctx.strokeStyle = 'rgba(182, 196, 214, 0.42)';
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, 2);
  ctx.quadraticCurveTo(-3, 7, 1, 3);
  ctx.moveTo(9, 2);
  ctx.quadraticCurveTo(3, 7, -1, 3);
  ctx.moveTo(-6, 8);
  ctx.quadraticCurveTo(0, 13, 6, 8);
  ctx.stroke();
  ctx.restore();
}

/** Draws the complete cat figure for whichever pose is active. */
function drawCatFigure(ctx: CanvasRenderingContext2D, state: CatRenderState) {
  const { pose, stridePhase, tailPhase, breathPhase, beatBounce, actionPhase } = state;

  const breathScaleY = 1 + Math.sin(breathPhase) * (pose === 'sleep' ? 0.032 : 0.018);
  const breathScaleX = 1 - Math.sin(breathPhase) * 0.011;
  const purrJitter = state.purring ? Math.sin(actionPhase * 42) * 0.45 : 0;

  const headBobY =
    pose === 'groove'
      ? beatBounce * 4.2
      : pose === 'walk' || pose === 'trot'
      ? -Math.abs(Math.sin(stridePhase)) * 2.5
      : Math.sin(breathPhase) * 0.85;

  const headTilt =
    pose === 'pawWave'
      ? -10 + Math.sin(actionPhase * 3.8) * 4.5
      : pose === 'groove'
      ? Math.sin(tailPhase * 1.15) * 6.5
      : pose === 'groom'
      ? 11 + Math.sin(actionPhase * 6.5) * 5
      : pose === 'bat'
      ? -8
      : state.purring
      ? Math.sin(breathPhase * 0.9) * 4.5
      : state.headTurnX * 3.5;

  ctx.save();
  ctx.translate(purrJitter, 0);

  // =========================================================================
  // POSE A: CURLED SLEEPING (Plush curled snow-white loaf + wrapped tail)
  // =========================================================================
  if (pose === 'sleep') {
    ctx.save();
    ctx.translate(110, FLOOR_Y);
    ctx.scale(breathScaleX, breathScaleY);
    ctx.translate(-110, -FLOOR_Y);

    // Plush curled feline body
    ctx.beginPath();
    ctx.moveTo(46, FLOOR_Y - 8);
    ctx.bezierCurveTo(38, FLOOR_Y - 46, 68, FLOOR_Y - 68, 112, FLOOR_Y - 66);
    ctx.bezierCurveTo(154, FLOOR_Y - 64, 176, FLOOR_Y - 42, 168, FLOOR_Y - 10);
    ctx.bezierCurveTo(164, FLOOR_Y + 2, 138, FLOOR_Y + 4, 108, FLOOR_Y + 4);
    ctx.bezierCurveTo(72, FLOOR_Y + 4, 50, FLOOR_Y + 1, 46, FLOOR_Y - 8);
    ctx.closePath();
    ctx.fillStyle = makeWhiteFurGrad(ctx, 108, FLOOR_Y - 34, 62, false);
    ctx.shadowColor = 'rgba(26, 40, 58, 0.18)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(155, 172, 192, 0.30)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Soft shoulder contour & breathing fluff
    paintFurTufts(ctx, [
      { x: 64, y: FLOOR_Y - 52, ang: -2.1, len: 5, shade: 'light' },
      { x: 86, y: FLOOR_Y - 62, ang: -1.7, len: 5.2, shade: 'light' },
      { x: 112, y: FLOOR_Y - 64, ang: -1.5, len: 5.0, shade: 'light' },
    ]);

    // Cozy fluffy tail curled snugly along the floor in front of the tucked paws
    paintFluidPlumeTail(ctx, 50, FLOOR_Y - 16, 1.48, 10.6, 0.015, tailPhase * 0.45, -0.34, 15.5);

    // Resting head tucked gently on front paws
    paintFelineHead(ctx, 134, FLOOR_Y - 26, 6, 0.92, 0.1, state);
    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // POSE B: ARTICULATED WALKING / TROTTING (Real 4-beat quadruped gait!)
  // =========================================================================
  if (pose === 'walk' || pose === 'trot') {
    const isTrot = pose === 'trot';
    const swing = isTrot ? 16.5 : 12.5;
    const liftH = isTrot ? 9.5 : 6.2;
    const bodyBob = -Math.abs(Math.sin(stridePhase)) * (isTrot ? 3.8 : 2.3);
    const spinePitch = Math.sin(stridePhase * 2) * (isTrot ? 0.04 : 0.02);

    ctx.save();
    ctx.translate(106, FLOOR_Y - 46 + bodyBob);
    ctx.rotate(spinePitch);
    ctx.translate(-106, -(FLOOR_Y - 46));

    // Expressive proud fluid plume tail carried upright with question-mark curve
    paintFluidPlumeTail(
      ctx,
      64,
      FLOOR_Y - 56,
      -2.38,
      11.0,
      isTrot ? 0.14 : 0.09,
      tailPhase,
      0.24,
      13.5,
    );

    // Diagonal quadruped phase offsets for authentic feline gait
    const legStep = (phaseOff: number, hipX: number, hipY: number, isBack: boolean, far: boolean) => {
      const p = stridePhase + phaseOff;
      const forward = Math.sin(p) * swing;
      const lift = Math.max(0, Math.cos(p)) * liftH;
      const pawX = hipX + forward;
      const pawY = FLOOR_Y - lift;
      // Feline hind hock bends backward, front elbow bends gently backward/forward
      const kneeBias = isBack ? -7.5 + forward * 0.25 : 4.5 + forward * 0.35;
      const kneeX = (hipX + pawX) * 0.5 + kneeBias;
      const kneeY = (hipY + pawY) * 0.5 - lift * 0.28;
      paintArticulatedLeg(ctx, hipX, hipY, kneeX, kneeY, pawX, pawY, isBack ? 15 : 13, 9.5, far);
    };

    // Far-side legs (cooler pearl shadow depth)
    legStep(Math.PI * 1.18, 72, FLOOR_Y - 36, true, true);
    legStep(Math.PI * 0.18, 130, FLOOR_Y - 38, false, true);

    // Lithe, arched feline torso with shoulder & haunch silhouette
    ctx.beginPath();
    ctx.moveTo(58, FLOOR_Y - 46);
    ctx.bezierCurveTo(60, FLOOR_Y - 72, 82, FLOOR_Y - 76, 108, FLOOR_Y - 72); // Haunch -> spine
    ctx.bezierCurveTo(128, FLOOR_Y - 69, 146, FLOOR_Y - 74, 152, FLOOR_Y - 56); // Shoulder ridge -> chest
    ctx.bezierCurveTo(156, FLOOR_Y - 38, 142, FLOOR_Y - 28, 118, FLOOR_Y - 30); // Deep chest -> slim waist
    ctx.bezierCurveTo(92, FLOOR_Y - 32, 62, FLOOR_Y - 28, 58, FLOOR_Y - 46);
    ctx.closePath();

    ctx.fillStyle = makeWhiteFurGrad(ctx, 108, FLOOR_Y - 52, 54, false);
    ctx.shadowColor = 'rgba(26, 40, 58, 0.17)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(155, 172, 192, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Soft belly & haunch fur tufts
    paintFurTufts(ctx, [
      { x: 96, y: FLOOR_Y - 31, ang: 1.75, len: 4.5, shade: 'mid' },
      { x: 112, y: FLOOR_Y - 30, ang: 1.65, len: 4.8, shade: 'mid' },
      { x: 76, y: FLOOR_Y - 70, ang: -1.8, len: 4.2, shade: 'light' },
      { x: 136, y: FLOOR_Y - 68, ang: -1.3, len: 4.0, shade: 'light' },
    ]);

    // Near-side legs
    legStep(0, 76, FLOOR_Y - 35, true, false);
    legStep(Math.PI, 134, FLOOR_Y - 37, false, false);

    // Plush chest bib
    paintChestFluff(ctx, 144, FLOOR_Y - 46, 0.82);

    // 3/4 Profile sculpted head gliding smoothly forward
    paintFelineHead(ctx, 152, FLOOR_Y - 76 + headBobY, headTilt, 0.96, 0.62, state);
    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // POSE C: GRACEFUL CAT STRETCH (High rump, arched dip spine, outstretched paws)
  // =========================================================================
  if (pose === 'stretch') {
    const stretchCurve = Math.sin(Math.min(1, actionPhase * 0.9) * Math.PI) * 5;

    paintFluidPlumeTail(ctx, 64, FLOOR_Y - 72, -2.05, 8.6, 0.075, tailPhase, 0.16, 12.8);

    // Far hind leg & far stretched front leg
    paintArticulatedLeg(ctx, 68, FLOOR_Y - 56, 62, FLOOR_Y - 28, 66, FLOOR_Y, 15, 9.5, true);
    paintArticulatedLeg(ctx, 130, FLOOR_Y - 24, 154, FLOOR_Y - 12, 178 + stretchCurve, FLOOR_Y, 12, 8.8, true);

    // Deeply dipped, graceful stretched feline spine
    ctx.beginPath();
    ctx.moveTo(56, FLOOR_Y - 64);
    ctx.bezierCurveTo(60, FLOOR_Y - 88, 86, FLOOR_Y - 84, 102, FLOOR_Y - 54);
    ctx.bezierCurveTo(116, FLOOR_Y - 32, 136, FLOOR_Y - 26, 150, FLOOR_Y - 22);
    ctx.bezierCurveTo(154, FLOOR_Y - 8, 124, FLOOR_Y - 6, 98, FLOOR_Y - 20);
    ctx.bezierCurveTo(82, FLOOR_Y - 30, 62, FLOOR_Y - 42, 56, FLOOR_Y - 64);
    ctx.closePath();
    ctx.fillStyle = makeWhiteFurGrad(ctx, 98, FLOOR_Y - 48, 56, false);
    ctx.shadowColor = 'rgba(26, 40, 58, 0.17)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Near hind leg & near outstretched front paw
    paintArticulatedLeg(ctx, 73, FLOOR_Y - 54, 68, FLOOR_Y - 26, 74, FLOOR_Y, 15.5, 10, false);
    paintArticulatedLeg(ctx, 134, FLOOR_Y - 22, 160, FLOOR_Y - 9, 185 + stretchCurve, FLOOR_Y, 12.5, 9.2, false);

    // Head lowered comfortably between stretched shoulders
    paintFelineHead(ctx, 146, FLOOR_Y - 42, 10, 0.94, 0.45, state);
    ctx.restore();
    return;
  }

  // =========================================================================
  // POSE D: STALKING POUNCE CROUCH (Low haunch wiggle, fast flicking tail tip, wide pupils!)
  // =========================================================================
  if (pose === 'crouch') {
    const wiggleY = Math.sin(actionPhase * 22) * 3.2;
    const wiggleX = Math.cos(actionPhase * 22) * 2.4;

    // Low tense twitching hunter tail
    paintFluidPlumeTail(ctx, 56 + wiggleX, FLOOR_Y - 36 + wiggleY, -2.75, 10.5, 0.24, tailPhase * 1.4, 0.08, 13);

    // Tucked coiled spring body
    ctx.beginPath();
    ctx.moveTo(52 + wiggleX, FLOOR_Y - 28 + wiggleY);
    ctx.bezierCurveTo(56, FLOOR_Y - 62 + wiggleY, 92, FLOOR_Y - 60, 124, FLOOR_Y - 48);
    ctx.bezierCurveTo(148, FLOOR_Y - 40, 158, FLOOR_Y - 24, 154, FLOOR_Y - 8);
    ctx.bezierCurveTo(150, FLOOR_Y + 3, 64, FLOOR_Y + 4, 52 + wiggleX, FLOOR_Y - 10);
    ctx.closePath();
    ctx.fillStyle = makeWhiteFurGrad(ctx, 106, FLOOR_Y - 32, 54, false);
    ctx.shadowColor = 'rgba(26, 40, 58, 0.20)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Coiled front paws planted ready to spring
    paintArticulatedLeg(ctx, 132, FLOOR_Y - 26, 144, FLOOR_Y - 12, 158, FLOOR_Y, 12.5, 9.2, false);

    // Intense alert hunter head with flattened-forward ears & dilated pupils
    paintFelineHead(ctx, 152, FLOOR_Y - 48, -7, 0.98, 0.65, state);
    ctx.restore();
    return;
  }

  // =========================================================================
  // POSE E: SEATED / GROOVE / PAW-WAVE / GROOM / BAT / HOP (Signature upright plush white kitten)
  // =========================================================================
  const bodyScaleX = breathScaleX / state.hopStretch;
  const bodyScaleY = breathScaleY * state.hopStretch;
  const waveOffset = pose === 'pawWave' ? Math.sin(actionPhase * 6.8) * 9.5 : 0;
  const groomX = pose === 'groom' ? Math.cos(actionPhase * 6.5) * 6.5 : 0;
  const groomY = pose === 'groom' ? Math.sin(actionPhase * 6.5) * 5.2 : 0;
  const batSwing = pose === 'bat' ? Math.sin(actionPhase * 15) * 14 : 0;

  ctx.save();
  ctx.translate(108, FLOOR_Y);
  ctx.scale(bodyScaleX, bodyScaleY);
  ctx.translate(-108, -FLOOR_Y);

  // 1. Lush sweeping fluid white plume tail wrapping gently up the right side
  paintFluidPlumeTail(
    ctx,
    134,
    FLOOR_Y - 14,
    -0.25,
    10.8,
    pose === 'groove' || pose === 'pawWave' || pose === 'bat' ? 0.14 : 0.08,
    tailPhase,
    -0.28,
    14.5,
  );

  // 2. Sculpted seated pear-shaped plush white feline torso with soft haunch curves
  ctx.beginPath();
  ctx.moveTo(74, FLOOR_Y - 68);
  ctx.bezierCurveTo(64, FLOOR_Y - 44, 58, FLOOR_Y - 20, 64, FLOOR_Y - 6);
  ctx.bezierCurveTo(70, FLOOR_Y + 4, 146, FLOOR_Y + 4, 152, FLOOR_Y - 6);
  ctx.bezierCurveTo(158, FLOOR_Y - 20, 152, FLOOR_Y - 44, 142, FLOOR_Y - 68);
  ctx.bezierCurveTo(134, FLOOR_Y - 82, 82, FLOOR_Y - 82, 74, FLOOR_Y - 68);
  ctx.closePath();

  ctx.fillStyle = makeWhiteFurGrad(ctx, 108, FLOOR_Y - 40, 56, false);
  ctx.shadowColor = 'rgba(26, 40, 58, 0.18)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(155, 172, 192, 0.28)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Soft haunch tuck curves on left & right sides (gives authentic seated cat hip depth!)
  ctx.beginPath();
  ctx.arc(72, FLOOR_Y - 16, 15, 1.35, 3.35);
  ctx.strokeStyle = 'rgba(155, 172, 192, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(144, FLOOR_Y - 16, 15, -0.22, 1.78);
  ctx.stroke();

  // Fluffy plush hip & shoulder fur tufts
  paintFurTufts(ctx, [
    { x: 63, y: FLOOR_Y - 26, ang: 2.9, len: 4.5, shade: 'light' },
    { x: 61, y: FLOOR_Y - 18, ang: 2.75, len: 4.8, shade: 'mid' },
    { x: 153, y: FLOOR_Y - 26, ang: 0.24, len: 4.5, shade: 'light' },
    { x: 155, y: FLOOR_Y - 18, ang: 0.38, len: 4.8, shade: 'mid' },
  ]);

  // 3. Plush snow-white chest mane / bib
  paintChestFluff(ctx, 108, FLOOR_Y - 60, 1.08);

  // 4. Left planted front leg & soft sculpted paw
  paintArticulatedLeg(ctx, 92, FLOOR_Y - 48, 90, FLOOR_Y - 22, 91, FLOOR_Y, 14, 10.5, false);

  // 5. Right front leg: grounded OR expressive raised pink-bean paw (wave / groom / bat)
  if (pose === 'pawWave') {
    const px = 152 + waveOffset * 0.55;
    const py = FLOOR_Y - 72 + waveOffset * 0.42;
    paintArticulatedLeg(ctx, 122, FLOOR_Y - 46, 138, FLOOR_Y - 54, px - 2, py + 2, 13.5, 10.2, false, false);
    paintRaisedPinkPaw(ctx, px, py, (-22 + waveOffset * 1.8) * (Math.PI / 180), 1.0);
  } else if (pose === 'groom') {
    const px = 128 + groomX;
    const py = FLOOR_Y - 78 + groomY;
    paintArticulatedLeg(ctx, 120, FLOOR_Y - 46, 134, FLOOR_Y - 62, px - 1, py + 2, 13, 9.8, false, false);
    paintRaisedPinkPaw(ctx, px, py, -0.52, 0.94);
  } else if (pose === 'bat') {
    const px = 158 + batSwing * 0.52;
    const py = FLOOR_Y - 58 - Math.abs(batSwing) * 0.55;
    paintArticulatedLeg(ctx, 122, FLOOR_Y - 46, 142, FLOOR_Y - 48, px - 2, py + 2, 13.5, 10.2, false, false);
    paintRaisedPinkPaw(ctx, px, py, 0.32, 1.0);
  } else {
    paintArticulatedLeg(ctx, 124, FLOOR_Y - 48, 126, FLOOR_Y - 22, 124, FLOOR_Y, 14, 10.5, false);
  }

  // 6. Sculpted plush white feline head with expressive eyes, ears & whiskers
  paintFelineHead(ctx, 108, FLOOR_Y - 94 + headBobY, headTilt, 1.04, 0, state);

  ctx.restore();
  ctx.restore();
}

/**
 * Main entry point: renders the realistic pure-white kitten, grounded paw-level contact AO shadow,
 * and soft blurred glass-floor mirror reflection onto the supplied high-DPI 2D canvas.
 */
export function renderRealisticWhiteCat(
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  state: CatRenderState,
) {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const scaleX = cssWidth / LOGICAL_W;
  const scaleY = cssHeight / LOGICAL_H;
  ctx.scale(scaleX, scaleY);

  // 1. Soft Blurred Glass-Floor Mirror Reflection beneath the paws
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, FLOOR_Y - 2, LOGICAL_W, LOGICAL_H - FLOOR_Y + 4);
  ctx.clip();

  ctx.translate(LOGICAL_W * 0.5, FLOOR_Y + 1 + state.hopY * 0.45);
  ctx.scale(state.flipX ? -1 : 1, -0.44);
  ctx.translate(-LOGICAL_W * 0.5, -FLOOR_Y);
  ctx.globalAlpha = Math.max(0.08, 0.30 - state.hopY * 0.004);
  drawCatFigure(ctx, state);
  ctx.restore();

  // Gentle vertical fade over reflection so it melts organically into the glass floor
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(0, FLOOR_Y + 2, 0, LOGICAL_H);
  fade.addColorStop(0.0, 'rgba(0,0,0,0.18)');
  fade.addColorStop(0.55, 'rgba(0,0,0,0.82)');
  fade.addColorStop(1.0, 'rgba(0,0,0,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, FLOOR_Y, LOGICAL_W, LOGICAL_H - FLOOR_Y);
  ctx.restore();

  // 2. Grounded Dual-Layer Contact AO Shadow directly on the glass ledge
  const isWide = state.pose === 'sleep' || state.pose === 'stretch' || state.pose === 'walk' || state.pose === 'trot';
  const hopScale = Math.max(0.58, 1 - state.hopY * 0.015);
  const shadowRx = (isWide ? 62 : 46) * hopScale;
  const shadowRy = 7.2 * hopScale;
  const shadowAlpha = Math.max(0.12, 0.34 - state.hopY * 0.006);

  const shadowGrad = ctx.createRadialGradient(108, FLOOR_Y + 1, 4, 108, FLOOR_Y + 1, shadowRx);
  shadowGrad.addColorStop(0.0, `rgba(18, 28, 42, ${shadowAlpha})`);
  shadowGrad.addColorStop(0.58, `rgba(18, 28, 42, ${shadowAlpha * 0.48})`);
  shadowGrad.addColorStop(1.0, 'rgba(18, 28, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(108, FLOOR_Y + 1, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Main Pure-White Kitten Figure
  ctx.save();
  ctx.translate(LOGICAL_W * 0.5, -state.hopY);
  ctx.scale(state.flipX ? -1 : 1, 1);
  ctx.translate(-LOGICAL_W * 0.5, 0);
  drawCatFigure(ctx, state);
  ctx.restore();

  ctx.restore();
}
