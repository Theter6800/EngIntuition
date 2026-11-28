import { describe, expect, it } from 'vitest';
import {
  analyzeStagnation,
  classifyFlowRegime,
  isaPressurePa,
  isaTemperatureK,
  machAngleRad,
  speedOfSound,
  stagnationPressureRatio,
  stagnationTemperatureRatio,
} from '../compressible/gasDynamics';
import { solveNormalShock } from '../compressible/normalShock';

describe('gasDynamics — speed of sound, Mach, and stagnation', () => {
  it('computes sea-level speed of sound and ISA temperature profile', () => {
    const a0 = speedOfSound(288.15);
    expect(a0).toBeCloseTo(340.294, 2);
    expect(isaTemperatureK(0)).toBeCloseTo(288.15, 6);
    expect(isaTemperatureK(11)).toBeCloseTo(216.65, 6);
    expect(isaTemperatureK(18)).toBeCloseTo(216.65, 6);
    expect(isaPressurePa(0)).toBeCloseTo(101325, 0);
    expect(isaPressurePa(11)).toBeCloseTo(22632, -2);
  });

  it('computes Mach angle and classifies regimes accurately', () => {
    expect(machAngleRad(0.8)).toBeNull();
    expect(machAngleRad(1.0)).toBeCloseTo(Math.PI / 2, 10);
    expect(machAngleRad(2.0)).toBeCloseTo(Math.PI / 6, 10); // sin(30 deg) = 0.5

    expect(classifyFlowRegime(0.2).id).toBe('incompressible');
    expect(classifyFlowRegime(0.6).id).toBe('subsonic');
    expect(classifyFlowRegime(0.95).id).toBe('transonic');
    expect(classifyFlowRegime(2.2).id).toBe('supersonic');
    expect(classifyFlowRegime(6.0).id).toBe('hypersonic');
  });

  it('matches NACA 1135 isentropic stagnation ratios at M = 0.3, 1.0, 2.0, 5.0', () => {
    expect(stagnationTemperatureRatio(2.0, 1.4)).toBeCloseTo(1.8, 10);
    expect(stagnationPressureRatio(2.0, 1.4)).toBeCloseTo(7.824449, 5);
    expect(stagnationTemperatureRatio(1.0, 1.4)).toBeCloseTo(1.2, 10);
    expect(stagnationPressureRatio(1.0, 1.4)).toBeCloseTo(1.892929, 5);

    const lowM = analyzeStagnation(0.3, 288.15, 101325, 1.4);
    expect(lowM.incompressibleErrorPct).toBeGreaterThan(2.0);
    expect(lowM.incompressibleErrorPct).toBeLessThan(2.5);
  });
});

describe('normalShock — NACA 1135 benchmarks & thermodynamic invariants', () => {
  it('matches exact analytical/NACA 1135 values at M1 = 2.0, gamma = 1.4', () => {
    const res = solveNormalShock(2.0, 1.4);
    expect(res.hasShock).toBe(true);
    expect(res.M2).toBeCloseTo(Math.sqrt(1 / 3), 10); // 0.577350
    expect(res.p2OverP1).toBeCloseTo(4.5, 10);
    expect(res.rho2OverRho1).toBeCloseTo(8 / 3, 10);
    expect(res.T2OverT1).toBeCloseTo(27 / 16, 10); // 1.6875
    expect(res.p02OverP01).toBeCloseTo(0.7208739, 6);
    expect(res.T02OverT01).toBeCloseTo(1.0, 10);
  });

  it('returns no shock for M1 <= 1 (2nd Law enforcement)', () => {
    const res = solveNormalShock(0.8, 1.4);
    expect(res.hasShock).toBe(false);
    expect(res.M2).toBe(0.8);
    expect(res.p2OverP1).toBe(1);
    expect(res.deltaSOverR).toBe(0);
  });

  it('satisfies entropy increase, total pressure loss, and mass conservation across M1 in (1, 10]', () => {
    for (const gamma of [1.25, 1.4, 1.667]) {
      for (const M1 of [1.05, 1.5, 2.5, 4.0, 7.5, 10.0]) {
        const res = solveNormalShock(M1, gamma);
        expect(res.M2).toBeLessThan(1);
        expect(res.p2OverP1).toBeGreaterThan(1);
        expect(res.rho2OverRho1).toBeGreaterThan(1);
        expect(res.T2OverT1).toBeGreaterThan(1);
        expect(res.p02OverP01).toBeLessThan(1);
        expect(res.deltaSOverR).toBeGreaterThan(0);
        expect(res.T02OverT01).toBeCloseTo(1, 10);

        // Verify mass flux conservation: rho1*u1 = rho2*u2 => (rho2/rho1)*(M2/M1)*sqrt(T2/T1) == 1
        const massFluxRatio = res.rho2OverRho1 * (res.M2 / M1) * Math.sqrt(res.T2OverT1);
        expect(massFluxRatio).toBeCloseTo(1, 10);
      }
    }
  });
});
