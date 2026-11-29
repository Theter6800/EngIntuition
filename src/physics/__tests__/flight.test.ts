import { describe, expect, it } from 'vitest';
import { solveLongitudinalStability } from '../flight/longitudinalDynamics';
import { solveSteadyFlight } from '../flight/steadyPerformance';
import { solveVnEnvelope } from '../flight/vnEnvelope';

describe('Flight Mechanics kernels', () => {
  it('computes exact steady level flight (L/D)_max crossover and min-power scaling', () => {
    const res = solveSteadyFlight(12000, 32, 9.0, 0.022, 0.85, 1.5, 0, 40, 120);
    // At V_(L/D)max, parasite drag equals induced drag
    const atMaxLD = solveSteadyFlight(12000, 32, 9.0, 0.022, 0.85, 1.5, 0, 40, res.vMaxLOverDMs);
    expect(atMaxLD.dragParasiteN).toBeCloseTo(atMaxLD.dragInducedN, 1);
    expect(atMaxLD.dragTotalN).toBeCloseTo(res.minThrustReqN, 1);
    // Minimum power speed is 3^(-1/4) * V_(L/D)max
    expect(res.vMinPowerMs).toBeCloseTo(Math.pow(3, -0.25) * res.vMaxLOverDMs, 5);
  });

  it('computes structural corner speed V* = V_s * sqrt(n_max) and level turn bank angle', () => {
    const vn = solveVnEnvelope(3500, 1.6, -1.0, 6.0, -3.0, 220, 15, 160, 2.0);
    expect(vn.vCornerMs).toBeCloseTo(vn.vStall1gMs * Math.sqrt(6.0), 5);
    // At n = 2g level coordinated turn, bank angle phi = arccos(1/2) = 60 deg
    expect(vn.bankAngleDeg).toBeCloseTo(60, 4);
    expect(vn.status).toBe('safe');

    const overG = solveVnEnvelope(3500, 1.6, -1.0, 6.0, -3.0, 220, 15, 160, 7.2);
    expect(overG.status).toBe('structural-over-g');
  });

  it('distinguishes statically stable short-period/phugoid modes from aft-CG divergence', () => {
    const stable = solveLongitudinalStability(0.25, 0.35, 100, 1.0, 14, -4);
    expect(stable.isStaticallyStable).toBe(true);
    expect(stable.staticMarginFrac).toBeCloseTo(0.1, 6);
    expect(stable.phugoidPeriodS).toBeCloseTo((2 * Math.PI * 100) / (Math.SQRT2 * 9.80665), 2);
    expect(stable.shortPeriodWnRadS).toBeGreaterThan(2.0);

    const unstable = solveLongitudinalStability(0.4, 0.35, 100, 1.0, 14, -4);
    expect(unstable.isStaticallyStable).toBe(false);
    expect(unstable.staticMarginFrac).toBeCloseTo(-0.05, 6);
  });
});
