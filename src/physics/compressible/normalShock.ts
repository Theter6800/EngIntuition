/**
 * Pure TypeScript Rankine–Hugoniot normal shock relations (calorically perfect gas).
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR, R_AIR_SPECIFIC } from '../core/constants';
import { stagnationPressureRatio, stagnationTemperatureRatio } from './gasDynamics';

export interface NormalShockResult {
  hasShock: boolean;
  M1: number;
  M2: number;
  p2OverP1: number;
  rho2OverRho1: number;
  T2OverT1: number;
  p02OverP01: number;
  T02OverT01: number;
  /** Dimensionless entropy increase (s2 - s1) / R >= 0 */
  deltaSOverR: number;
  /** Rayleigh Pitot ratio P02 / P1 */
  p02OverP1: number;
  p2Pa: number;
  T2K: number;
  p02Pa: number;
}

export function solveNormalShock(
  M1: number,
  gamma = GAMMA_AIR,
  p1Pa = 101325,
  T1K = 288.15,
  R = R_AIR_SPECIFIC,
): NormalShockResult {
  void R; // Retained in signature for consistent unit-aware API
  if (M1 <= 0 || gamma <= 1) {
    throw new Error('solveNormalShock requires M1 > 0 and gamma > 1');
  }

  const p01OverP1 = stagnationPressureRatio(M1, gamma);

  if (M1 <= 1) {
    return {
      hasShock: false,
      M1,
      M2: M1,
      p2OverP1: 1,
      rho2OverRho1: 1,
      T2OverT1: 1,
      p02OverP01: 1,
      T02OverT01: 1,
      deltaSOverR: 0,
      p02OverP1: p01OverP1,
      p2Pa: p1Pa,
      T2K: T1K,
      p02Pa: p1Pa * p01OverP1,
    };
  }

  const m1Sq = M1 * M1;
  const gp1 = gamma + 1;
  const gm1 = gamma - 1;

  const m2Sq = (1 + 0.5 * gm1 * m1Sq) / (gamma * m1Sq - 0.5 * gm1);
  const M2 = Math.sqrt(m2Sq);

  const p2OverP1 = 1 + ((2 * gamma) / gp1) * (m1Sq - 1);
  const rho2OverRho1 = (gp1 * m1Sq) / (2 + gm1 * m1Sq);
  const T2OverT1 = p2OverP1 / rho2OverRho1;

  const p02OverP01 =
    Math.pow(rho2OverRho1, gamma / gm1) * Math.pow(gp1 / (2 * gamma * m1Sq - gm1), 1 / gm1);

  const deltaSOverR = -Math.log(p02OverP01);
  const p02OverP1 = p02OverP01 * p01OverP1;

  // Cross-check adiabatic stagnation conservation
  const T01 = T1K * stagnationTemperatureRatio(M1, gamma);
  const T2K = T1K * T2OverT1;
  const T02 = T2K * stagnationTemperatureRatio(M2, gamma);
  const T02OverT01 = T02 / T01;

  return {
    hasShock: true,
    M1,
    M2,
    p2OverP1,
    rho2OverRho1,
    T2OverT1,
    p02OverP01,
    T02OverT01,
    deltaSOverR,
    p02OverP1,
    p2Pa: p1Pa * p2OverP1,
    T2K,
    p02Pa: p1Pa * p02OverP1,
  };
}
