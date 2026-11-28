import { describe, expect, it } from 'vitest';
import { solveCdNozzle } from '../compressible/cdNozzle';
import {
  areaMachRatio,
  chokedMassFlowRate,
  criticalPressureRatio,
  solveConvergingNozzleFlow,
  solveMachFromAreaRatio,
} from '../compressible/isentropic';
import {
  generateThetaBetaCurve,
  maxDeflectionAngle,
  solveObliqueShock,
} from '../compressible/obliqueShock';
import {
  inversePrandtlMeyer,
  nuMaxRad,
  prandtlMeyerNuRad,
  solveExpansionFan,
} from '../compressible/prandtlMeyer';

describe('obliqueShock — theta-beta-M & detachment limits', () => {
  it('solves weak and strong oblique shock branches at M1 = 2.0, theta = 14 deg', () => {
    const weak = solveObliqueShock(2.0, 14, 1.4, 'weak');
    const strong = solveObliqueShock(2.0, 14, 1.4, 'strong');

    expect(weak.attached).toBe(true);
    expect(strong.attached).toBe(true);
    expect(weak.betaDeg!).toBeGreaterThan(30); // > mu = 30 deg
    expect(weak.betaDeg!).toBeLessThan(strong.betaDeg!);
    expect(weak.M2!).toBeGreaterThan(1);
    expect(strong.M2!).toBeLessThan(1);
    expect(weak.p02OverP01!).toBeGreaterThan(strong.p02OverP01!);
  });

  it('recovers Mach wave (weak) and normal shock (strong) at theta = 0', () => {
    const weakZero = solveObliqueShock(2.0, 0, 1.4, 'weak');
    expect(weakZero.betaDeg).toBeCloseTo(30, 6);
    expect(weakZero.M2).toBeCloseTo(2.0, 6);
    expect(weakZero.p2OverP1).toBeCloseTo(1.0, 6);

    const strongZero = solveObliqueShock(2.0, 0, 1.4, 'strong');
    expect(strongZero.betaDeg).toBeCloseTo(90, 6);
    expect(strongZero.M2).toBeCloseTo(Math.sqrt(1 / 3), 6);
    expect(strongZero.p2OverP1).toBeCloseTo(4.5, 6);
  });

  it('flags detached bow shock when theta exceeds theta_max (~23 deg at M1=2)', () => {
    const maxInfo = maxDeflectionAngle(2.0, 1.4);
    expect(maxInfo.thetaMaxDeg).toBeCloseTo(22.97, 1);

    const detached = solveObliqueShock(2.0, 26, 1.4, 'weak');
    expect(detached.attached).toBe(false);
    expect(detached.status).toBe('detached_bow_shock');

    const curve = generateThetaBetaCurve(2.0, 1.4);
    expect(curve.weak.length).toBeGreaterThan(10);
    expect(curve.strong.length).toBeGreaterThan(10);
  });
});

describe('prandtlMeyer — expansion fan & asymptotic limit', () => {
  it('matches NACA 1135 nu(M) values and inverts cleanly', () => {
    expect(prandtlMeyerNuRad(1.0, 1.4)).toBe(0);
    const nu2Deg = (prandtlMeyerNuRad(2.0, 1.4) * 180) / Math.PI;
    expect(nu2Deg).toBeCloseTo(26.3798, 3);

    const nuMaxDeg = (nuMaxRad(1.4) * 180) / Math.PI;
    expect(nuMaxDeg).toBeCloseTo(130.454, 2);

    const mBack = inversePrandtlMeyer((26.3798 * Math.PI) / 180, 1.4);
    expect(mBack).toBeCloseTo(2.0, 4);
  });

  it('expands M1 = 1.5 around a 15 deg corner isentropically', () => {
    const fan = solveExpansionFan(1.5, 15, 1.4);
    expect(fan.valid).toBe(true);
    expect(fan.reachedVacuumLimit).toBe(false);
    expect(fan.M2!).toBeGreaterThan(1.5);
    expect(fan.p2OverP1!).toBeLessThan(1);
    expect(fan.T2OverT1!).toBeLessThan(1);
  });
});

describe('isentropic — Area-Mach & choked converging flow', () => {
  it('inverts A/A* = 2.0 on both subsonic and supersonic branches', () => {
    expect(areaMachRatio(1.0, 1.4)).toBeCloseTo(1.0, 10);
    expect(areaMachRatio(2.0, 1.4)).toBeCloseTo(1.6875, 4);

    const mSub = solveMachFromAreaRatio(2.0, 1.4, 'subsonic');
    const mSup = solveMachFromAreaRatio(2.0, 1.4, 'supersonic');
    expect(mSub).toBeLessThan(1);
    expect(mSup).toBeGreaterThan(1);
    expect(areaMachRatio(mSub, 1.4)).toBeCloseTo(2.0, 8);
    expect(areaMachRatio(mSup, 1.4)).toBeCloseTo(2.0, 8);
  });

  it('saturates mass flow rate once P_b/P_0 <= critical ratio (0.52828)', () => {
    const pCrit = criticalPressureRatio(1.4);
    expect(pCrit).toBeCloseTo(0.52828, 4);

    const mDotMax = chokedMassFlowRate(200_000, 300, 0.01, 1.4);
    const atCrit = solveConvergingNozzleFlow(200_000, 300, 0.01, 200_000 * pCrit, 1.4);
    const deepChoked = solveConvergingNozzleFlow(200_000, 300, 0.01, 20_000, 1.4);
    const unchoked = solveConvergingNozzleFlow(200_000, 300, 0.01, 160_000, 1.4);

    expect(atCrit.choked).toBe(true);
    expect(deepChoked.massFlowKgS).toBeCloseTo(mDotMax, 8);
    expect(unchoked.choked).toBe(false);
    expect(unchoked.massFlowKgS).toBeLessThan(mDotMax);
  });
});

describe('cdNozzle — regime transitions & internal shock continuity', () => {
  it('classifies all CD nozzle regimes across critical back-pressure ratios', () => {
    const AeAt = 2.0;
    const baseline = solveCdNozzle(AeAt, 0.5, 1.4);
    expect(baseline.firstCriticalRatio).toBeGreaterThan(baseline.secondCriticalRatio);
    expect(baseline.secondCriticalRatio).toBeGreaterThan(baseline.thirdCriticalRatio);

    const sub = solveCdNozzle(AeAt, baseline.firstCriticalRatio + 0.03, 1.4);
    expect(sub.regime).toBe('subsonic_venturi');
    expect(sub.choked).toBe(false);

    const midShockRatio = 0.5 * (baseline.firstCriticalRatio + baseline.secondCriticalRatio);
    const internalShock = solveCdNozzle(AeAt, midShockRatio, 1.4);
    expect(internalShock.regime).toBe('normal_shock_inside');
    expect(internalShock.choked).toBe(true);
    expect(internalShock.shockLocationXNorm!).toBeGreaterThan(0.35);
    expect(internalShock.shockLocationXNorm!).toBeLessThan(1.0);
    expect(internalShock.exitMach).toBeLessThan(1);

    const design = solveCdNozzle(AeAt, baseline.thirdCriticalRatio, 1.4);
    expect(design.regime).toBe('design_isentropic');
    expect(design.exitMach).toBeCloseTo(solveMachFromAreaRatio(AeAt, 1.4, 'supersonic'), 6);

    const under = solveCdNozzle(AeAt, baseline.thirdCriticalRatio * 0.4, 1.4);
    expect(under.regime).toBe('underexpanded_plume');
  });
});
