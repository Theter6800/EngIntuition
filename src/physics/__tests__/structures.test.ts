import { describe, expect, it } from 'vitest';
import { solveBeamBending } from '../structures/beamBending';
import { solveColumnBuckling } from '../structures/columnBuckling';
import { solveMohrsCircle, transformStress2D } from '../structures/mohrsCircle';

describe('mohrsCircle — Beer & Johnston stress transformation invariants', () => {
  it('computes exact principal stresses and preserves stress trace sigma_x + sigma_y', () => {
    const state = { sigmaX: 80, sigmaY: -40, tauXY: 30 };
    const mohr = solveMohrsCircle(state, 25);

    // avg = 20, R = sqrt(60^2 + 30^2) = sqrt(4500) ≈ 67.082
    expect(mohr.centerSigma).toBeCloseTo(20, 10);
    expect(mohr.radius).toBeCloseTo(Math.sqrt(4500), 8);
    expect(mohr.sigma1).toBeCloseTo(20 + Math.sqrt(4500), 8);
    expect(mohr.sigma2).toBeCloseTo(20 - Math.sqrt(4500), 8);

    // Trace invariant at any rotation
    expect(mohr.transformed.sigmaXp + mohr.transformed.sigmaYp).toBeCloseTo(
      state.sigmaX + state.sigmaY,
      10,
    );

    // Zero shear at principal angle
    const atPrincipal = transformStress2D(state, mohr.principalAngleDeg);
    expect(atPrincipal.tauXpYp).toBeCloseTo(0, 8);
    expect(atPrincipal.sigmaXp).toBeCloseTo(mohr.sigma1, 8);
  });
});

describe('beamBending — exact analytical shear, moment, and deflection checks', () => {
  it('matches PL^3/(48EI) midspan deflection for simply supported center point load', () => {
    const L = 4;
    const P = 20; // kN
    const EI = 10; // MN*m^2 = 10,000 kN*m^2
    const res = solveBeamBending({
      supportType: 'simply_supported',
      lengthM: L,
      pointLoadKn: P,
      pointLoadFrac: 0.5,
      udlKnPerM: 0,
      eiMnM2: EI,
      sectionHeightMm: 200,
      inertiaCm4: 4000,
    });

    expect(res.reactionLeftKn).toBeCloseTo(10, 8);
    expect(res.reactionRightKn).toBeCloseTo(10, 8);
    expect(res.maxAbsMomentKnm).toBeCloseTo((P * L) / 4, 8);

    const expectedDeflMm = ((P * Math.pow(L, 3)) / (48 * EI * 1000)) * 1000;
    expect(res.maxDeflectionMm).toBeCloseTo(expectedDeflMm, 6);
  });

  it('matches wL^4/(8EI) tip deflection for cantilever with UDL', () => {
    const L = 3;
    const w = 10; // kN/m
    const EI = 5; // MN*m^2 = 5,000 kN*m^2
    const res = solveBeamBending({
      supportType: 'cantilever',
      lengthM: L,
      pointLoadKn: 0,
      pointLoadFrac: 1.0,
      udlKnPerM: w,
      eiMnM2: EI,
      sectionHeightMm: 200,
      inertiaCm4: 4000,
    });

    expect(res.wallMomentKnm).toBeCloseTo((-w * L * L) / 2, 8);
    const expectedTipMm = ((w * Math.pow(L, 4)) / (8 * EI * 1000)) * 1000;
    expect(res.maxDeflectionMm).toBeCloseTo(expectedTipMm, 6);
  });
});

describe('columnBuckling — Euler critical load scaling with K', () => {
  it('scales critical buckling load as 1/K^2 across end conditions', () => {
    const base = {
      materialId: 'steel' as const,
      lengthM: 3.0,
      sectionWidthMm: 40,
      sectionDepthMm: 80,
      appliedLoadKn: 50,
    };
    const pinned = solveColumnBuckling({ ...base, endCondition: 'pinned_pinned' });
    const flagpole = solveColumnBuckling({ ...base, endCondition: 'fixed_free' });
    const fixedFixed = solveColumnBuckling({ ...base, endCondition: 'fixed_fixed' });

    // K=2 gives 1/4 the load of K=1; K=0.5 gives 4x the load of K=1
    expect(flagpole.eulerCriticalLoadKn).toBeCloseTo(pinned.eulerCriticalLoadKn / 4, 6);
    expect(fixedFixed.eulerCriticalLoadKn).toBeCloseTo(pinned.eulerCriticalLoadKn * 4, 6);
  });
});
