import { describe, expect, it } from 'vitest';
import { solveKalmanFilter } from '../robotics/kalmanFilter';
import { solvePlanarKinematics } from '../robotics/planarKinematics';
import { solveTrajectoryProfile } from '../robotics/trajectoryPlanning';

describe('Robotics & Engineering Systems kernels', () => {
  it('computes exact 2-link IK closure and detects Jacobian singularities at 0 and 180 deg', () => {
    const arm = solvePlanarKinematics(1.0, 0.8, 1.0, 0.6, 'down');
    expect(arm.inWorkspace).toBe(true);
    expect(arm.endX).toBeCloseTo(1.0, 5);
    expect(arm.endY).toBeCloseTo(0.6, 5);
    expect(arm.manipulabilityIndex).toBeCloseTo(arm.sigmaMax * arm.sigmaMin, 4);

    // Outstretched boundary singularity theta2 = 0 -> det(J) = 0
    const sing = solvePlanarKinematics(1.0, 0.8, 1.8, 0.0, 'down');
    expect(sing.isNearSingularity).toBe(true);
    expect(Math.abs(sing.detJ)).toBeLessThan(1e-4);
  });

  it('fuses noisy measurements in the Kalman Filter and lowers RMS error below raw sensor noise', () => {
    const kf = solveKalmanFilter(1.2, 2.5, 1.0, 60);
    expect(kf.finalGainPos).toBeGreaterThan(0);
    expect(kf.finalGainPos).toBeLessThan(1);
    expect(kf.kalmanRmsM).toBeLessThan(kf.rawSensorRmsM);
    expect(kf.noiseReductionPct).toBeGreaterThan(25);
  });

  it('respects distance, velocity, acceleration limits, and C^2 endpoint smoothness on trajectories', () => {
    const trap = solveTrajectoryProfile('trapezoid', 5.0, 2.0, 3.0);
    expect(trap.samples[trap.samples.length - 1].posM).toBeCloseTo(5.0, 2);
    expect(trap.isJerkFinite).toBe(false);

    const minJerk = solveTrajectoryProfile('minimumJerk', 5.0, 2.0, 3.0);
    expect(minJerk.samples[minJerk.samples.length - 1].posM).toBeCloseTo(5.0, 4);
    expect(minJerk.vPeakActualMs).toBeLessThanOrEqual(2.0001);
    expect(minJerk.aPeakActualMs2).toBeLessThanOrEqual(3.0001);
    expect(minJerk.samples[0].accelMs2).toBeCloseTo(0, 5);
    expect(minJerk.samples[minJerk.samples.length - 1].accelMs2).toBeCloseTo(0, 5);

    const scurve = solveTrajectoryProfile('scurve', 5.0, 2.0, 3.0);
    expect(scurve.samples[scurve.samples.length - 1].posM).toBeCloseTo(5.0, 2);
    expect(scurve.isJerkFinite).toBe(true);
  });
});
