import { describe, expect, it } from 'vitest';
import { blasiusDeltaM, solveBoundaryLayer } from '../fluids/boundaryLayer';
import { darcyFrictionFactor, solvePipeFlow } from '../fluids/pipeFlow';
import { solveVenturi } from '../fluids/venturi';

describe('boundaryLayer — Blasius laminar & turbulent transition', () => {
  it('matches Blasius 5*x/sqrt(Re_x) and trips turbulent past Re_crit', () => {
    const res = solveBoundaryLayer(10, 2.0, 'air', 500_000, 0.25);
    const expectedLam = blasiusDeltaM(0.5, (10 * 0.5) / 1.516e-5) * 1000;
    expect(res.probeIsTurbulent).toBe(false);
    expect(res.probeDeltaMm).toBeCloseTo(expectedLam, 4);

    // Probe near end of 2m plate in 10 m/s air: Re_x > 1.3e6 -> turbulent
    const turb = solveBoundaryLayer(10, 2.0, 'air', 500_000, 0.95);
    expect(turb.probeIsTurbulent).toBe(true);
    expect(turb.probeDeltaMm).toBeGreaterThan(expectedLam);
  });
});

describe('pipeFlow — Hagen-Poiseuille 64/Re & Colebrook-White Moody checks', () => {
  it('returns exact 64/Re in laminar flow and matches Colebrook-White in turbulent flow', () => {
    expect(darcyFrictionFactor(1000, 0.001)).toBeCloseTo(0.064, 8);

    const lam = solvePipeFlow({
      diameterMm: 20,
      velocityMs: 0.05,
      lengthM: 10,
      relativeRoughness: 0.001,
      fluidId: 'water',
    });
    expect(lam.regime).toBe('laminar');
    expect(lam.centerlineMaxVelocityMs).toBeCloseTo(2 * 0.05, 8);

    // Smooth turbulent check at Re = 10^5 -> f ≈ 0.01799
    const f1e5 = darcyFrictionFactor(1e5, 0);
    expect(f1e5).toBeCloseTo(0.01799, 4);
  });
});

describe('venturi — continuity, Bernoulli pressure drop, and water cavitation', () => {
  it('satisfies ideal Bernoulli P1 - P2 = 0.5*rho*(V2^2 - V1^2) and detects cavitation', () => {
    const res = solveVenturi({
      inletDiaMm: 100,
      throatDiaMm: 50, // area ratio = 4 => V2 = 4*V1
      inletVelocityMs: 2.0,
      inletPressureKpa: 120,
      fluidId: 'water',
      lossCoeffK: 0,
    });

    expect(res.areaRatio).toBeCloseTo(4, 8);
    expect(res.throatVelocityMs).toBeCloseTo(8, 8);
    const expectedDropKpa = (0.5 * 998.2 * (64 - 4)) / 1000;
    expect(res.idealDeltaPKpa).toBeCloseTo(expectedDropKpa, 3);
    expect(res.cavitating).toBe(false);

    const cav = solveVenturi({
      inletDiaMm: 100,
      throatDiaMm: 30,
      inletVelocityMs: 2.0,
      inletPressureKpa: 101.3,
      fluidId: 'water',
      lossCoeffK: 0.1,
    });
    expect(cav.cavitating).toBe(true);
  });
});
