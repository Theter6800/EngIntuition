/**
 * Pure TypeScript quasi-1D isentropic area–Mach and choked mass flow relations.
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR, R_AIR_SPECIFIC } from '../core/constants';
import { brentSolve } from '../core/rootFinding';
import { stagnationPressureRatio, stagnationTemperatureRatio } from './gasDynamics';

export type AreaMachBranch = 'subsonic' | 'supersonic';

export interface ConvergingFlowResult {
  choked: boolean;
  backPressureRatio: number;
  criticalPressureRatio: number;
  exitMach: number;
  exitPressurePa: number;
  exitTempK: number;
  massFlowKgS: number;
  chokedMassFlowKgS: number;
}

/**
 * Critical static-to-stagnation pressure ratio P* / P0 at M = 1.
 */
export function criticalPressureRatio(gamma = GAMMA_AIR): number {
  return Math.pow(2 / (gamma + 1), gamma / (gamma - 1));
}

/**
 * Isentropic Area–Mach relation A / A* as a function of Mach number M > 0.
 */
export function areaMachRatio(M: number, gamma = GAMMA_AIR): number {
  if (M <= 0 || gamma <= 1) {
    throw new Error('areaMachRatio requires M > 0 and gamma > 1');
  }
  const gp1 = gamma + 1;
  const gm1 = gamma - 1;
  const exponent = gp1 / (2 * gm1);
  const term = (2 / gp1) * (1 + 0.5 * gm1 * M * M);
  return (1 / M) * Math.pow(term, exponent);
}

/**
 * Solves A / A*(M) = areaRatio (>= 1) for either the subsonic (M <= 1) or supersonic (M >= 1) branch.
 */
export function solveMachFromAreaRatio(
  areaRatio: number,
  gamma = GAMMA_AIR,
  branch: AreaMachBranch = 'supersonic',
): number {
  if (areaRatio < 1 - 1e-9) {
    throw new Error(`solveMachFromAreaRatio requires A/A* >= 1 (got ${areaRatio})`);
  }
  if (Math.abs(areaRatio - 1) <= 1e-11) return 1;

  const fn = (M: number) => areaMachRatio(M, gamma) - areaRatio;

  if (branch === 'subsonic') {
    let lo = 0.05;
    while (areaMachRatio(lo, gamma) < areaRatio && lo > 1e-6) {
      lo *= 0.25;
    }
    return brentSolve(fn, lo, 1, { tol: 1e-11 }).root;
  }

  let hi = 2;
  while (areaMachRatio(hi, gamma) < areaRatio && hi < 200) {
    hi *= 2;
  }
  return brentSolve(fn, 1, hi, { tol: 1e-11 }).root;
}

/**
 * Maximum (choked) mass flow rate through throat area A* [m^2].
 */
export function chokedMassFlowRate(
  p0Pa: number,
  t0K: number,
  throatAreaM2: number,
  gamma = GAMMA_AIR,
  R = R_AIR_SPECIFIC,
): number {
  const gp1 = gamma + 1;
  const gm1 = gamma - 1;
  const fliegnerFactor = Math.sqrt(gamma / R) * Math.pow(2 / gp1, gp1 / (2 * gm1));
  return ((p0Pa * throatAreaM2) / Math.sqrt(t0K)) * fliegnerFactor;
}

/**
 * Mass flow rate through a converging nozzle discharging to ambient back pressure P_b.
 */
export function solveConvergingNozzleFlow(
  p0Pa: number,
  t0K: number,
  exitAreaM2: number,
  pBackPa: number,
  gamma = GAMMA_AIR,
  R = R_AIR_SPECIFIC,
): ConvergingFlowResult {
  const pCritRatio = criticalPressureRatio(gamma);
  const mDotMax = chokedMassFlowRate(p0Pa, t0K, exitAreaM2, gamma, R);
  const pbRatio = pBackPa / p0Pa;

  if (pbRatio >= 1) {
    return {
      choked: false,
      backPressureRatio: pbRatio,
      criticalPressureRatio: pCritRatio,
      exitMach: 0,
      exitPressurePa: p0Pa,
      exitTempK: t0K,
      massFlowKgS: 0,
      chokedMassFlowKgS: mDotMax,
    };
  }

  if (pbRatio <= pCritRatio) {
    const exitPressurePa = p0Pa * pCritRatio;
    const exitTempK = t0K / stagnationTemperatureRatio(1, gamma);
    return {
      choked: true,
      backPressureRatio: pbRatio,
      criticalPressureRatio: pCritRatio,
      exitMach: 1,
      exitPressurePa,
      exitTempK,
      massFlowKgS: mDotMax,
      chokedMassFlowKgS: mDotMax,
    };
  }

  // Unchoked subsonic exit: Pe = Pb
  const exitPressurePa = pBackPa;
  const gm1 = gamma - 1;
  const exitMach = Math.sqrt((2 / gm1) * (Math.pow(p0Pa / pBackPa, gm1 / gamma) - 1));
  const exitTempK = t0K / stagnationTemperatureRatio(exitMach, gamma);
  const rhoE = exitPressurePa / (R * exitTempK);
  const vE = exitMach * Math.sqrt(gamma * R * exitTempK);
  const massFlowKgS = rhoE * exitAreaM2 * vE;

  return {
    choked: false,
    backPressureRatio: pbRatio,
    criticalPressureRatio: pCritRatio,
    exitMach,
    exitPressurePa,
    exitTempK,
    massFlowKgS,
    chokedMassFlowKgS: mDotMax,
  };
}

export function machFromStaticToStagnationPressure(pOverP0: number, gamma = GAMMA_AIR): number {
  if (pOverP0 >= 1) return 0;
  if (pOverP0 <= 0) return Number.POSITIVE_INFINITY;
  const gm1 = gamma - 1;
  return Math.sqrt((2 / gm1) * (Math.pow(1 / pOverP0, gm1 / gamma) - 1));
}

export function pressureRatioFromMach(M: number, gamma = GAMMA_AIR): number {
  return 1 / stagnationPressureRatio(M, gamma);
}
