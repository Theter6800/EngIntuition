/**
 * Pure TypeScript pipe flow, Reynolds regime, Colebrook–White Moody friction,
 * and Darcy–Weisbach head-loss solver.
 * Zero React or DOM dependencies.
 */

import { G0 } from '../core/constants';
import { FLUID_MEDIA, type FluidMediumId } from './boundaryLayer';

export type PipeRegime = 'laminar' | 'transitional' | 'turbulent';

export interface PipeFlowInput {
  diameterMm: number;
  velocityMs: number;
  lengthM: number;
  relativeRoughness: number; // epsilon / D
  fluidId: FluidMediumId;
}

export interface MoodyCurvePoint {
  reynolds: number;
  fSmooth: number;
  fRough: number;
}

export interface PipeFlowResult {
  reynolds: number;
  regime: PipeRegime;
  frictionFactor: number;
  headLossM: number;
  pressureDropKpa: number;
  flowRateLs: number;
  pumpingPowerW: number;
  centerlineMaxVelocityMs: number;
  moodyCurve: MoodyCurvePoint[];
  velocityProfile: Array<{ rNorm: number; uOverVavg: number }>;
}

/**
 * Computes Colebrook–White Darcy friction factor for turbulent flow via Haaland initial
 * guess + fixed-point refinement.
 */
export function colebrookFrictionFactor(re: number, relRough: number): number {
  const reClamped = Math.max(2500, re);
  const epsD = Math.max(0, relRough);
  const haalandInvSqrt = -1.8 * Math.log10(Math.pow(epsD / 3.7, 1.11) + 6.9 / reClamped);
  let f = 1 / (haalandInvSqrt * haalandInvSqrt);

  for (let i = 0; i < 4; i += 1) {
    const invSqrt = -2.0 * Math.log10(epsD / 3.7 + 2.51 / (reClamped * Math.sqrt(f)));
    f = 1 / (invSqrt * invSqrt);
  }
  return f;
}

export function darcyFrictionFactor(re: number, relRough: number): number {
  if (re <= 2300) {
    return 64 / Math.max(1, re);
  }
  return colebrookFrictionFactor(re, relRough);
}

export function solvePipeFlow(input: PipeFlowInput): PipeFlowResult {
  const fluid = FLUID_MEDIA[input.fluidId];
  const dM = Math.max(0.005, input.diameterMm / 1000);
  const v = Math.max(0.01, input.velocityMs);
  const L = Math.max(0.5, input.lengthM);

  const reynolds = (v * dM) / fluid.kinematicViscosityM2S;
  const regime: PipeRegime =
    reynolds < 2300 ? 'laminar' : reynolds <= 4000 ? 'transitional' : 'turbulent';

  const frictionFactor = darcyFrictionFactor(reynolds, input.relativeRoughness);
  const headLossM = frictionFactor * (L / dM) * ((v * v) / (2 * G0));
  const pressureDropPa = frictionFactor * (L / dM) * (0.5 * fluid.densityKgM3 * v * v);
  const area = 0.25 * Math.PI * dM * dM;
  const flowRateM3S = area * v;
  const pumpingPowerW = pressureDropPa * flowRateM3S;

  // Laminar parabolic: u_max/V = 2.0; Turbulent 1/7th power: u_max/V = 1 / (49/60) ≈ 1.224
  const centerlineMaxVelocityMs = regime === 'laminar' ? 2.0 * v : 1.2245 * v;

  const moodyCurve: MoodyCurvePoint[] = [];
  for (let i = 0; i <= 100; i += 1) {
    const re = Math.pow(10, 2.7 + (i / 100) * 4.3); // 500 to 1e7
    moodyCurve.push({
      reynolds: re,
      fSmooth: darcyFrictionFactor(re, 0),
      fRough: darcyFrictionFactor(re, input.relativeRoughness),
    });
  }

  const velocityProfile = Array.from({ length: 41 }, (_, idx) => {
    const rNorm = -1 + (idx / 40) * 2; // -1 to +1
    const absR = Math.min(1, Math.abs(rNorm));
    const uOverVavg =
      regime === 'laminar' ? 2 * (1 - absR * absR) : (60 / 49) * Math.pow(1 - absR, 1 / 7);
    return { rNorm, uOverVavg };
  });

  return {
    reynolds,
    regime,
    frictionFactor,
    headLossM,
    pressureDropKpa: pressureDropPa / 1000,
    flowRateLs: flowRateM3S * 1000,
    pumpingPowerW,
    centerlineMaxVelocityMs,
    moodyCurve,
    velocityProfile,
  };
}
