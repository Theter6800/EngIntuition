/**
 * Pure TypeScript 2D oblique shock solver (theta–beta–M relation).
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR } from '../core/constants';
import { brentSolve } from '../core/rootFinding';
import { machAngleRad } from './gasDynamics';
import { solveNormalShock } from './normalShock';

export type ObliqueShockBranch = 'weak' | 'strong';

export interface ObliqueShockResult {
  attached: boolean;
  status: 'attached' | 'detached_bow_shock' | 'subsonic' | 'mach_wave';
  M1: number;
  thetaDeg: number;
  thetaMaxDeg: number;
  betaAtMaxThetaDeg: number;
  betaDeg: number | null;
  M2: number | null;
  Mn1: number | null;
  Mn2: number | null;
  p2OverP1: number | null;
  rho2OverRho1: number | null;
  T2OverT1: number | null;
  p02OverP01: number | null;
  deltaSOverR: number | null;
}

export interface ThetaBetaPoint {
  betaDeg: number;
  thetaDeg: number;
}

/**
 * Evaluates deflection angle theta [rad] for a given upstream Mach M1 and shock angle beta [rad].
 */
export function thetaBetaMRad(M1: number, betaRad: number, gamma = GAMMA_AIR): number {
  const sinB = Math.sin(betaRad);
  const cosB = Math.cos(betaRad);
  if (Math.abs(sinB) < 1e-12 || Math.abs(cosB) < 1e-12) return 0;

  const m1Sq = M1 * M1;
  const num = 2 * (cosB / sinB) * (m1Sq * sinB * sinB - 1);
  const den = m1Sq * (gamma + Math.cos(2 * betaRad)) + 2;
  return Math.atan2(num, den);
}

/**
 * Finds the maximum attached shock deflection angle theta_max and its wave angle beta
 * via golden-section search on the unimodal interval [mu, pi/2].
 */
export function maxDeflectionAngle(
  M1: number,
  gamma = GAMMA_AIR,
): { thetaMaxRad: number; thetaMaxDeg: number; betaAtMaxRad: number; betaAtMaxDeg: number } {
  if (M1 <= 1) {
    return { thetaMaxRad: 0, thetaMaxDeg: 0, betaAtMaxRad: Math.PI / 2, betaAtMaxDeg: 90 };
  }

  const mu = machAngleRad(M1) ?? Math.PI / 2;
  let a = mu;
  let b = Math.PI / 2;
  const invPhi = (Math.sqrt(5) - 1) / 2;

  let c = b - invPhi * (b - a);
  let d = a + invPhi * (b - a);
  let fc = thetaBetaMRad(M1, c, gamma);
  let fd = thetaBetaMRad(M1, d, gamma);

  for (let i = 0; i < 60; i += 1) {
    if (fc < fd) {
      a = c;
      c = d;
      fc = fd;
      d = a + invPhi * (b - a);
      fd = thetaBetaMRad(M1, d, gamma);
    } else {
      b = d;
      d = c;
      fd = fc;
      c = b - invPhi * (b - a);
      fc = thetaBetaMRad(M1, c, gamma);
    }
    if (Math.abs(b - a) < 1e-11) break;
  }

  const betaAtMaxRad = 0.5 * (a + b);
  const thetaMaxRad = thetaBetaMRad(M1, betaAtMaxRad, gamma);
  return {
    thetaMaxRad,
    thetaMaxDeg: (thetaMaxRad * 180) / Math.PI,
    betaAtMaxRad,
    betaAtMaxDeg: (betaAtMaxRad * 180) / Math.PI,
  };
}

export function solveObliqueShock(
  M1: number,
  thetaDeg: number,
  gamma = GAMMA_AIR,
  branch: ObliqueShockBranch = 'weak',
): ObliqueShockResult {
  if (M1 <= 1) {
    return {
      attached: false,
      status: 'subsonic',
      M1,
      thetaDeg,
      thetaMaxDeg: 0,
      betaAtMaxThetaDeg: 90,
      betaDeg: null,
      M2: null,
      Mn1: null,
      Mn2: null,
      p2OverP1: null,
      rho2OverRho1: null,
      T2OverT1: null,
      p02OverP01: null,
      deltaSOverR: null,
    };
  }

  const muRad = machAngleRad(M1)!;
  const maxInfo = maxDeflectionAngle(M1, gamma);
  const thetaRad = (Math.max(0, thetaDeg) * Math.PI) / 180;

  if (thetaRad > maxInfo.thetaMaxRad + 1e-7) {
    return {
      attached: false,
      status: 'detached_bow_shock',
      M1,
      thetaDeg,
      thetaMaxDeg: maxInfo.thetaMaxDeg,
      betaAtMaxThetaDeg: maxInfo.betaAtMaxDeg,
      betaDeg: null,
      M2: null,
      Mn1: null,
      Mn2: null,
      p2OverP1: null,
      rho2OverRho1: null,
      T2OverT1: null,
      p02OverP01: null,
      deltaSOverR: null,
    };
  }

  let betaRad: number;
  if (thetaRad <= 1e-9) {
    betaRad = branch === 'weak' ? muRad : Math.PI / 2;
  } else if (Math.abs(thetaRad - maxInfo.thetaMaxRad) <= 1e-7) {
    betaRad = maxInfo.betaAtMaxRad;
  } else {
    const fn = (b: number) => thetaBetaMRad(M1, b, gamma) - thetaRad;
    const [lo, hi] =
      branch === 'weak' ? [muRad, maxInfo.betaAtMaxRad] : [maxInfo.betaAtMaxRad, Math.PI / 2];
    betaRad = brentSolve(fn, lo, hi, { tol: 1e-10 }).root;
  }

  const Mn1 = Math.max(1, M1 * Math.sin(betaRad));
  const normal = solveNormalShock(Mn1, gamma);
  const sinDiff = Math.sin(betaRad - thetaRad);
  const M2 = sinDiff > 1e-9 ? normal.M2 / sinDiff : normal.M2;

  return {
    attached: true,
    status: thetaRad <= 1e-9 && branch === 'weak' ? 'mach_wave' : 'attached',
    M1,
    thetaDeg,
    thetaMaxDeg: maxInfo.thetaMaxDeg,
    betaAtMaxThetaDeg: maxInfo.betaAtMaxDeg,
    betaDeg: (betaRad * 180) / Math.PI,
    M2,
    Mn1,
    Mn2: normal.M2,
    p2OverP1: normal.p2OverP1,
    rho2OverRho1: normal.rho2OverRho1,
    T2OverT1: normal.T2OverT1,
    p02OverP01: normal.p02OverP01,
    deltaSOverR: normal.deltaSOverR,
  };
}

export function generateThetaBetaCurve(
  M1: number,
  gamma = GAMMA_AIR,
  samples = 140,
): { weak: ThetaBetaPoint[]; strong: ThetaBetaPoint[] } {
  if (M1 <= 1) return { weak: [], strong: [] };
  const muRad = machAngleRad(M1)!;
  const maxInfo = maxDeflectionAngle(M1, gamma);

  const weak: ThetaBetaPoint[] = [];
  const strong: ThetaBetaPoint[] = [];

  const half = Math.max(20, Math.floor(samples / 2));
  for (let i = 0; i <= half; i += 1) {
    const b = muRad + (i / half) * (maxInfo.betaAtMaxRad - muRad);
    weak.push({
      thetaDeg: (thetaBetaMRad(M1, b, gamma) * 180) / Math.PI,
      betaDeg: (b * 180) / Math.PI,
    });
  }
  for (let i = 0; i <= half; i += 1) {
    const b = maxInfo.betaAtMaxRad + (i / half) * (Math.PI / 2 - maxInfo.betaAtMaxRad);
    strong.push({
      thetaDeg: (thetaBetaMRad(M1, b, gamma) * 180) / Math.PI,
      betaDeg: (b * 180) / Math.PI,
    });
  }

  return { weak, strong };
}
