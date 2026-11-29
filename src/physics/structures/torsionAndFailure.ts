export interface TorsionVesselResult {
  torqueNm: number;
  bendingMomentNm: number;
  outerDiamMm: number;
  innerDiamMm: number;
  lengthM: number;
  gMpa: number;
  polarInertiaMm4: number;
  tauMaxTorsionMpa: number;
  twistAngleDeg: number;
  equivTorqueNm: number;
  equivMomentNm: number;
  pressureInternalMpa: number;
  hoopInnerLameMpa: number;
  hoopOuterLameMpa: number;
  radialInnerLameMpa: number;
  thinApproxHoopMpa: number;
  isThickWall: boolean;
  wallProfile: Array<{ rMm: number; sigmaHoopMpa: number; sigmaRadialMpa: number }>;
}

export interface YieldCriteriaResult {
  sigma1Mpa: number;
  sigma2Mpa: number;
  yieldStrengthMpa: number;
  vonMisesEqMpa: number;
  trescaEqMpa: number;
  rankineEqMpa: number;
  fosVonMises: number;
  fosTresca: number;
  fosRankine: number;
  trescaMoreConservativePct: number;
  vonMisesPolygon: Array<{ x: number; y: number }>;
  trescaHexagon: Array<{ x: number; y: number }>;
}

/**
 * Solves Shaft Combined Torsion/Bending plus Lamé Thick vs. Thin Cylinder Stress Profiles.
 */
export function solveTorsionAndVessel(
  torqueNm: number,
  bendingMomentNm: number,
  outerDiamMm: number,
  innerDiamMm: number,
  pressureInternalMpa: number,
  lengthM = 1.2,
  gMpa = 80000,
): TorsionVesselResult {
  const doM = Math.max(0.02, outerDiamMm / 1000);
  const diM = Math.max(0, Math.min(doM * 0.94, innerDiamMm / 1000));
  const jM4 = (Math.PI / 32) * (Math.pow(doM, 4) - Math.pow(diM, 4));
  const iM4 = jM4 / 2;
  const rOutM = doM / 2;
  const rInM = Math.max(0.004, diM / 2);

  const tauMaxTorsionMpa = (torqueNm * rOutM) / jM4 / 1e6;
  const twistAngleRad = (torqueNm * lengthM) / (gMpa * 1e6 * jM4);
  const twistAngleDeg = (twistAngleRad * 180) / Math.PI;

  const equivTorqueNm = Math.hypot(bendingMomentNm, torqueNm);
  const equivMomentNm = 0.5 * (bendingMomentNm + equivTorqueNm);

  // Lamé Thick-Walled Cylinder with P_i > 0, P_o = 0
  const ri2 = rInM * rInM;
  const ro2 = rOutM * rOutM;
  const wallThickM = Math.max(0.001, rOutM - rInM);
  const ratioDOverT = (2 * rInM) / wallThickM;
  const isThickWall = ratioDOverT < 20;

  const evalLame = (rM: number) => {
    const c = (pressureInternalMpa * ri2) / Math.max(1e-9, ro2 - ri2);
    const f = ro2 / (rM * rM);
    return {
      sigmaHoopMpa: c * (1 + f),
      sigmaRadialMpa: c * (1 - f),
    };
  };

  const inner = evalLame(rInM);
  const outer = evalLame(rOutM);
  const thinApproxHoopMpa = (pressureInternalMpa * rInM) / wallThickM;

  const wallProfile: Array<{ rMm: number; sigmaHoopMpa: number; sigmaRadialMpa: number }> = [];
  for (let i = 0; i <= 20; i++) {
    const r = rInM + (i / 20) * (rOutM - rInM);
    const l = evalLame(r);
    wallProfile.push({
      rMm: r * 1000,
      sigmaHoopMpa: l.sigmaHoopMpa,
      sigmaRadialMpa: l.sigmaRadialMpa,
    });
  }
  void iM4;

  return {
    torqueNm,
    bendingMomentNm,
    outerDiamMm,
    innerDiamMm,
    lengthM,
    gMpa,
    polarInertiaMm4: jM4 * 1e12,
    tauMaxTorsionMpa,
    twistAngleDeg,
    equivTorqueNm,
    equivMomentNm,
    pressureInternalMpa,
    hoopInnerLameMpa: inner.sigmaHoopMpa,
    hoopOuterLameMpa: outer.sigmaHoopMpa,
    radialInnerLameMpa: inner.sigmaRadialMpa,
    thinApproxHoopMpa,
    isThickWall,
    wallProfile,
  };
}

/**
 * Evaluates 2D plane-stress Yield Failure Theories:
 * Tresca (Maximum Shear), von Mises (Distortion Energy), and Rankine (Max Normal).
 */
export function solveYieldCriteria(
  sigma1Mpa: number,
  sigma2Mpa: number,
  yieldStrengthMpa = 250,
): YieldCriteriaResult {
  const sy = Math.max(50, yieldStrengthMpa);
  const vonMisesEqMpa = Math.sqrt(
    sigma1Mpa * sigma1Mpa - sigma1Mpa * sigma2Mpa + sigma2Mpa * sigma2Mpa,
  );
  const trescaEqMpa = Math.max(
    Math.abs(sigma1Mpa - sigma2Mpa),
    Math.abs(sigma1Mpa),
    Math.abs(sigma2Mpa),
  );
  const rankineEqMpa = Math.max(Math.abs(sigma1Mpa), Math.abs(sigma2Mpa));

  const fosVonMises = sy / Math.max(1e-6, vonMisesEqMpa);
  const fosTresca = sy / Math.max(1e-6, trescaEqMpa);
  const fosRankine = sy / Math.max(1e-6, rankineEqMpa);

  // Build parametric von Mises ellipse and Tresca 6-corner hexagon on (sigma1, sigma2)
  const vonMisesPolygon: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 72; i++) {
    const phi = (i / 72) * 2 * Math.PI;
    // Rotate standard ellipse: (s1 - s2)/sqrt(2) = u, (s1 + s2)/sqrt(2) = v => v^2/2 + 3 u^2 / 2 = sy^2
    const u = (sy * Math.SQRT2 * Math.cos(phi)) / Math.sqrt(3);
    const v = sy * Math.SQRT2 * Math.sin(phi);
    vonMisesPolygon.push({
      x: (u + v) / Math.SQRT2,
      y: (v - u) / Math.SQRT2,
    });
  }

  const trescaHexagon = [
    { x: sy, y: 0 },
    { x: sy, y: sy },
    { x: 0, y: sy },
    { x: -sy, y: 0 },
    { x: -sy, y: -sy },
    { x: 0, y: -sy },
    { x: sy, y: 0 },
  ];

  return {
    sigma1Mpa,
    sigma2Mpa,
    yieldStrengthMpa: sy,
    vonMisesEqMpa,
    trescaEqMpa,
    rankineEqMpa,
    fosVonMises,
    fosTresca,
    fosRankine,
    trescaMoreConservativePct:
      ((trescaEqMpa - vonMisesEqMpa) / Math.max(1e-6, vonMisesEqMpa)) * 100,
    vonMisesPolygon,
    trescaHexagon,
  };
}
