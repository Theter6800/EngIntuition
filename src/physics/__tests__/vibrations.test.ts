import { describe, expect, it } from 'vitest';
import {
  forceTransmissibility,
  harmonicMagnification,
  harmonicPhaseLagDeg,
  solveSdofForcedVibration,
  solveSdofFreeVibration,
} from '../vibrations/sdofVibration';
import { solveTwoDofSystem } from '../vibrations/twoDofVibration';

describe('sdofVibration — free & forced harmonic benchmarks', () => {
  it('conserves total mechanical energy when undamped and dissipates monotonically when damped', () => {
    const undamped = solveSdofFreeVibration({
      massKg: 2,
      stiffnessNm: 50,
      dampingNsM: 0,
      x0M: 0.4,
      v0Ms: 1.5,
      tEndS: 6,
    });
    expect(undamped.omegaN).toBeCloseTo(5, 10);
    expect(undamped.regime).toBe('undamped');
    const e0 = undamped.trajectory[0].totalEnergyJ;
    for (const pt of undamped.trajectory) {
      expect(pt.totalEnergyJ).toBeCloseTo(e0, 8);
    }

    const damped = solveSdofFreeVibration({
      massKg: 2,
      stiffnessNm: 50,
      dampingNsM: 4, // c_crit = 2*sqrt(100) = 20 => zeta = 0.2
      x0M: 1.0,
      v0Ms: 0,
      tEndS: 6,
    });
    expect(damped.zeta).toBeCloseTo(0.2, 10);
    expect(damped.regime).toBe('underdamped');
    expect(damped.trajectory[damped.trajectory.length - 1].totalEnergyJ).toBeLessThan(
      damped.trajectory[0].totalEnergyJ * 0.1,
    );
  });

  it('matches harmonic resonance 1/(2*zeta), 90 deg phase at r=1, and TR(sqrt(2), zeta) = 1 invariant', () => {
    expect(harmonicMagnification(1, 0.1)).toBeCloseTo(5.0, 10);
    expect(harmonicPhaseLagDeg(1, 0.2)).toBeCloseTo(90, 10);

    for (const zeta of [0.05, 0.2, 0.5, 1.0]) {
      expect(forceTransmissibility(Math.SQRT2, zeta)).toBeCloseTo(1.0, 10);
    }

    const res = solveSdofForcedVibration(1, 100, 0.2, 10, 20);
    expect(res.r).toBeCloseTo(1.0, 10);
    expect(res.resonantPeakR!).toBeCloseTo(Math.sqrt(1 - 2 * 0.04), 8);
  });
});

describe('twoDofVibration — normal modes & tuned mass damper anti-resonance', () => {
  it('computes exact symmetric mode frequencies sqrt(k/m) and sqrt(3k/m) for equal masses/springs', () => {
    const res = solveTwoDofSystem({
      m1Kg: 1,
      m2Kg: 1,
      k1Nm: 100,
      kcNm: 100,
      k2Nm: 100,
      x1Init: 1,
      x2Init: 1,
    });

    // Mode 1: phi2 = +1, omega1 = sqrt(k/m) = 10 rad/s
    // Mode 2: phi2 = -1, omega2 = sqrt(3k/m) = 10*sqrt(3) rad/s
    expect(res.omega1).toBeCloseTo(10, 6);
    expect(res.omega2).toBeCloseTo(10 * Math.sqrt(3), 6);
    expect(res.mode1Phi2).toBeCloseTo(1, 6);
    expect(res.mode2Phi2).toBeCloseTo(-1, 6);

    // Pure Mode 1 initial condition (x1=x2=1) keeps x1(t) === x2(t)
    for (const pt of res.freeResponse) {
      expect(pt.x1).toBeCloseTo(pt.x2, 6);
    }
  });

  it('produces an anti-resonance notch near omega_absorber = sqrt(kc/m2) when configured as TMD (k2=0)', () => {
    const res = solveTwoDofSystem({
      m1Kg: 10,
      m2Kg: 1,
      k1Nm: 1000,
      kcNm: 100,
      k2Nm: 0,
      absorberDampingRatio: 0.005,
    });
    expect(res.antiResonanceOmega).toBeCloseTo(10, 6);
    const nearest = res.frf.reduce((best, p) =>
      Math.abs(p.omega - 10) < Math.abs(best.omega - 10) ? p : best,
    );
    expect(nearest.amp1Normalized).toBeLessThan(0.5);
  });
});
