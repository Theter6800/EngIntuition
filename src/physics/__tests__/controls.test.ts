import { describe, expect, it } from 'vitest';
import { computeBodeAndMargins } from '../controls/frequencyResponse';
import { analyzeNyquist } from '../controls/nyquist';
import { simulatePidLoop } from '../controls/pid';
import { analyzeSecondOrderSystem } from '../controls/secondOrder';

describe('secondOrder — Ogata canonical benchmarks', () => {
  it('computes exact underdamped overshoot, peak time, and settling time', () => {
    const wn = 4;
    const zeta = 0.25;
    const res = analyzeSecondOrderSystem(zeta, wn, 1, 10);

    const expectedMp = 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
    const expectedTp = Math.PI / (wn * Math.sqrt(1 - zeta * zeta));
    expect(res.regime).toBe('underdamped');
    expect(res.overshootPct).toBeCloseTo(expectedMp, 6);
    expect(res.peakTimeS!).toBeCloseTo(expectedTp, 6);
    expect(res.settlingTime2PctS!).toBeCloseTo(4 / (zeta * wn), 0);
  });

  it('exhibits zero overshoot for critically damped and overdamped systems', () => {
    const crit = analyzeSecondOrderSystem(1.0, 3.0);
    const over = analyzeSecondOrderSystem(1.5, 3.0);
    expect(crit.regime).toBe('critically_damped');
    expect(crit.overshootPct).toBe(0);
    expect(over.regime).toBe('overdamped');
    expect(over.overshootPct).toBe(0);
    expect(over.riseTime10to90S!).toBeGreaterThan(crit.riseTime10to90S!);
  });
});

describe('pid — closed-loop tracking & windup behavior', () => {
  it('eliminates steady-state step error with integral action on Type-0 plant', () => {
    const pOnly = simulatePidLoop({
      plantId: 'first_order',
      kp: 2,
      ki: 0,
      kd: 0,
      tEnd: 12,
    });
    expect(pOnly.steadyStateError).toBeCloseTo(1 / 3, 2);

    const pi = simulatePidLoop({
      plantId: 'first_order',
      kp: 2,
      ki: 2.5,
      kd: 0,
      tEnd: 12,
    });
    expect(pi.steadyStateError).toBeLessThan(0.01);
  });

  it('reduces windup overshoot when anti-windup is enabled under actuator saturation', () => {
    const windup = simulatePidLoop({
      plantId: 'second_order',
      kp: 3,
      ki: 4,
      kd: 0.5,
      enableSaturation: true,
      saturationLimit: 1.4,
      enableAntiWindup: false,
      tEnd: 15,
    });
    const clamped = simulatePidLoop({
      plantId: 'second_order',
      kp: 3,
      ki: 4,
      kd: 0.5,
      enableSaturation: true,
      saturationLimit: 1.4,
      enableAntiWindup: true,
      tEnd: 15,
    });
    expect(clamped.overshootPct).toBeLessThan(windup.overshootPct);
  });
});

describe('frequencyResponse & nyquist — analytical margins & Z = N + P', () => {
  it('matches analytical critical gain K=6 and phase crossover sqrt(2) for K / (s(s+1)(s+2))', () => {
    // At K = 3, GM = 6 / 3 = 2.0 (6.02 dB), omega_pc = sqrt(2) = 1.4142 rad/s
    const res = computeBodeAndMargins({
      gain: 3,
      numIntegrators: 1,
      realPoles: [-1, -2],
      realZeros: [],
    });

    expect(res.phaseCrossoverRadS!).toBeCloseTo(Math.SQRT2, 2);
    expect(res.gainMarginLinear!).toBeCloseTo(2.0, 2);
    expect(res.gainMarginDb!).toBeCloseTo(20 * Math.log10(2), 1);
    expect(res.phaseMarginDeg!).toBeGreaterThan(0);
    expect(res.closedLoopStableHint).toBe('stable');
  });

  it('predicts stability via Nyquist Z = N + P for stable, unstable, and stabilized RHP-pole plants', () => {
    // L(s) = K / (s(s+1)(s+2)) -> stable for K=2, unstable (Z=2) for K=10
    const stableNyq = analyzeNyquist({
      gain: 2,
      numIntegrators: 1,
      realPoles: [-1, -2],
      realZeros: [],
    });
    expect(stableNyq.encirclementsN).toBe(0);
    expect(stableNyq.closedLoopRhpPolesZ).toBe(0);
    expect(stableNyq.closedLoopStable).toBe(true);

    const unstableNyq = analyzeNyquist({
      gain: 10,
      numIntegrators: 1,
      realPoles: [-1, -2],
      realZeros: [],
    });
    expect(unstableNyq.encirclementsN).toBe(2);
    expect(unstableNyq.closedLoopRhpPolesZ).toBe(2);
    expect(unstableNyq.closedLoopStable).toBe(false);

    // Open-loop unstable plant L(s) = K / (s - 1), P = 1:
    // K = 2 > 1 produces N = -1 CCW encirclement => Z = -1 + 1 = 0 (stabilized!)
    const stabilized = analyzeNyquist({
      gain: 2,
      numIntegrators: 0,
      realPoles: [1],
      realZeros: [],
    });
    expect(stabilized.openLoopRhpPolesP).toBe(1);
    expect(stabilized.encirclementsN).toBe(-1);
    expect(stabilized.closedLoopRhpPolesZ).toBe(0);
    expect(stabilized.closedLoopStable).toBe(true);
  });
});
