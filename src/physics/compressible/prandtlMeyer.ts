/**
 * Pure TypeScript Prandtl–Meyer supersonic expansion fan solver.
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR } from '../core/constants';
import { brentSolve } from '../core/rootFinding';
import {
  machAngleRad,
  stagnationDensityRatio,
  stagnationPressureRatio,
  stagnationTemperatureRatio,
} from './gasDynamics';

export interface PrandtlMeyerResult {
  valid: boolean;
  reachedVacuumLimit: boolean;
  M1: number;
  M2: number | null;
  nu1Deg: number;
  nu2Deg: number;
  nuMaxDeg: number;
  maxTurnAngleDeg: number;
  turnAngleDeg: number;
  mu1Deg: number;
  mu2Deg: number | null;
  forwardRayDeg: number;
  rearRayDeg: number | null;
  p2OverP1: number | null;
  T2OverT1: number | null;
  rho2OverRho1: number | null;
}

/**
 * Prandtl–Meyer function nu(M) in radians for M >= 1.
 */
export function prandtlMeyerNuRad(M: number, gamma = GAMMA_AIR): number {
  if (M < 1) {
    throw new Error('prandtlMeyerNuRad requires supersonic/sonic M >= 1');
  }
  if (M === 1) return 0;
  const k = Math.sqrt((gamma + 1) / (gamma - 1));
  const mTerm = Math.sqrt(M * M - 1);
  return k * Math.atan(mTerm / k) - Math.atan(mTerm);
}

/**
 * Asymptotic maximum Prandtl–Meyer turning angle nu_max [rad] as M -> infinity.
 */
export function nuMaxRad(gamma = GAMMA_AIR): number {
  return (Math.PI / 2) * (Math.sqrt((gamma + 1) / (gamma - 1)) - 1);
}

/**
 * Inverts nu(M) = nuTargetRad using Brent's method.
 */
export function inversePrandtlMeyer(nuTargetRad: number, gamma = GAMMA_AIR): number {
  if (nuTargetRad <= 0) return 1;
  const maxNu = nuMaxRad(gamma);
  if (nuTargetRad >= maxNu) {
    throw new Error('inversePrandtlMeyer: target angle exceeds asymptotic vacuum limit nu_max');
  }

  let hi = 2;
  while (prandtlMeyerNuRad(hi, gamma) < nuTargetRad && hi < 1e5) {
    hi *= 2;
  }
  return brentSolve((M) => prandtlMeyerNuRad(M, gamma) - nuTargetRad, 1, hi, { tol: 1e-10 }).root;
}

export function solveExpansionFan(
  M1: number,
  turnAngleDeg: number,
  gamma = GAMMA_AIR,
): PrandtlMeyerResult {
  if (M1 < 1) {
    return {
      valid: false,
      reachedVacuumLimit: false,
      M1,
      M2: null,
      nu1Deg: 0,
      nu2Deg: 0,
      nuMaxDeg: (nuMaxRad(gamma) * 180) / Math.PI,
      maxTurnAngleDeg: 0,
      turnAngleDeg,
      mu1Deg: 90,
      mu2Deg: null,
      forwardRayDeg: 90,
      rearRayDeg: null,
      p2OverP1: null,
      T2OverT1: null,
      rho2OverRho1: null,
    };
  }

  const nu1Rad = prandtlMeyerNuRad(M1, gamma);
  const maxNu = nuMaxRad(gamma);
  const turnRad = (Math.max(0, turnAngleDeg) * Math.PI) / 180;
  const nu2Rad = nu1Rad + turnRad;
  const mu1Deg = ((machAngleRad(M1) ?? Math.PI / 2) * 180) / Math.PI;
  const nu1Deg = (nu1Rad * 180) / Math.PI;
  const nuMaxDeg = (maxNu * 180) / Math.PI;
  const maxTurnAngleDeg = nuMaxDeg - nu1Deg;

  if (nu2Rad >= maxNu - 1e-6) {
    return {
      valid: true,
      reachedVacuumLimit: true,
      M1,
      M2: null,
      nu1Deg,
      nu2Deg: nuMaxDeg,
      nuMaxDeg,
      maxTurnAngleDeg,
      turnAngleDeg,
      mu1Deg,
      mu2Deg: 0,
      forwardRayDeg: mu1Deg,
      rearRayDeg: -turnAngleDeg,
      p2OverP1: 0,
      T2OverT1: 0,
      rho2OverRho1: 0,
    };
  }

  const M2 = inversePrandtlMeyer(nu2Rad, gamma);
  const mu2Deg = ((machAngleRad(M2) ?? Math.PI / 2) * 180) / Math.PI;

  const p2OverP1 = stagnationPressureRatio(M1, gamma) / stagnationPressureRatio(M2, gamma);
  const T2OverT1 = stagnationTemperatureRatio(M1, gamma) / stagnationTemperatureRatio(M2, gamma);
  const rho2OverRho1 = stagnationDensityRatio(M1, gamma) / stagnationDensityRatio(M2, gamma);

  return {
    valid: true,
    reachedVacuumLimit: false,
    M1,
    M2,
    nu1Deg,
    nu2Deg: (nu2Rad * 180) / Math.PI,
    nuMaxDeg,
    maxTurnAngleDeg,
    turnAngleDeg,
    mu1Deg,
    mu2Deg,
    forwardRayDeg: mu1Deg,
    rearRayDeg: mu2Deg - turnAngleDeg,
    p2OverP1,
    T2OverT1,
    rho2OverRho1,
  };
}
