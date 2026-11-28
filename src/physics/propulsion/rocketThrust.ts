/**
 * Pure TypeScript rocket propulsion performance model (quasi-1D isentropic nozzle).
 * Zero React or DOM dependencies.
 */

import { G0, GAMMA_AIR, P_STD, R_AIR_SPECIFIC } from '../core/constants';
import { isaPressurePa, stagnationTemperatureRatio } from '../compressible/gasDynamics';
import {
  chokedMassFlowRate,
  pressureRatioFromMach,
  solveMachFromAreaRatio,
} from '../compressible/isentropic';

export interface RocketThrustInput {
  chamberPressurePa: number;
  chamberTempK: number;
  throatAreaM2: number;
  expansionRatio: number; // Ae / At >= 1.02
  ambientPressurePa: number;
  gamma?: number;
  R?: number;
}

export interface RocketThrustResult {
  gamma: number;
  R: number;
  expansionRatio: number;
  exitAreaM2: number;
  exitMach: number;
  exitPressurePa: number;
  exitTempK: number;
  exitVelocityMs: number;
  massFlowKgS: number;
  cStarMs: number;
  momentumThrustN: number;
  pressureThrustN: number;
  totalThrustN: number;
  vacuumThrustN: number;
  thrustCoefficient: number;
  ispSeconds: number;
  vacuumIspSeconds: number;
  effectiveExhaustVelocityMs: number;
  optimalExpansionRatio: number | null;
  expansionRegime: 'overexpanded' | 'matched' | 'underexpanded';
}

/**
 * Extended ambient pressure [Pa] from sea level (0 km) to near-vacuum (100 km).
 */
export function ambientPressureAtAltitudePa(altitudeKm: number): number {
  const h = Math.max(0, altitudeKm);
  if (h <= 47) return isaPressurePa(h);
  if (h >= 100) return 0;
  const p47 = isaPressurePa(47);
  // Approximate upper-stratosphere / mesosphere scale height (~7.0 km)
  return p47 * Math.exp(-(h - 47) / 7.0);
}

export function solveRocketThrust(input: RocketThrustInput): RocketThrustResult {
  const gamma = input.gamma ?? 1.24;
  const R = input.R ?? 360;
  const eps = Math.max(1.02, input.expansionRatio);
  const pc = Math.max(1e4, input.chamberPressurePa);
  const tc = Math.max(300, input.chamberTempK);
  const at = Math.max(1e-5, input.throatAreaM2);
  const pa = Math.max(0, input.ambientPressurePa);

  const exitMach = solveMachFromAreaRatio(eps, gamma, 'supersonic');
  const peOverPc = pressureRatioFromMach(exitMach, gamma);
  const exitPressurePa = pc * peOverPc;
  const exitTempK = tc / stagnationTemperatureRatio(exitMach, gamma);
  const exitVelocityMs = exitMach * Math.sqrt(gamma * R * exitTempK);

  const massFlowKgS = chokedMassFlowRate(pc, tc, at, gamma, R);
  const cStarMs = (pc * at) / massFlowKgS;

  const exitAreaM2 = eps * at;
  const momentumThrustN = massFlowKgS * exitVelocityMs;
  const pressureThrustN = (exitPressurePa - pa) * exitAreaM2;
  const totalThrustN = momentumThrustN + pressureThrustN;
  const vacuumThrustN = momentumThrustN + exitPressurePa * exitAreaM2;

  const thrustCoefficient = totalThrustN / (pc * at);
  const ispSeconds = totalThrustN / (massFlowKgS * G0);
  const vacuumIspSeconds = vacuumThrustN / (massFlowKgS * G0);
  const effectiveExhaustVelocityMs = totalThrustN / massFlowKgS;

  // Compute optimal expansion ratio where Pe = Pa (if 0 < Pa < P*)
  let optimalExpansionRatio: number | null = null;
  if (pa > 10 && pa < pc * Math.pow(2 / (gamma + 1), gamma / (gamma - 1))) {
    const gm1 = gamma - 1;
    const mOpt = Math.sqrt((2 / gm1) * (Math.pow(pc / pa, gm1 / gamma) - 1));
    const gp1 = gamma + 1;
    optimalExpansionRatio =
      (1 / mOpt) * Math.pow((2 / gp1) * (1 + 0.5 * gm1 * mOpt * mOpt), gp1 / (2 * gm1));
  }

  const relDiff = Math.abs(exitPressurePa - pa) / Math.max(1, pc * 0.01);
  const expansionRegime =
    relDiff < 0.05 || (pa === 0 && exitPressurePa < 100)
      ? 'matched'
      : exitPressurePa < pa
        ? 'overexpanded'
        : 'underexpanded';

  return {
    gamma,
    R,
    expansionRatio: eps,
    exitAreaM2,
    exitMach,
    exitPressurePa,
    exitTempK,
    exitVelocityMs,
    massFlowKgS,
    cStarMs,
    momentumThrustN,
    pressureThrustN,
    totalThrustN,
    vacuumThrustN,
    thrustCoefficient,
    ispSeconds,
    vacuumIspSeconds,
    effectiveExhaustVelocityMs,
    optimalExpansionRatio,
    expansionRegime,
  };
}

export const ROCKET_PROPELLANT_DEFAULT = {
  gamma: GAMMA_AIR === 1.4 ? 1.24 : 1.24,
  R: R_AIR_SPECIFIC === 287.052874 ? 365 : 365,
  seaLevelPa: P_STD,
};
