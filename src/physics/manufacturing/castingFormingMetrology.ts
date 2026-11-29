export interface CastingAndRollingResult {
  volumeCm3: number;
  chvorinovConstMinCm2: number;
  tSolidSphereMin: number;
  tSolidCylinderMin: number;
  tSolidCubeMin: number;
  rollRadiusMm: number;
  muRoll: number;
  hEntryMm: number;
  hExitMm: number;
  draftRequestedMm: number;
  draftMaxMm: number;
  biteAngleDeg: number;
  maxBiteAngleDeg: number;
  canBiteWithoutPush: boolean;
}

export interface MetrologyFitResult {
  nominalMm: number;
  holeLowerUm: number;
  holeUpperUm: number;
  shaftLowerUm: number;
  shaftUpperUm: number;
  holeTolUm: number;
  shaftTolUm: number;
  maxClearanceUm: number;
  minClearanceUm: number;
  fitType: 'Clearance Fit' | 'Transition Fit' | 'Interference Fit';
  goPlugMm: number;
  noGoPlugMm: number;
  goRingMm: number;
  noGoRingMm: number;
}

/**
 * Computes Chvorinov's Solidification Time (t_s = k (V/A)^2) across equal-volume shapes
 * plus Strip Rolling Maximum Draft (Delta h_max = mu^2 * R) and bite angle.
 */
export function solveCastingAndRolling(
  volumeCm3: number,
  rollRadiusMm: number,
  muRoll: number,
  draftRequestedMm: number,
): CastingAndRollingResult {
  const vol = Math.max(50, volumeCm3);
  const kChvor = 2.0; // min / cm^2 mold constant

  // Sphere: V = 4/3 pi r^3 => modulus V/A = r/3
  const rSph = Math.cbrt((3 * vol) / (4 * Math.PI));
  const mSph = rSph / 3;

  // Optimum Cylinder H = D: V = pi r^2 (2r) = 2 pi r^3 => V/A = (2 pi r^3)/(6 pi r^2) = r/3
  const rCyl = Math.cbrt(vol / (2 * Math.PI));
  const mCyl = rCyl / 3;

  // Cube: V = a^3 => modulus V/A = a/6
  const aCube = Math.cbrt(vol);
  const mCube = aCube / 6;

  const hEntry = 12;
  const draft = Math.max(0.5, Math.min(10, draftRequestedMm));
  const hExit = Math.max(2, hEntry - draft);
  const rRoll = Math.max(80, rollRadiusMm);
  const mu = Math.max(0.05, Math.min(0.4, muRoll));

  const draftMaxMm = mu * mu * rRoll;
  const maxBiteAngleDeg = (Math.atan(mu) * 180) / Math.PI;
  const cosAlpha = Math.max(-1, Math.min(1, 1 - draft / (2 * rRoll)));
  const biteAngleDeg = (Math.acos(cosAlpha) * 180) / Math.PI;

  return {
    volumeCm3: vol,
    chvorinovConstMinCm2: kChvor,
    tSolidSphereMin: kChvor * mSph * mSph,
    tSolidCylinderMin: kChvor * mCyl * mCyl,
    tSolidCubeMin: kChvor * mCube * mCube,
    rollRadiusMm: rRoll,
    muRoll: mu,
    hEntryMm: hEntry,
    hExitMm: hExit,
    draftRequestedMm: draft,
    draftMaxMm,
    biteAngleDeg,
    maxBiteAngleDeg,
    canBiteWithoutPush: draft <= draftMaxMm + 1e-6,
  };
}

/**
 * Evaluates Hole-Basis Limit Fits (H7 vs. g6/k6/p6/custom deviations in microns)
 * and applies Taylor's Principle for GO / NO-GO Plug and Ring Gauges.
 */
export function solveMetrologyFits(
  nominalMm: number,
  holeTolUm: number,
  shaftLowerUm: number,
  shaftTolUm: number,
): MetrologyFitResult {
  const holeLowerUm = 0; // Standard Hole-Basis 'H' has EI = 0
  const holeUpperUm = Math.max(5, holeTolUm);
  const shaftUpperUm = shaftLowerUm + Math.max(4, shaftTolUm);

  const maxClearanceUm = holeUpperUm - shaftLowerUm;
  const minClearanceUm = holeLowerUm - shaftUpperUm;

  const fitType: MetrologyFitResult['fitType'] =
    minClearanceUm >= 0
      ? 'Clearance Fit'
      : maxClearanceUm <= 0
        ? 'Interference Fit'
        : 'Transition Fit';

  // Taylor's Principle: GO checks MMC, NO-GO checks LMC
  const goPlugMm = nominalMm + holeLowerUm / 1000;
  const noGoPlugMm = nominalMm + holeUpperUm / 1000;
  const goRingMm = nominalMm + shaftUpperUm / 1000;
  const noGoRingMm = nominalMm + shaftLowerUm / 1000;

  return {
    nominalMm,
    holeLowerUm,
    holeUpperUm,
    shaftLowerUm,
    shaftUpperUm,
    holeTolUm: holeUpperUm - holeLowerUm,
    shaftTolUm: shaftUpperUm - shaftLowerUm,
    maxClearanceUm,
    minClearanceUm,
    fitType,
    goPlugMm,
    noGoPlugMm,
    goRingMm,
    noGoRingMm,
  };
}
