/**
 * Pure TypeScript 2D stress transformation, Mohr's circle, and yield criteria solver.
 * Zero React or DOM dependencies.
 */

export interface StressState2D {
  sigmaX: number; // [MPa]
  sigmaY: number; // [MPa]
  tauXY: number; // [MPa]
}

export interface TransformedStress {
  thetaDeg: number;
  sigmaXp: number;
  sigmaYp: number;
  tauXpYp: number;
}

export interface MohrsCircleResult {
  centerSigma: number;
  radius: number;
  sigma1: number;
  sigma2: number;
  tauMaxInPlane: number;
  tauMax3D: number;
  principalAngleDeg: number;
  maxShearAngleDeg: number;
  transformed: TransformedStress;
  vonMisesMpa: number;
  trescaMpa: number;
  sweep: TransformedStress[];
}

export function transformStress2D(state: StressState2D, thetaDeg: number): TransformedStress {
  const rad = (thetaDeg * Math.PI) / 180;
  const cos2 = Math.cos(2 * rad);
  const sin2 = Math.sin(2 * rad);
  const avg = 0.5 * (state.sigmaX + state.sigmaY);
  const halfDiff = 0.5 * (state.sigmaX - state.sigmaY);

  return {
    thetaDeg,
    sigmaXp: avg + halfDiff * cos2 + state.tauXY * sin2,
    sigmaYp: avg - halfDiff * cos2 - state.tauXY * sin2,
    tauXpYp: -halfDiff * sin2 + state.tauXY * cos2,
  };
}

export function solveMohrsCircle(state: StressState2D, thetaDeg = 0): MohrsCircleResult {
  const centerSigma = 0.5 * (state.sigmaX + state.sigmaY);
  const halfDiff = 0.5 * (state.sigmaX - state.sigmaY);
  const radius = Math.hypot(halfDiff, state.tauXY);

  const sigma1 = centerSigma + radius;
  const sigma2 = centerSigma - radius;
  const tauMaxInPlane = radius;

  // 3D plane-stress principal set {sigma1, sigma2, 0}
  const sMax3D = Math.max(sigma1, sigma2, 0);
  const sMin3D = Math.min(sigma1, sigma2, 0);
  const tauMax3D = 0.5 * (sMax3D - sMin3D);

  const principalAngleDeg =
    radius > 1e-9 ? (0.5 * Math.atan2(state.tauXY, halfDiff) * 180) / Math.PI : 0;
  const maxShearAngleDeg = principalAngleDeg - 45;

  const transformed = transformStress2D(state, thetaDeg);

  const vonMisesMpa = Math.sqrt(Math.max(0, sigma1 * sigma1 - sigma1 * sigma2 + sigma2 * sigma2));
  const trescaMpa = 2 * tauMax3D;

  const sweep: TransformedStress[] = [];
  for (let deg = -90; deg <= 90; deg += 3) {
    sweep.push(transformStress2D(state, deg));
  }

  return {
    centerSigma,
    radius,
    sigma1,
    sigma2,
    tauMaxInPlane,
    tauMax3D,
    principalAngleDeg,
    maxShearAngleDeg,
    transformed,
    vonMisesMpa,
    trescaMpa,
    sweep,
  };
}
