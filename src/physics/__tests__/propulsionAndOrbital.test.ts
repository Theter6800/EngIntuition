import { describe, expect, it } from 'vitest';
import { G0, MU_EARTH, P_STD, R_EARTH } from '../core/constants';
import { ambientPressureAtAltitudePa, solveRocketThrust } from '../propulsion/rocketThrust';
import {
  CELESTIAL_BODIES,
  sampleSpacecraftState,
  solveEllipticKepler,
  solveHohmannTransfer,
  solveOrbitFromBurn,
} from '../orbital/twoBody';

describe('rocketThrust — nozzle thrust & Isp benchmarks', () => {
  it('decomposes momentum + pressure thrust and satisfies F = mDot * Isp * g0', () => {
    const res = solveRocketThrust({
      chamberPressurePa: 9.7e6, // ~Merlin 1D class
      chamberTempK: 3400,
      throatAreaM2: 0.04,
      expansionRatio: 16,
      ambientPressurePa: P_STD,
      gamma: 1.24,
      R: 365,
    });

    expect(res.totalThrustN).toBeCloseTo(res.momentumThrustN + res.pressureThrustN, 6);
    expect(res.totalThrustN).toBeCloseTo(res.massFlowKgS * res.ispSeconds * G0, 6);
    expect(res.vacuumIspSeconds).toBeGreaterThan(res.ispSeconds);
    expect(res.exitMach).toBeGreaterThan(3.0);
  });

  it('maximizes thrust coefficient for fixed Pc, Pa when Pe == Pa (optimal expansion)', () => {
    const pc = 5e6;
    const pa = P_STD;
    const base = solveRocketThrust({
      chamberPressurePa: pc,
      chamberTempK: 3200,
      throatAreaM2: 0.02,
      expansionRatio: 8,
      ambientPressurePa: pa,
      gamma: 1.24,
      R: 365,
    });

    const optEps = base.optimalExpansionRatio!;
    expect(optEps).not.toBeNull();

    const opt = solveRocketThrust({
      chamberPressurePa: pc,
      chamberTempK: 3200,
      throatAreaM2: 0.02,
      expansionRatio: optEps,
      ambientPressurePa: pa,
      gamma: 1.24,
      R: 365,
    });

    expect(opt.expansionRegime).toBe('matched');
    expect(opt.pressureThrustN).toBeCloseTo(0, 0);
    expect(opt.thrustCoefficient).toBeGreaterThan(base.thrustCoefficient);
  });

  it('decreases ambient pressure monotonically with altitude', () => {
    expect(ambientPressureAtAltitudePa(0)).toBeCloseTo(P_STD, 0);
    expect(ambientPressureAtAltitudePa(30)).toBeLessThan(ambientPressureAtAltitudePa(10));
    expect(ambientPressureAtAltitudePa(100)).toBe(0);
  });
});

describe('twoBody — Keplerian orbits & Hohmann transfers', () => {
  it('computes ISS-like 400 km circular orbit speed (~7.67 km/s) and period (~92.6 min)', () => {
    const orbit = solveOrbitFromBurn(400, 0, CELESTIAL_BODIES.earth);
    expect(orbit.conicType).toBe('circular');
    expect(orbit.eccentricity).toBeCloseTo(0, 6);
    expect(orbit.burnPointSpeedMs).toBeCloseTo(7672, -1);
    expect(orbit.periodSeconds! / 60).toBeCloseTo(92.5, 0);
  });

  it('reaches parabolic escape at deltaV = (sqrt(2) - 1) * v_circ and conserves angular momentum', () => {
    const circ = solveOrbitFromBurn(400, 0, CELESTIAL_BODIES.earth);
    const dvEsc = (Math.SQRT2 - 1) * circ.circularSpeedAtBurnMs;
    const parabolic = solveOrbitFromBurn(400, dvEsc, CELESTIAL_BODIES.earth);
    expect(parabolic.conicType).toBe('parabolic');
    expect(parabolic.eccentricity).toBeCloseTo(1.0, 2);

    // Check elliptical orbit energy & Kepler equation convergence
    const ell = solveOrbitFromBurn(400, 1500, CELESTIAL_BODIES.earth);
    expect(ell.conicType).toBe('elliptical');
    expect(ell.apoapsisRadiusM! * ell.apoapsisSpeedMs!).toBeCloseTo(
      ell.periapsisRadiusM * ell.periapsisSpeedMs,
      2,
    );

    const E = solveEllipticKepler(1.23, ell.eccentricity);
    expect(E - ell.eccentricity * Math.sin(E)).toBeCloseTo(1.23, 8);

    const sample = sampleSpacecraftState(ell, 0.25, CELESTIAL_BODIES.earth, true);
    expect(sample.rM).toBeGreaterThan(ell.periapsisRadiusM);
    expect(sample.rM).toBeLessThan(ell.apoapsisRadiusM!);
  });

  it('computes LEO-to-GEO Hohmann transfer (~3.93 km/s total delta-V)', () => {
    const rLeo = R_EARTH + 200_000;
    const rGeo = 42_164_000;
    const hohmann = solveHohmannTransfer(rLeo, rGeo, MU_EARTH);
    expect(hohmann.totalDeltaVMs).toBeCloseTo(3935, -2);
    expect(hohmann.transferTimeSeconds / 3600).toBeCloseTo(5.26, 1);
  });
});
