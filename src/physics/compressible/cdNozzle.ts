/**
 * Pure TypeScript quasi-1D Convergent–Divergent (de Laval) nozzle solver
 * covering all back-pressure regimes including internal normal shock placement.
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR } from '../core/constants';
import { brentSolve } from '../core/rootFinding';
import { areaMachRatio, pressureRatioFromMach, solveMachFromAreaRatio } from './isentropic';
import { solveNormalShock } from './normalShock';

export type NozzleRegime =
  | 'no_flow'
  | 'subsonic_venturi'
  | 'normal_shock_inside'
  | 'overexpanded_oblique'
  | 'design_isentropic'
  | 'underexpanded_plume';

export interface NozzleAxialSample {
  xNorm: number; // 0 (inlet) -> 1 (exit), throat at 0.35
  areaRatio: number; // A(x) / A_t
  mach: number;
  pOverP0: number;
}

export interface CdNozzleResult {
  regime: NozzleRegime;
  choked: boolean;
  areaRatioExit: number;
  backPressureRatio: number;
  firstCriticalRatio: number; // Sonic throat, subsonic recovery at exit
  secondCriticalRatio: number; // Normal shock standing exactly at exit plane
  thirdCriticalRatio: number; // Design isentropic supersonic exit
  exitMach: number;
  exitPressureRatio: number; // Pe / P0
  shockLocationXNorm: number | null; // In [0.35, 1.0] when normal_shock_inside
  shockUpstreamMach: number | null;
  shockAreaRatio: number | null;
  profile: NozzleAxialSample[];
}

export const NOZZLE_THROAT_X = 0.35;
export const NOZZLE_INLET_AREA_RATIO = 2.6;

/**
 * Smooth quasi-1D nozzle area ratio A(x)/A_t for xNorm in [0, 1] with throat at x = 0.35.
 */
export function nozzleAreaRatioAtX(xNorm: number, areaRatioExit: number): number {
  if (xNorm <= NOZZLE_THROAT_X) {
    const s = (NOZZLE_THROAT_X - xNorm) / NOZZLE_THROAT_X; // 1 at inlet -> 0 at throat
    const smooth = 0.5 * (1 - Math.cos(Math.PI * s));
    return 1 + (NOZZLE_INLET_AREA_RATIO - 1) * smooth;
  }
  const s = (xNorm - NOZZLE_THROAT_X) / (1 - NOZZLE_THROAT_X); // 0 at throat -> 1 at exit
  const smooth = 0.5 * (1 - Math.cos(Math.PI * s));
  return 1 + (areaRatioExit - 1) * smooth;
}

function findDivergentXForAreaRatio(targetAreaRatio: number, areaRatioExit: number): number {
  if (targetAreaRatio <= 1) return NOZZLE_THROAT_X;
  if (targetAreaRatio >= areaRatioExit) return 1;
  return brentSolve(
    (x) => nozzleAreaRatioAtX(x, areaRatioExit) - targetAreaRatio,
    NOZZLE_THROAT_X,
    1,
    { tol: 1e-8 },
  ).root;
}

export function solveCdNozzle(
  areaRatioExit: number,
  backPressureRatio: number,
  gamma = GAMMA_AIR,
  samples = 80,
): CdNozzleResult {
  const AeAt = Math.max(1.02, areaRatioExit);
  const rb = Math.max(0, backPressureRatio);

  const mExitSub = solveMachFromAreaRatio(AeAt, gamma, 'subsonic');
  const mExitDesign = solveMachFromAreaRatio(AeAt, gamma, 'supersonic');

  const firstCriticalRatio = pressureRatioFromMach(mExitSub, gamma);
  const thirdCriticalRatio = pressureRatioFromMach(mExitDesign, gamma);
  const exitShock = solveNormalShock(mExitDesign, gamma);
  const secondCriticalRatio = thirdCriticalRatio * exitShock.p2OverP1;

  let regime: NozzleRegime;
  let choked = false;
  let exitMach = 0;
  let exitPressureRatio = rb;
  let shockUpstreamMach: number | null = null;
  let shockAreaRatio: number | null = null;
  let shockLocationXNorm: number | null = null;
  let shockP02OverP01 = 1;

  if (rb >= 0.9999) {
    regime = 'no_flow';
    exitMach = 0;
    exitPressureRatio = 1;
  } else if (rb >= firstCriticalRatio) {
    regime = 'subsonic_venturi';
    choked = Math.abs(rb - firstCriticalRatio) < 1e-6;
    const gm1 = gamma - 1;
    exitMach = Math.sqrt((2 / gm1) * (Math.pow(1 / rb, gm1 / gamma) - 1));
    exitPressureRatio = rb;
  } else if (rb >= secondCriticalRatio - 1e-6) {
    regime = 'normal_shock_inside';
    choked = true;

    // Solve upstream shock Mach Ms in [1, mExitDesign] such that exit P_e / P_01 == rb
    const exitPressureGivenMs = (Ms: number): number => {
      if (Ms <= 1.00001) return firstCriticalRatio;
      const shock = solveNormalShock(Ms, gamma);
      const AeOverA2Star = AeAt * shock.p02OverP01;
      const Me = solveMachFromAreaRatio(Math.max(1, AeOverA2Star), gamma, 'subsonic');
      return shock.p02OverP01 * pressureRatioFromMach(Me, gamma);
    };

    if (rb <= secondCriticalRatio + 1e-6) {
      shockUpstreamMach = mExitDesign;
    } else {
      shockUpstreamMach = brentSolve((Ms) => exitPressureGivenMs(Ms) - rb, 1.0001, mExitDesign, {
        tol: 1e-9,
      }).root;
    }

    const shock = solveNormalShock(shockUpstreamMach, gamma);
    shockP02OverP01 = shock.p02OverP01;
    shockAreaRatio = areaMachRatio(shockUpstreamMach, gamma);
    shockLocationXNorm = findDivergentXForAreaRatio(shockAreaRatio, AeAt);

    const AeOverA2Star = AeAt * shockP02OverP01;
    exitMach = solveMachFromAreaRatio(Math.max(1, AeOverA2Star), gamma, 'subsonic');
    exitPressureRatio = rb;
  } else {
    choked = true;
    exitMach = mExitDesign;
    exitPressureRatio = thirdCriticalRatio;
    if (Math.abs(rb - thirdCriticalRatio) <= 0.008) {
      regime = 'design_isentropic';
    } else if (rb > thirdCriticalRatio) {
      regime = 'overexpanded_oblique';
    } else {
      regime = 'underexpanded_plume';
    }
  }

  // Build axial flow distribution
  const profile: NozzleAxialSample[] = [];
  const subsonicEffectiveAStarFactor =
    regime === 'subsonic_venturi' && exitMach > 0 ? AeAt / areaMachRatio(exitMach, gamma) : 1;

  for (let i = 0; i <= samples; i += 1) {
    const xNorm = i / samples;
    const areaRatio = nozzleAreaRatioAtX(xNorm, AeAt);

    if (regime === 'no_flow') {
      profile.push({ xNorm, areaRatio, mach: 0, pOverP0: 1 });
      continue;
    }

    if (regime === 'subsonic_venturi') {
      const m = solveMachFromAreaRatio(
        Math.max(1, areaRatio / subsonicEffectiveAStarFactor),
        gamma,
        'subsonic',
      );
      profile.push({ xNorm, areaRatio, mach: m, pOverP0: pressureRatioFromMach(m, gamma) });
      continue;
    }

    if (xNorm <= NOZZLE_THROAT_X) {
      const m = solveMachFromAreaRatio(areaRatio, gamma, 'subsonic');
      profile.push({ xNorm, areaRatio, mach: m, pOverP0: pressureRatioFromMach(m, gamma) });
      continue;
    }

    if (
      regime === 'normal_shock_inside' &&
      shockLocationXNorm !== null &&
      xNorm > shockLocationXNorm
    ) {
      const aOverA2Star = Math.max(1, areaRatio * shockP02OverP01);
      const m = solveMachFromAreaRatio(aOverA2Star, gamma, 'subsonic');
      profile.push({
        xNorm,
        areaRatio,
        mach: m,
        pOverP0: shockP02OverP01 * pressureRatioFromMach(m, gamma),
      });
      continue;
    }

    const m = solveMachFromAreaRatio(areaRatio, gamma, 'supersonic');
    profile.push({ xNorm, areaRatio, mach: m, pOverP0: pressureRatioFromMach(m, gamma) });
  }

  return {
    regime,
    choked,
    areaRatioExit: AeAt,
    backPressureRatio: rb,
    firstCriticalRatio,
    secondCriticalRatio,
    thirdCriticalRatio,
    exitMach,
    exitPressureRatio,
    shockLocationXNorm,
    shockUpstreamMach,
    shockAreaRatio,
    profile,
  };
}
