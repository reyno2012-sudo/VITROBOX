/**
 * [INPUT]: depends on three and AudioAnalysis from ../../types
 * [OUTPUT]: exports DriverKinematics, StereoDriverFrame, StereoDriverPhysics, createStereoDriverPhysics
 * [POS]: 2nd-order under-damped spring-mass-damper bidirectional piston physics model for the dual coaxial transparent woofers (Left/Right stereo separation, kick transient thrust + elastic inward recoil, sub-bass acoustic micro-flutter, and manual thump impulse)
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import * as THREE from 'three';
import type { AudioAnalysis } from '../../types';

export interface DriverKinematics {
  /** Signed physical Z displacement in world units (positive = outward thrust, negative = inward recoil). */
  displacement: number;
  /** Signed instantaneous cone velocity (drives optical glass shimmer & rubber surround flex). */
  velocity: number;
  /** Normalized signed excursion (-1 .. +1) for shader meniscus shift. */
  normalizedExcursion: number;
  /** Radial volume-preserving elastomer surround scale (X/Y). */
  surroundScaleXY: number;
  /** Axial elastomer surround bulge scale (Z). */
  surroundScaleZ: number;
  /** Subtle micro-tremor tilt around X/Y (radians) for organic studio highlight shimmer. */
  wobbleX: number;
  wobbleY: number;
  /** Concentric glass acoustic wave shimmer strength (0..1). */
  rippleStrength: number;
  /** Crisp transient energy (0..1) for copper coil gleam & independent L/R cavity light pulse. */
  transientGlow: number;
}

export interface StereoDriverFrame {
  left: DriverKinematics;
  right: DriverKinematics;
  /** Peak combined driver punch (0..1) for shared subtle copper coil glint. */
  combinedTransient: number;
}

export interface StereoDriverPhysics {
  injectManualPulse: (strength?: number) => void;
  step: (
    dt: number,
    nowSec: number,
    analysis: AudioAnalysis,
    strokeMultiplier: number,
    isPlaying: boolean,
  ) => StereoDriverFrame;
}

interface PistonState {
  disp: number;
  vel: number;
  prevDrive: number;
  rippleEnv: number;
  transientEnv: number;
  readonly omega: number;
  readonly zeta: number;
  readonly phaseSeed: number;
}

const MAX_EXCURSION_UNITS = 0.165; // 16.5mm physical optical travel at 100% STROKE (scales cleanly with STROKE slider)

function createPiston(omega: number, zeta: number, phaseSeed: number): PistonState {
  return {
    disp: 0,
    vel: 0,
    prevDrive: 0,
    rippleEnv: 0,
    transientEnv: 0,
    omega,
    zeta,
    phaseSeed,
  };
}

function stepSinglePiston(
  p: PistonState,
  dt: number,
  nowSec: number,
  channelBass: number,
  subBass: number,
  transient: number,
  pressure: number,
  flutter: number,
  mid: number,
  treble: number,
  manualKick: number,
  strokeScale: number,
  active: boolean,
): DriverKinematics {
  // Effective driving amplitude: zero when paused & no manual thump so cone rests completely still
  const driveEnergy = active ? channelBass : 0;
  const effSub = active ? subBass : 0;
  const effTransient = Math.min(1.35, (active ? transient : 0) + manualKick);
  const effPressure = active ? pressure : 0;
  const effFlutter = active ? flutter : 0;

  // Detect positive edge of kick/beat drive to fire crisp impulsive velocity punch
  const driveDelta = Math.max(0, driveEnergy - p.prevDrive);
  p.prevDrive = driveEnergy;
  const kickImpulse = (driveDelta * 2.4 + Math.max(0, effTransient - 0.18) * 0.85) * strokeScale;

  // Continuous bidirectional acoustic force:
  // 1) Forward kick/bass thrust (non-linear curve keeps quiet verses calm & makes beats pop)
  // 2) Authentic push-pull sub-bass wave polarity (pulls cone slightly inward -Z on negative phase!)
  // 3) Organic high-frequency acoustic flutter riding on strong basslines
  const flutterOsc =
    Math.sin(nowSec * (34 + p.phaseSeed * 5.5) + p.phaseSeed) * 0.58 +
    Math.sin(nowSec * (57 - p.phaseSeed * 4.2) + p.phaseSeed * 2.1) * 0.42;
  const flutterForce = flutterOsc * effFlutter * (0.18 + effSub * 0.42);
  const wavePushPull = effPressure * (0.38 + effSub * 0.62);
  const bassThrust = Math.pow(driveEnergy, 1.35) * 0.72 + effTransient * 0.88;

  const targetForce = active || manualKick > 0.005
    ? (bassThrust + wavePushPull * 0.75 + flutterForce) * strokeScale
    : 0;

  // Sub-stepped 2nd-order under-damped spring-mass-damper integration (stable at any framerate!)
  const subSteps = Math.max(1, Math.min(6, Math.ceil(dt * 120)));
  const h = dt / subSteps;
  const k = p.omega * p.omega;
  const c = 2 * p.zeta * p.omega;

  // Inject transient velocity kick across first substep so rapid drum hits produce real recoil overshoot
  if (kickImpulse > 0.001) {
    p.vel += kickImpulse * 4.8 * Math.min(0.032, dt);
  }

  for (let s = 0; s < subSteps; s++) {
    // Nonlinear elastomer spider stiffness softly limits extreme travel like real speaker suspension!
    const softStop = 1 + Math.pow(p.disp / 1.15, 2) * 1.45;
    const accel = targetForce * (k * 0.62) - k * softStop * p.disp - c * p.vel;
    p.vel += accel * h;
    p.disp += p.vel * h;
  }

  p.disp = THREE.MathUtils.clamp(p.disp, -1.15, 1.45);
  p.vel = THREE.MathUtils.clamp(p.vel, -26, 26);

  // Fast-attack / graceful-decay optical ripple & transient envelopes for the concave glass shader
  const targetRipple = active
    ? Math.min(1, mid * 0.55 + treble * 0.58 + effTransient * 0.62 + Math.abs(p.vel) * 0.055)
    : manualKick * 0.85;
  p.rippleEnv += (targetRipple - p.rippleEnv) * Math.min(1, dt * (targetRipple > p.rippleEnv ? 22 : 6.5));

  const targetGlow = Math.min(1, effTransient * 0.95 + Math.max(0, p.disp) * 0.35);
  p.transientEnv += (targetGlow - p.transientEnv) * Math.min(1, dt * (targetGlow > p.transientEnv ? 28 : 8.5));

  // Map dimensionless physical displacement to world units (allows authentic negative inward recoil!)
  const scaledMax = MAX_EXCURSION_UNITS * Math.min(1.55, Math.max(0, strokeScale));
  const displacement = THREE.MathUtils.clamp(p.disp * MAX_EXCURSION_UNITS, -scaledMax * 0.62, scaledMax * 1.25);
  const normalizedExcursion = THREE.MathUtils.clamp(displacement / Math.max(0.04, MAX_EXCURSION_UNITS), -1, 1);

  // Volume-preserving elastomer rubber half-roll deformation
  const absN = Math.abs(normalizedExcursion);
  const surroundScaleXY = 1 + normalizedExcursion * 0.036 + absN * 0.008;
  const surroundScaleZ = 1 + absN * 0.24 + Math.max(0, normalizedExcursion) * 0.14;

  // Whisper-subtle voice-coil shimmer tilt so studio specular reflections dance on the matte rubber surround
  const wobbleAmp = (effFlutter * 0.0045 + Math.min(1, Math.abs(p.vel) * 0.06) * 0.0065) * Math.min(1.3, strokeScale);
  const wobbleX = Math.sin(nowSec * 31 + p.phaseSeed) * wobbleAmp;
  const wobbleY = Math.cos(nowSec * 27 + p.phaseSeed * 1.7) * wobbleAmp;

  return {
    displacement,
    velocity: p.vel,
    normalizedExcursion,
    surroundScaleXY,
    surroundScaleZ,
    wobbleX,
    wobbleY,
    rippleStrength: p.rippleEnv * Math.min(1.25, Math.max(0.2, strokeScale)),
    transientGlow: p.transientEnv,
  };
}

export function createStereoDriverPhysics(): StereoDriverPhysics {
  // Slightly offset resonant tuning between Left (58 rad/s) & Right (54 rad/s) mirrors real analog driver tolerances
  const leftPiston = createPiston(58, 0.26, 0.4);
  const rightPiston = createPiston(54.5, 0.25, 2.3);
  let manualEnv = 0;

  return {
    injectManualPulse(strength = 1.0) {
      const s = THREE.MathUtils.clamp(strength, 0.2, 1.5);
      manualEnv = Math.max(manualEnv, s);
      // Direct visceral kick impulse into both pistons with subtle stereo phase offset
      leftPiston.vel += 14.5 * s;
      rightPiston.vel += 13.8 * s;
    },

    step(dt, nowSec, analysis, strokeMultiplier, isPlaying) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      manualEnv *= Math.exp(-safeDt * 7.2);
      if (manualEnv < 0.002) manualEnv = 0;

      const strokeScale = Math.max(0, strokeMultiplier);
      const subBass = analysis.subBass ?? analysis.bass;
      const transient = analysis.transient ?? Math.max(0, analysis.bass - 0.35);
      const leftBass = analysis.leftBass ?? analysis.bass;
      const rightBass = analysis.rightBass ?? analysis.bass;
      const leftPressure = analysis.leftPressure ?? 0;
      const rightPressure = analysis.rightPressure ?? 0;
      const flutter = analysis.flutter ?? analysis.energy;

      const left = stepSinglePiston(
        leftPiston,
        safeDt,
        nowSec,
        leftBass,
        subBass,
        transient,
        leftPressure,
        flutter,
        analysis.mid,
        analysis.treble,
        manualEnv,
        strokeScale,
        isPlaying,
      );

      const right = stepSinglePiston(
        rightPiston,
        safeDt,
        nowSec,
        rightBass,
        subBass,
        transient,
        rightPressure,
        flutter,
        analysis.mid,
        analysis.treble,
        manualEnv * 0.96,
        strokeScale,
        isPlaying,
      );

      return {
        left,
        right,
        combinedTransient: Math.max(left.transientGlow, right.transientGlow),
      };
    },
  };
}
